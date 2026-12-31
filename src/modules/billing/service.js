import { importTreatment } from "./treatment.js";
import { importExamples } from "./examples.js";
import { readState } from "../operations/service.js";
import { keyFor } from "../operations/engine.js";
import { snapshot } from "../../services/mockApi.js";
import { read, commit } from "../laboratory/store.js";
import { context } from "../laboratory/context.js";
import { records } from "./ledger.js";
import { can, pharmacy } from "./access.js";
import { check, execute, find, init, sum, rupees } from "./engine.js";
export function load(db, user) {
  check(can(user, "view") || pharmacy(user));
  const s = readState(db, user.facility);
  check(s.facility === user.facility, "Facility mismatch");
  init(s);
  const lab = read(s.facility);
  return { s, lab };
}
export async function save(db, user, state, command) {
  const perform = () => {
    const u = snapshot().auth.user;
    check(u?.id === user.id && u.facility === user.facility, "Session changed");
    const current = load(db, u);
    check(
      JSON.stringify(current.s) === JSON.stringify(state.s),
      "Records changed. Refresh before continuing.",
    );
    if (command.lab) {
      check(
        current.lab.revision === state.lab.revision,
        "Lab record changed. Refresh before continuing.",
      );
      if (command.action === "Confirm handover") {
        const r = records(current).find((x) => x.lab && x.id === command.id);
        check(can(u, "handover") && r?.invoice && !r.data.Balance);
        const fresh = [r.invoice, ...r.receipts.map((x) => x.id)].filter(
          (document) =>
            !current.s.handover.some(
              (h) => h.document === document && h.invoice === r.id,
            ),
        );
        check(fresh.length, "Documents already delivered");
        for (const document of fresh)
          current.s.handover.push({
            document,
            patient: r.patient,
            actor: u.id,
            name: u.name,
            invoice: r.id,
            time: new Date().toISOString(),
          });
        localStorage.setItem(keyFor(db, u.facility), JSON.stringify(current.s));
        return;
      }
      check(can(u, "view") && can(u, "pay"));
      return commit(u.facility, state.lab.revision, command, () => context(db));
    }
    const next =
      command.action === "Import Riya treatment"
        ? importTreatment(current.s, u)
        : command.action === "Import demo bills"
          ? importExamples(current.s, u)
          : execute(current.s, u, command);
    localStorage.setItem(keyFor(db, u.facility), JSON.stringify(next));
  };
  return navigator.locks
    ? navigator.locks.request("accounts-" + user.facility, perform)
    : perform();
}
export const patient = (s, id) => find(s, id)?.data?.["Full name"] || id;
export { records } from "./ledger.js";
export const totals = (rows) => ({
  gross: sum(
    rows,
    (x) => x.data.Total + (x.data.Reduction || 0) + (x.credit || 0),
  ),
  discount: sum(rows, (x) => x.data.Reduction || 0),
  credit: sum(rows, (x) => x.credit || 0),
  total: sum(rows, (x) => x.data.Total),
  paid: sum(rows, (x) => x.data.Paid),
  balance: sum(rows, (x) => x.data.Balance),
});
export function statement(s, rows, receipt) {
  const r = rows[0],
    t = totals(rows);
  return [
    "HMS  /  DEMO ONLY",
    s.facility,
    patient(s, r.patient) + " · " + r.patient,
    "Visit " + r.visit,
    ...(receipt
      ? [
          "Receipt " + receipt.id,
          receipt.receivedBy || receipt.actor,
          receipt.remaining != null
            ? "Remaining " + rupees(receipt.remaining)
            : null,
          receipt.method,
          rupees(receipt.amount),
          receipt.ref,
          receipt.time || receipt.date,
          "Invoice / request " + receipt.invoice,
        ]
      : [
          ...rows.flatMap((x) => [
            "",
            x.invoice || "Estimate " + x.id,
            x.status,
            x.issued,
            x.doctor,
            ...(x.lines || [])
              .filter((l) => !l.cancelled)
              .map(
                (l) =>
                  (l.category || "Service") +
                  " · " +
                  l.name +
                  " × " +
                  l.qty +
                  " @ " +
                  rupees(l.price) +
                  "   " +
                  rupees(l.net) +
                  (l.taxAmount ? " incl tax " + rupees(l.taxAmount) : ""),
              ),
            ...x.receipts.map(
              (p) => p.id + " · " + p.method + " " + rupees(p.amount),
            ),
          ]),
          "",
          ...Object.entries(t).map(
            ([k, v]) => k.toUpperCase() + "   " + rupees(v),
          ),
        ]),
  ]
    .filter((x) => x != null)
    .join("\n");
}
export function download(name, content) {
  const url = URL.createObjectURL(
    new Blob([content], { type: "text/plain;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
