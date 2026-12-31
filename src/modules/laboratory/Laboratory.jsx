import { useEffect, useState, useRef } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/app/store";
import { Button } from "@/components/ui/button";
import { Panel, PageHeader, ConfirmDialog } from "@/components/common";
import { dataset } from "../dashboard/services/dashboardService";
import { commit, read } from "./store";
import { context } from "./context";
import { eligible, label, labAccess } from "./access";
import {
  active,
  bill,
  canRead,
  exceptions,
  live,
  metrics,
  minutes,
  money,
  nextStep,
  overall,
  status,
  timing,
} from "./model";
import { Intake, Input, download } from "./Forms";
import Request, { date, patientStatus, Tag } from "./Request";
import Settings from "./Settings.jsx";
import "./lab.css";

function today(n) {
  const d = new Date(n);
  return new Date(n - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
function list(r) {
  const tasks = active(r),
    last = r.history[0];
  const values = (f) => [...new Set(tasks.map(f))].join(" / ");
  return {
    Request: r.id,
    Patient: r.patient.name,
    UHID: r.patient.id,
    Source: r.source,
    Doctor: r.doctor || "—",
    Priority: r.priority,
    Tests: r.tests.length,
    Released: r.tests.filter((x) => x.report).length,
    Pending: live(r).filter((x) => !x.report).length,
    Payment: bill(r).status,
    Department: values((t) => label(t.team)),
    Stage: values(status),
    Owner: values((t) => t.employee || t.assigned || "Unassigned"),
    Acceptance: values((t) => (t.accepted ? "Accepted" : "Pending")),
    Received: values((t) => date(t.received)),
    Accepted: values((t) => date(t.accepted)),
    Wait: values((t) => minutes(t.received, t.accepted) + " min"),
    "Last action": last?.action,
    Status: overall(r),
  };
}
function Monitoring({ requests, config, staff, open, failures = [], send }) {
  const delayed = requests.filter((r) => r.undelivered?.length);
  const all = requests.flatMap((r) => r.tasks.map((t) => ({ t, r })));
  const blocked = all
    .filter(({ t }) => !t.end)
    .map(({ t, r }) => ({ r, t, issues: exceptions(r, t, config, staff) }))
    .filter((x) => x.issues.length);
  return (
    <>
      <div className="lab-metrics">
        {Object.entries(metrics(requests, config)).map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <details>
        <summary>
          Workflow Exceptions and Blockers (
          {blocked.length + delayed.length + failures.length})
        </summary>
        {!blocked.length && !delayed.length && !failures.length && (
          <p>No outstanding exceptions.</p>
        )}
        {failures.map((f) => (
          <div className="lab-event" key={f.id}>
            <Button variant="outline" onClick={() => open(f.request)}>
              {f.request}
            </Button>{" "}
            {f.task} · {date(f.time)} · {f.actor} · {f.action} failed ·{" "}
            {f.message} · Review and retry with the responsible team.{" "}
            <Button
              variant="outline"
              onClick={() => send("Resolve failure", null, { failure: f.id })}
            >
              Mark investigated
            </Button>
          </div>
        ))}
        {delayed.map((r) => (
          <div className="lab-event" key={r.id}>
            <Button variant="outline" onClick={() => open(r.id)}>
              {r.id} · {r.patient.id}
            </Button>{" "}
            {r.undelivered.length} failed notifications since{" "}
            {date(r.undelivered[0].time)} · Restore delivery and retry
          </div>
        ))}
        {blocked.map(({ r, t, issues }) => (
          <div key={t.id} className="lab-event">
            <Button variant="outline" onClick={() => open(r.id)}>
              {r.id} · {r.patient.id}
            </Button>{" "}
            <strong>
              {label(t.team)} · {t.employee || t.assigned || "Unassigned"}
            </strong>
            <p>{issues.join(" · ")}</p>
            <p>
              Received {date(t.received)} · {minutes(t.received)} min · Last:{" "}
              {r.history[0]?.action} · Next: {nextStep(t)}
            </p>
          </div>
        ))}
      </details>
      <details>
        <summary>Department responses</summary>
        {[...new Set(all.map((x) => x.t.team))].map((team) => {
          const ts = all.map((a) => a.t).filter((t) => t.team === team),
            count = (f) => ts.filter(f).length;
          return (
            <p key={team}>
              {label(team)} · {ts.length} received · {count((t) => t.accepted)}{" "}
              accepted · {count((t) => !t.accepted && !t.end)} awaiting
              acceptance · {count((t) => t.response === "Completed")} completed
              · {count((t) => t.forwarded)} forwarded ·{" "}
              {count((t) => t.response === "Returned")} returned ·{" "}
              {ts.reduce((n, t) => n + minutes(t.received, t.end), 0)} min
            </p>
          );
        })}
      </details>
    </>
  );
}
function Queue({ state, ctx, open, send, patient }) {
  const u = ctx.actor,
    admin = eligible(u, "Admin"),
    portal = eligible(u, "Patient"),
    config = state.config;
  const [filters, set] = useState({ find: patient || "" }),
    [page, go] = useState(0);
  const rows = state.requests.filter(
    (r) =>
      canRead(r, u) &&
      (!portal || (r.stage !== "Draft" && r.stage !== "Generated")),
  );
  const own = (r) =>
    active(r).filter(
      (t) =>
        eligible(u, t.team) &&
        (!t.owner || t.owner === u.id) &&
        (!t.assigned || t.assigned === u.id),
    );
  const tabs = {
    "All requests": () => true,
    Incoming: (r) => own(r).some((t) => !t.accepted),
    "My accepted": (r) => own(r).some((t) => t.owner === u.id),
    "In progress": (r) => own(r).some((t) => t.started && !t.hold),
    Returned: (r) => own(r).some((t) => t.reason),
    "On hold": (r) => own(r).some((t) => t.hold),
    Forwarded: (r) => r.tasks.some((t) => t.owner === u.id && t.forwarded),
    Completed: (r) =>
      overall(r) === "Completed" ||
      r.tasks.some(
        (t) => !t.intake && t.owner === u.id && t.response === "Completed",
      ),
  };
  if (eligible(u, "Desk"))
    tabs["Reports ready"] = (r) => own(r).some((t) => t.pickup);
  if (eligible(u, "Collection"))
    Object.assign(tabs, {
      "Pending samples": (r) =>
        own(r).some(
          (t) =>
            t.checklist &&
            t.codes.some((k) =>
              r.tests.some((x) => x.code === k && !x.sample && !x.cancelled),
            ),
        ),
      "Samples collected": (r) => r.tests.some((x) => x.sample?.actor === u.id),
      Recollection: (r) =>
        own(r).some((t) => t.reason?.startsWith("Recollection")),
    });
  if (eligible(u, "Testing") || eligible(u, "Imaging"))
    Object.assign(tabs, {
      "Draft results": (r) => r.tests.some((x) => x.draft?.actor === u.id),
      Submitted: (r) =>
        r.tests.some((x) => x.versions.some((v) => v.actor === u.id)),
    });
  if (eligible(u, "Verification") || eligible(u, "Reading"))
    Object.assign(tabs, {
      Approved: (r) => r.tests.some((x) => x.versions.at(-1)?.approved),
      Released: (r) => r.tests.some((x) => x.report),
      "Retest requested": (r) =>
        r.tasks.some((t) => t.reason?.includes("Retest")),
    });
  if (eligible(u, "Doctor"))
    Object.assign(tabs, {
      "Pending acknowledgement": (r) =>
        own(r).some((t) => !t.intake && !t.accepted),
      Acknowledged: (r) => r.tests.some((x) => x.acknowledged),
      Reviewed: (r) => r.tests.some((x) => x.reviewed),
    });
  const notifications = rows
    .flatMap((r) => {
      if (portal)
        return r.tests
          .filter((x) => x.report)
          .map((x) => ({
            id: r.id,
            message: x.name + " report available",
            time: x.report.time,
          }));
      const updates = (r.messages || [])
        .filter(
          (e) =>
            admin ||
            e.after.some(
              (a) => eligible(u, a.team) && (!a.to || a.to === u.id),
            ) ||
            r.creator === u.id,
        )
        .map((e) => ({ id: r.id, message: e.action, time: e.time }));
      for (const t of admin ? active(r) : own(r)) {
        const alert = timing(t, config).alert;
        if (!t.accepted || alert || (t.urgent && !t.end))
          updates.push({
            id: r.id,
            message: [
              label(t.team),
              t.urgent ? "Critical" : "",
              status(t),
              alert,
            ]
              .filter(Boolean)
              .join(" · "),
            time: t.received,
          });
      }
      return updates;
    })
    .sort((a, b) => b.time - a.time);
  const change = (key, value) => {
    set({ ...filters, [key]: value });
    go(0);
  };
  const options = {
    Priority: (r) => [r.priority],
    Payment: (r) => [bill(r).status],
    Status: (r) => [overall(r)],
    Department: (r) => active(r).map((t) => label(t.team)),
    Owner: (r) =>
      active(r).map((t) => t.employee || t.assigned || "Unassigned"),
    Stage: (r) => active(r).map(status),
    Category: (r) => r.tests.map((x) => x.category),
    Doctor: (r) => [r.doctor],
    Acceptance: (r) =>
      active(r).map((t) => (t.accepted ? "Accepted" : "Pending")),
    SLA: (r) => active(r).map((t) => timing(t, config).alert),
  };
  const matches = rows
    .filter(
      (r) =>
        tabs[filters.tab || "All requests"](r) &&
        (!filters.from || today(r.created) >= filters.from) &&
        (!filters.to || today(r.created) <= filters.to) &&
        [
          r.id,
          r.patient.id,
          r.patient.name,
          r.doctor,
          ...r.tests.map((x) => x.name),
        ]
          .join(" ")
          .toLowerCase()
          .includes((filters.find || "").toLowerCase()) &&
        Object.entries(options).every(
          ([k, fn]) => !filters[k] || fn(r).includes(filters[k]),
        ),
    )
    .sort((a, b) =>
      filters.sort === "Oldest"
        ? a.created - b.created
        : filters.sort === "Patient"
          ? a.patient.name.localeCompare(b.patient.name)
          : b.updated - a.updated,
    );
  const current = Math.max(
      0,
      Math.min(page, Math.ceil(matches.length / 10) - 1),
    ),
    slice = matches.slice(current * 10, current * 10 + 10);
  return (
    <div className="stack">
      {admin && (
        <Monitoring
          failures={state.failures}
          send={send}
          requests={rows}
          config={config}
          staff={ctx.staff}
          open={open}
        />
      )}
      <details>
        <summary>In-app notifications ({notifications.length})</summary>
        <div className="max-h-72 overflow-auto">
          {notifications.map((n, i) => (
            <button
              key={i}
              className="lab-event block text-left"
              onClick={() => open(n.id)}
            >
              {n.id} · {n.message} · {date(n.time)}
            </button>
          ))}
          {!notifications.length && "No notifications yet."}
        </div>
      </details>
      {!portal && !admin && (
        <div className="filters">
          {Object.entries(tabs).map(([name, fn]) => (
            <Button
              key={name}
              variant={
                (filters.tab || "All requests") === name ? "default" : "outline"
              }
              onClick={() => change("tab", name)}
            >
              {name} · {rows.filter(fn).length}
            </Button>
          ))}
        </div>
      )}
      <div className="filters">
        <Input
          title="Search requests"
          placeholder="Patient, UHID, request or test"
          value={filters.find}
          change={(v) => change("find", v)}
        />
        <Input
          title="Sort"
          options={["Recently updated", "Oldest", "Patient"]}
          value={filters.sort}
          change={(v) => change("sort", v)}
        />
        <Button
          variant="outline"
          onClick={() => {
            set({});
            go(0);
          }}
        >
          Reset filters
        </Button>
        {admin &&
          u.permissions.includes("reports.export") &&
          matches.length > 0 && (
            <Button
              variant="outline"
              onClick={() =>
                download(
                  "Laboratory tracking",
                  [
                    Object.keys(list(matches[0])).join("\t"),
                    ...matches.map((r) => Object.values(list(r)).join("\t")),
                  ].join("\n"),
                )
              }
            >
              Export tracking
            </Button>
          )}
      </div>
      {!portal && (
        <details>
          <summary>Filters · {matches.length} requests</summary>
          <div className="lab-fields">
            {["from", "to"].map((k) => (
              <Input
                key={k}
                type="date"
                title={k}
                value={filters[k]}
                change={(v) => change(k, v)}
              />
            ))}
            {Object.entries(options).map(([k, fn]) => (
              <Input
                key={k}
                title={k}
                options={[
                  ["", "All"],
                  ...new Set(rows.flatMap(fn).filter(Boolean)),
                ]}
                value={filters[k]}
                change={(v) => change(k, v)}
              />
            ))}
          </div>
        </details>
      )}
      {!matches.length ? (
        <p>No matching requests. New handovers appear here automatically.</p>
      ) : admin ? (
        <div className="overflow-auto">
          <table>
            <thead>
              <tr>
                {Object.keys(list(matches[0])).map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {slice.map((r) => (
                <tr key={r.id}>
                  {Object.entries(list(r)).map(([k, v]) => (
                    <td key={k}>
                      {k === "Request" ? (
                        <Button variant="outline" onClick={() => open(r.id)}>
                          {r.id}
                        </Button>
                      ) : (
                        v
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="lab-queue">
          {slice.map((r) => (
            <button
              key={r.id}
              className="lab-box grid gap-2 text-left"
              onClick={() => open(r.id)}
            >
              <strong>
                {r.id} · {r.patient.name}
              </strong>
              <p>
                {r.patient.id} · {r.patient.age} · {r.patient.gender} ·{" "}
                {r.priority}
              </p>
              <p>
                {r.source} · {r.doctor} · {r.tests.length} tests ·{" "}
                {r.tests.map((x) => x.name).join(", ")}
              </p>
              <div>
                <Tag>{portal ? patientStatus(r) : overall(r)}</Tag>{" "}
                <Tag>{bill(r).status}</Tag> {money(bill(r).total)}
              </div>
              {!portal &&
                own(r).map((t) => (
                  <div key={t.id}>
                    <Tag>{status(t)}</Tag> {label(t.team)} ·{" "}
                    {t.employee || t.assigned || "Unassigned"} ·{" "}
                    {t.codes.join(", ")}
                    <p>
                      {date(t.received)} · Wait{" "}
                      {minutes(t.received, t.accepted)} min · {nextStep(t)}
                    </p>
                  </div>
                ))}
              <span className="font-semibold text-primary">View request →</span>
            </button>
          ))}
        </div>
      )}
      {matches.length > 10 && (
        <div className="filters">
          <Button disabled={!current} onClick={() => go(current - 1)}>
            Previous
          </Button>
          Page {current + 1}
          <Button
            disabled={(current + 1) * 10 >= matches.length}
            onClick={() => go(current + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
export default function Laboratory() {
  const { user } = useAuth();
  const [db, load] = useState(null),
    [failed, fail] = useState(false),
    [retry, set] = useState(0);
  useEffect(() => {
    let live = true;
    dataset()
      .then((x) => {
        if (live) load(x);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [retry]);
  if (!labAccess(user)) return <Navigate replace to="/403" />;
  if (failed)
    return (
      <Button
        onClick={() => {
          fail(false);
          set(retry + 1);
        }}
      >
        Retry loading laboratory
      </Button>
    );
  if (!db) return <Panel>Loading laboratory…</Panel>;
  return <Board key={user.id + user.facility} db={db} user={user} />;
}
function Board({ db, user }) {
  const [params, navigate] = useSearchParams(),
    id = params.get("request"),
    encounter = params.get("encounter"),
    view = params.get("view");
  const site = user.facility;
  const [state, set] = useState(null),
    [ctx, update] = useState(null),
    [problem, error] = useState(""),
    [pending, confirm] = useState(null),
    [busy, working] = useState(false),
    [failed, retry] = useState(null);
  const guard = useRef(false);
  function refresh() {
    try {
      set(read(site));
      update(context(db));
      error("");
    } catch (e) {
      error(e.message);
    }
  }
  useEffect(() => {
    function sync() {
      try {
        set(read(site));
        update(context(db));
        error("");
      } catch (e) {
        error(e.message);
      }
    }
    sync();
    const timer = setInterval(sync, 30000);
    window.addEventListener("storage", sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", sync);
    };
  }, [db, site]);
  if (!state || !ctx)
    return (
      <Panel>
        {problem || "Reading requests…"}
        {problem && <Button onClick={refresh}>Retry</Button>}
      </Panel>
    );
  if (ctx.actor.id !== user.id || ctx.facility !== site)
    return <Navigate replace to="/login" />;
  const admin = eligible(user, "Admin"),
    portal = eligible(user, "Patient"),
    create = eligible(user, "Desk") || eligible(user, "Doctor");
  const r = state.requests.find(
    (r) =>
      r.id === id &&
      canRead(r, user) &&
      (!portal || !["Draft", "Generated"].includes(r.stage)),
  );
  const open = (request) => {
    error("");
    retry(null);
    navigate(request ? { request } : {});
  };
  async function apply(input) {
    if (guard.current) return;
    guard.current = true;
    working(true);
    confirm(null);
    try {
      const changed = await commit(site, input.revision, input, () => {
        const data = context(db);
        if (data.actor.id !== user.id) throw Error("Session changed");
        return data;
      });
      set(changed);
      retry(null);
      error("");
      toast.success(input.action + " · Saved");
      if (["Configure", "Resolve failure"].includes(input.action)) open();
      else open(input.id || changed.requests[0].id);
    } catch (e) {
      if (input.id && !e.message.includes("Another action")) {
        try {
          set(read(site));
        } catch {
          /* Keep the last valid snapshot */
        }
      }
      error(e.message);
      toast.error(e.message);
      retry(input);
    } finally {
      guard.current = false;
      working(false);
    }
  }
  function send(action, t, data = {}, code) {
    const input = {
      revision: state.revision,
      id: r?.id,
      task: t?.id,
      action,
      data,
      code,
    };
    if (
      [
        "Settle balance",
        "Confirm patient handover",
        "Amend report",
        "Release",
        "Authorize",
        "Cancel",
        "Cancel test",
        "Refund",
        "Record payment",
        "Reassign",
        "Approve exception",
      ].includes(action)
    )
      confirm(input);
    else apply(input);
  }
  const title = admin
    ? "Laboratory Workflow Monitoring"
    : portal
      ? "My laboratory reports"
      : eligible(user, "Doctor")
        ? "Laboratory reports"
        : eligible(user, "Billing")
          ? "Laboratory billing"
          : eligible(user, "Collection")
            ? "Lab Assistant"
            : eligible(user, "Testing")
              ? "Lab Technician"
              : eligible(user, "Verification")
                ? "Pathologist review"
                : eligible(user, "Desk")
                  ? "Laboratory requests"
                  : "Radiology requests";
  return (
    <main className="lab stack">
      <PageHeader title={title} subtitle={site}>
        <div className="filters">
          <Button variant="outline" onClick={() => open()}>
            Request inbox
          </Button>
          <Button variant="outline" onClick={refresh}>
            Refresh
          </Button>
          {create && (
            <Button onClick={() => navigate({ view: "new" })}>
              New lab request
            </Button>
          )}
          {admin && (
            <Button onClick={() => navigate({ view: "settings" })}>
              Configuration
            </Button>
          )}
        </div>
      </PageHeader>
      <Supplies user={user} area="Laboratory" state={state} refresh={refresh}/>
      <Supplies user={user} area="Radiology" state={state} refresh={refresh}/>
      <p className="lab-demo">
        Frontend demo · Fictional data only. Payments, labels, uploads and
        report approvals are simulated. No legal signature or external delivery.
      </p>
      {problem && (
        <div role="alert" className="filters text-destructive">
          {problem}
          {failed && failed.revision === state.revision && (
            <Button variant="outline" onClick={() => apply(failed)}>
              Retry failed action
            </Button>
          )}
        </div>
      )}
      <Panel>
        <fieldset disabled={busy} className="min-w-0">
          {id ? (
            r ? (
              <Request
                key={r.id}
                prior={state.requests.filter(
                  (a) =>
                    a.patient.id === r.patient.id &&
                    a.created < r.created &&
                    canRead(a, user) &&
                    a.tests.some((x) => x.report),
                )}
                {...{ r, db, ctx, refresh, send }}
                config={state.config}
              />
            ) : (
              <p>
                Request unavailable.{" "}
                <Link to="/laboratory">Return to inbox</Link>
              </p>
            )
          ) : view === "settings" && admin ? (
            <Settings
              key={state.audit.length}
              config={state.config}
              staff={ctx.staff}
              audit={state.audit}
              send={send}
            />
          ) : (view === "new" || encounter) && create ? (
            <Intake
              {...{ db, ctx, encounter, refresh, send }}
              config={state.config}
            />
          ) : (
            <Queue
              key={params.get("patient")}
              patient={params.get("patient")}
              {...{ state, ctx, open, send }}
            />
          )}
        </fieldset>
      </Panel>
      {pending && (
        <ConfirmDialog
          title={pending.action + "?"}
          onClose={() => confirm(null)}
          onConfirm={() => apply(pending)}
        >
          Confirm this simulated action for {id}. It will be recorded in
          workflow history.
        </ConfirmDialog>
      )}
    </main>
  );
}
import Supplies from "../Supplies.jsx";
