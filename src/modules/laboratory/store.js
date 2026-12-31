import seed from "./demo.json" with { type: "json" };
import { transition, queuePickup } from "./workflow.js";
import { validateConfig } from "./settings.js";
const key = (site) => "hms.laboratory.v1." + site;
export function read(site, storage = localStorage) {
  const raw = storage.getItem(key(site));
  if (raw === null) return structuredClone(seed);
  try {
    const s = JSON.parse(raw);
    if (
      s.version !== 1 ||
      !Number.isSafeInteger(s.revision) ||
      !Array.isArray(s.audit) ||
      !Array.isArray(s.requests) ||
      !s.requests.every(
        (r) =>
          r.facility === site &&
          r.id &&
          r.patient?.id &&
          Array.isArray(r.tasks) &&
          r.tasks.length > 0 &&
          r.tasks.every(
            (t) => t.id && s.config.sla[t.team] && Array.isArray(t.codes),
          ) &&
          Array.isArray(r.history) &&
          r.history.length > 0 &&
          (!r.messages ||
            (Array.isArray(r.messages) &&
              r.messages.every((x) => Array.isArray(x.after)))) &&
          Array.isArray(r.payments) &&
          Array.isArray(r.tests) &&
          r.tests.every(
            (t) => Array.isArray(t.versions) && Array.isArray(t.samples),
          ),
      )
    )
      throw Error();
    validateConfig(s.config);
    for (const request of s.requests) queuePickup(request);
    return s;
  } catch {
    throw Error(
      "Unreadable or unsupported laboratory data. Original retained. Restore a valid demo backup and retry.",
    );
  }
}
export async function commit(
  site,
  revision,
  command,
  context,
  storage = localStorage,
  locks = globalThis.window?.navigator?.locks,
) {
  const save = () => {
    const { actor, ...ctx } = context();
    if (!actor || actor.facility !== site)
      throw Error("Session changed. Sign in again.");
    const current = read(site, storage);
    if (current.revision !== revision)
      throw Error(
        "Another action was saved. Refresh and review before retrying.",
      );
    let next;
    try {
      next = transition(current, actor, command, ctx);
    } catch (e) {
      // Failure diagnostics must never advance a task or contain entered results.
      if (command.id && current.requests.some((r) => r.id === command.id)) {
        const failure = {
          id: crypto.randomUUID(),
          actor: actor.id,
          request: command.id,
          task: command.task,
          time: Date.now(),
          action: command.action,
          message: e.message,
        };
        current.failures = [failure, ...(current.failures || [])].slice(0, 100);
        try {
          storage.setItem(key(site), JSON.stringify(current));
        } catch {
          /* Preserve the original error. */
        }
      }
      throw e;
    }
    next.revision++;
    try {
      storage.setItem(key(site), JSON.stringify(next));
    } catch {
      throw Error(
        "Could not save. Check browser storage or reduce attachments, then retry.",
      );
    }
    return next;
  };
  if (locks) return locks.request(key(site), save);
  return save();
}
