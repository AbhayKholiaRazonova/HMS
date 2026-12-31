import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Work, Values, Download, Invoice, download } from "./Forms";
import { actions } from "./workflow";
import { eligible, label } from "./access";
import {
  active,
  bill,
  live,
  money,
  overall,
  status,
  timing,
  canTake,
} from "./model";

export const date = (v) => (v ? new Date(v).toLocaleString("en-IN") : "—");
export function Tag({ children }) {
  const tone = /Cancelled|Not reached/.test(children)
    ? "gray"
    : /Overdue|Returned|Recollection|Retest|Critical/.test(children)
      ? "red"
      : /On hold/.test(children)
        ? "orange"
        : /Pending|Approaching/.test(children)
          ? "amber"
          : /Released|released|Completed|Reviewed|Paid|Collected/.test(children)
            ? "green"
            : "blue";
  return <span className={"lab-tag " + tone}>{children}</span>;
}
function Report({ r, x }) {
  const v = x.report;
  return (
    <div className="stack">
      <strong>
        {v.id} · {v.template} · Released {date(v.time)}
      </strong>
      <Values version={v} />
      <Button
        variant="outline"
        onClick={() =>
          download(
            v.id,
            [
              v.template,
              v.id,
              r.patient.name,
              r.patient.id,
              x.name,
              ...v.values.map((a) =>
                [a.name, a.value, a.unit, "Reference: " + a.reference].join(
                  " ",
                ),
              ),
              v.remarks,
              "Released by " + v.by,
              date(v.time),
              "Mock authorization only",
            ].join("\n"),
          )
        }
      >
        Download released report
      </Button>
    </div>
  );
}
function Amendment({ x, r, send }) {
  const [reason, set] = useState(""),
    [remarks, edit] = useState("");
  return (
    <details>
      <summary>Review or amend released interpretation</summary>
      <Report r={r} x={x} />
      <div className="filters">
        <Input title="Amendment reason" value={reason} change={set} />
        <Input title="Amended interpretation" value={remarks} change={edit} />
        <Button
          onClick={() =>
            send("Amend report", null, { reason, remarks }, x.code)
          }
        >
          Authorize amended version
        </Button>
      </div>
    </details>
  );
}
function Controls({ r, t, ctx, config, send, db, refresh }) {
  const u = ctx.actor,
    admin = eligible(u, "Admin");
  const [reason, set] = useState(""),
    [employee, pick] = useState("");
  const choices = actions(t, u, config);
  const call = (action, title = action) => (
    <Button
      key={action}
      variant={
        ["Accept request", "Acknowledge report", "Start processing"].includes(
          action,
        )
          ? "default"
          : "outline"
      }
      onClick={() => send(action, t, { reason, employee })}
    >
      {title}
    </Button>
  );
  const time = timing(t, config);
  const owner =
    t.employee ||
    ctx.staff.find((a) => a.id === t.assigned)?.name ||
    t.assigned ||
    "Unassigned";
  const mine = t.owner === u.id && canTake(u, t, config);
  const tests = r.tests.filter((y) => t.codes.includes(y.code));
  return (
    <section className="lab-box stack">
      <div className="filters">
        <h3>
          {t.pickup
            ? "Front Desk · Report pickup"
            : t.intake
              ? "Request intake"
              : label(t.team)}{" "}
          · {t.id}
        </h3>
        <Tag>{status(t)}</Tag>
        {time.alert && <Tag>{time.alert}</Tag>}
        {t.urgent && <Tag>Critical acknowledgement</Tag>}
      </div>
      <p>
        {owner} · Received {date(t.received)} · Wait {time.wait} min ·
        Processing {time.work} min
      </p>
      {!!tests.length && <b>{tests.map((y) => y.name).join(" · ")}</b>}
      {t.reason && (
        <p>
          <Tag>Returned</Tag> {t.reason}
        </p>
      )}
      {t.hold && <p>Hold · {t.hold}</p>}
      {t.escalation && <p>Escalation · {t.escalation}</p>}
      {choices
        .filter((a) =>
          ["Accept request", "Acknowledge report", "Start processing"].includes(
            a,
          ),
        )
        .map((a) => call(a))}
      {mine &&
        t.started &&
        !t.hold &&
        (t.pickup ? (
          <div className="stack">
            <p>
              Verify the patient's name and UHID before handing over all
              released reports. Confirm only after delivery.
            </p>
            {tests.map((x) => (
              <Report key={x.code} r={r} x={x} />
            ))}
            <Button onClick={() => send("Confirm patient handover", t)}>
              Confirm patient handover
            </Button>
          </div>
        ) : (
          <Work {...{ r, t, ctx, config, send, db, refresh }} />
        ))}
      {(mine || admin) && (
        <details>
          <summary>Recovery and handover</summary>
          <div className="filters">
            <Input title="Reason" value={reason} change={set} />
            {admin && (
              <>
                <Input
                  title="Reassign to"
                  value={employee}
                  change={pick}
                  options={[
                    ["", "Department queue"],
                    ...ctx.staff
                      .filter(
                        (a) =>
                          eligible(a, t.team) &&
                          !config.unavailable.includes(a.id),
                      )
                      .map((a) => [a.id, a.name + " · " + a.id]),
                  ]}
                />
                {call("Reassign")}
                {call("Remind")}
                {r.pendingException && t.team === "Billing" && (
                  <>
                    {call("Approve exception")}
                    {call("Decline exception")}
                  </>
                )}
              </>
            )}
            {t.hold ? (
              call("Resume")
            ) : (
              <>
                {call("Hold")}
                {call("Escalate")}
              </>
            )}
            {(admin || t.intake) && call("Cancel", "Cancel request")}
          </div>
        </details>
      )}
    </section>
  );
}
function Timeline({ r, config, admin }) {
  const departments = [
    "Desk",
    "Billing",
    "Collection",
    "Testing",
    "Verification",
    "Imaging",
    "Reading",
    "Doctor",
  ];
  return (
    <div className="stack">
      <h2>Workflow timeline</h2>
      <div className="lab-steps">
        {r.tasks.map((t) => (
          <div key={t.id}>
            <b>{t.intake ? "Intake" : label(t.team)}</b>
            <Tag>{status(t)}</Tag>
            <small>
              {[...(t.forwardedCodes || []), ...t.codes].join(", ")}
            </small>
          </div>
        ))}
      </div>
      <div className="lab-fields">
        {departments.map((team) => {
          const tasks = r.tasks.filter((t) => t.team === team);
          if (
            !tasks.length &&
            ((team === "Doctor" && !r.doctorId) ||
              (["Reading", "Imaging"].includes(team) &&
                !r.tests.some((x) => x.kind === "Imaging")) ||
              (["Collection", "Testing", "Verification"].includes(team) &&
                !r.tests.some((x) => x.kind === "Lab")))
          )
            return null;
          return (
            <div key={team} className="lab-box">
              <b>{label(team)}</b>
              {!tasks.length && <Tag>Not reached</Tag>}
              {tasks.map((t) => {
                const d = timing(t, config);
                return (
                  <details key={t.id}>
                    <summary>
                      <Tag>{status(t)}</Tag>{" "}
                      {t.intake ? "Intake" : t.codes.join(", ") || t.id}
                    </summary>
                    <p>
                      {t.employee || "Unassigned"} · {t.owner || t.assigned} ·{" "}
                      {t.role}
                    </p>
                    <p>
                      Received {date(t.received)} · Accepted {date(t.accepted)}
                    </p>
                    <p>
                      Started {date(t.started)} · Closed {date(t.end)} ·
                      Forwarded {date(t.forwarded)}
                    </p>
                    <p>
                      Wait {d.wait} min · Processing {d.work} min
                    </p>
                    <p>
                      {t.reason} {t.hold}
                    </p>
                  </details>
                );
              })}
            </div>
          );
        })}
      </div>
      <details>
        <summary>Audit history · {r.history.length} events</summary>
        {r.history.map((e) => (
          <div key={e.id} className="lab-event">
            <strong>
              {e.action} · {e.code}
            </strong>
            <p>
              {date(e.time)} · {e.name} ({e.actor}) · {e.roles.join(", ")} ·{" "}
              {e.task}
            </p>
            <p>
              {admin
                ? [e.reason, e.response].filter(Boolean).join(" · ")
                : null}
            </p>
          </div>
        ))}
      </details>
    </div>
  );
}
export default function Request({ r, ctx, config, send, db, refresh, prior }) {
  const u = ctx.actor,
    admin = eligible(u, "Admin"),
    portal = eligible(u, "Patient"),
    provider = eligible(u, "Doctor") && r.doctorId === u.id;
  const [reason, change] = useState("");
  const tasks = active(r).filter(
    (t) =>
      admin ||
      (!portal &&
        eligible(u, t.team) &&
        (!t.assigned || t.assigned === u.id) &&
        (!t.owner || t.owner === u.id)),
  );
  const clinical =
    provider ||
    tasks.some(
      (t) =>
        t.owner === u.id &&
        [
          "Testing",
          "Verification",
          "Reading",
          "Imaging",
          "Collection",
        ].includes(t.team),
    );
  const b = bill(r);
  return (
    <div className="stack">
      <div className="filters">
        <h2>
          {r.id} · {r.patient.name}
        </h2>
        <Tag>{portal ? patientStatus(r) : overall(r)}</Tag>
        <Tag>{b.status}</Tag>
      </div>
      <p>
        {[
          r.patient.id,
          r.patient.age,
          r.patient.gender,
          !portal && r.patient.mobile,
          r.source,
          r.doctor,
          r.encounter,
          r.prescription,
          r.priority,
          date(r.created),
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {(clinical || eligible(u, "Desk")) && (
        <div>
          <p>Instructions · {r.instructions || "None"}</p>
          <p>{r.notes}</p>
          <Download file={r.attachment} />
        </div>
      )}
      <div className="filters">
        <strong>
          {money(b.total)} · {money(b.paid)} paid · {money(b.balance)} balance
        </strong>
        {(portal || admin || eligible(u, "Billing")) && <Invoice r={r} />}
        {eligible(u, "Billing") &&
          r.exception &&
          r.exception !== "Waiver" &&
          b.balance > 0 &&
          r.tasks.some(
            (a) =>
              a.team === "Billing" &&
              a.owner === u.id &&
              a.response === "Completed",
          ) && (
            <>
              <Input
                title="Settlement reference"
                value={reason}
                change={change}
              />
              <Button
                onClick={() => send("Settle balance", null, { ref: reason })}
              >
                Settle balance
              </Button>
            </>
          )}
        {eligible(u, "Billing") && b.balance < 0 && (
          <>
            <Input title="Refund reason" value={reason} change={change} />
            <Button onClick={() => send("Refund", null, { reason })}>
              Refund overpayment
            </Button>
          </>
        )}
      </div>
      {admin && r.undelivered?.length > 0 && (
        <Button
          disabled={config.pauseDelivery}
          onClick={() => send("Retry notifications")}
        >
          {config.pauseDelivery
            ? "Resume delivery in Configuration to retry"
            : "Retry notifications"}
        </Button>
      )}
      {tasks.map((t) => (
        <Controls key={t.id} {...{ r, t, ctx, config, send, db, refresh }} />
      ))}
      {r.tasks
        .filter((a) => a.pickup && a.response === "Completed")
        .map((a) => (
          <p key={a.id}>
            Handed to patient by {a.employee} · {date(a.end)} ·{" "}
            {a.pickup.join(", ")}
          </p>
        ))}
      <h2>
        Tests · {live(r).filter((x) => x.report).length} of {live(r).length}{" "}
        released
      </h2>
      {admin && (
        <Input
          title="Test cancellation reason"
          value={reason}
          change={change}
        />
      )}
      {r.tests.map((x) => {
        const allowed = tasks.some(
          (t) =>
            t.owner === u.id &&
            t.codes.includes(x.code) &&
            ["Verification", "Reading", "Testing", "Imaging"].includes(t.team),
        );
        return (
          <div className="lab-box stack" key={x.code}>
            <div className="filters">
              <b>
                {x.name} · {x.code}
              </b>
              <Tag>
                {portal
                  ? x.report
                    ? "Report released"
                    : x.cancelled
                      ? "Cancelled"
                      : "Processing"
                  : x.status}
              </Tag>
              <span>{money(x.price)}</span>
              {admin && !x.cancelled && !x.report && (
                <Button
                  variant="outline"
                  onClick={() => send("Cancel test", null, { reason }, x.code)}
                >
                  Cancel test
                </Button>
              )}
            </div>
            {x.report &&
              (portal ||
                provider ||
                allowed ||
                tasks.some(
                  (t) =>
                    t.owner === u.id &&
                    t.team === "Doctor" &&
                    t.codes.includes(x.code),
                )) && <Report r={r} x={x} />}
            {!portal && x.report && (
              <p>
                Released {date(x.report.time)} · {x.report.by}{" "}
                {r.doctorId &&
                  " · " +
                    (x.reviewed
                      ? "Reviewed " + date(x.reviewed)
                      : x.acknowledged
                        ? "Acknowledged " + date(x.acknowledged)
                        : "Pending acknowledgement")}
              </p>
            )}
            {!portal && x.report?.actor === u.id && (
              <Amendment x={x} r={r} send={send} />
            )}
            {!portal &&
              (provider || x.report?.actor === u.id || admin) &&
              x.archive?.map((old) => (
                <details key={old.id}>
                  <summary>
                    Superseded · {old.id} · {date(old.time)}
                  </summary>
                  {!admin && <Values version={old} />}
                </details>
              ))}
            {provider && x.observation && <p>{x.observation}</p>}
            {!portal &&
              (admin || clinical) &&
              x.samples.map((y) => (
                <p key={y.id}>
                  {y.id} · {y.type} · {y.by} · {date(y.time)}{" "}
                  {y.rejected && " · Rejected: " + y.rejected}{" "}
                  {y.previous && " · Replaces " + y.previous}
                </p>
              ))}
            {(allowed || admin) &&
              x.versions.map((v, i) => (
                <details key={i}>
                  <summary>
                    Result version {i + 1} · {v.by} · {date(v.time)}
                  </summary>
                  <p>{v.returned || v.signer || v.approver}</p>
                  {allowed && <Values version={v} />}
                </details>
              ))}
          </div>
        );
      })}
      {(provider || portal) && prior.length > 0 && (
        <details>
          <summary>Previous patient reports</summary>
          {prior.map((a) => (
            <div key={a.id}>
              <b>
                {a.id} · {date(a.created)}
              </b>
              {a.tests
                .filter((y) => y.report)
                .map((y) => (
                  <Report key={y.code} x={y} r={a} />
                ))}
            </div>
          ))}
        </details>
      )}
      {!portal && <Timeline r={r} config={config} admin={admin} />}
    </div>
  );
}
export function patientStatus(r) {
  if (r.cancelled) return "Cancelled";
  if (live(r).some((y) => y.report))
    return overall(r) === "Completed"
      ? "Reports available"
      : "Some reports available";
  if (!r.invoice) return "Requested";
  return bill(r).cleared ? "Processing" : "Payment pending";
}
