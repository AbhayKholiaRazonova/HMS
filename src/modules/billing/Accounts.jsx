import { treatment, clearance } from "./treatment.js";
import { useEffect, useState, useRef } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { ArrowUpRight, ReceiptText, Pill, RefreshCw, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/app/store";
import { dataset } from "../dashboard/services/dashboardService";
import { eligible } from "../laboratory/access";
import { can, pharmacy } from "./access";
import {
  load,
  save,
  records,
  statement,
  download,
  patient,
  totals,
} from "./service";
import {
  list,
  free,
  ready,
  prescriptions,
  rupees,
  rights,
  approvals,
  find,
  sum,
} from "./engine";
import Form, { Field, Popup } from "./Form";
import "./accounts.css";
const date = (t) => (t ? new Date(t).toLocaleString("en-IN") : "—");
function Tag({ text }) {
  return (
    <span
      className="ac-tag"
      data-tone={
        /Paid|Dispensed|Settled|Completed|Released/.test(text)
          ? "green"
          : /Pending|Unbilled|Invoiced|Incoming|Reserved|due/.test(text)
            ? "amber"
            : /Part/.test(text)
              ? "violet"
              : /Cancelled|Closed/.test(text)
                ? "grey"
                : "blue"
      }
    >
      {text}
    </span>
  );
}
function Actions({ s, r, u, ask, rx }) {
  const acts = [],
    more = [];
  const add = (name, secondary = false) => {
    if (
      rx ||
      r.lab ||
      ["Approve", "Reject"].includes(name) ||
      can(u, rights[name])
    )
      (secondary ? more : acts).push(name);
  };
  const d = r.data;
  let hint = "";
  if (rx) {
    if (r.dispute) {
      hint = "Disputed · " + r.dispute.reason;
      add("Confirm supply");
    }
    if (!r.ownerRx && ["Signed", "Partial", "Reserved"].includes(r.status))
      add("Accept prescription");
    if (r.ownerRx === u.id) {
      if (r.reservation) {
        hint =
          "Confirm the physical handover to deduct stock and post the sale.";
        add("Dispense");
        add("Release reservation", true);
      } else if (["Signed", "Partial"].includes(r.status)) {
        if (!r.checked) add("Verify prescription");
        else if (ready(s, d.Medicine).length) add("Reserve stock");
        else
          hint =
            "Out of stock. Request replenishment or return for correction.";
        add("Return for correction", true);
        add("Cancel prescription", true);
      }
    }
    if (r.sales?.some((x) => x.returned < x.qty)) add("Return medicine", true);
    if (r.ownerRx && can(u, "manage")) add("Release assignment", true);
    if (r.status === "Correction requested" && d.Source)
      add("Correct prescription");
    else if (r.status === "Correction requested")
      hint = "Awaiting correction by the prescribing doctor.";
  } else if (r.lab) {
    const t = r.task;
    if (
      t &&
      eligible(u, "Billing") &&
      !t.hold &&
      (!t.assigned || t.assigned === u.id)
    ) {
      if (!t.owner) add("Accept request");
      else if (t.owner === u.id) {
        if (!t.started) add("Start processing");
        else if (!r.invoice) add("Generate invoice");
        else if (d.Balance > 0 && !r.lab.exception) add("Record payment");
        else if (d.Balance >= 0) add("Complete billing and forward");
      }
    }
    if (
      can(u, "handover") &&
      r.invoice &&
      !d.Balance &&
      [r.invoice, ...r.receipts.map((x) => x.id)].some(
        (id) =>
          !s.handover.some((h) => h.document === id && h.invoice === r.id),
      )
    )
      add("Confirm handover");
    hint = t
      ? "Laboratory billing · " + (t.employee || "Unassigned")
      : "Open the laboratory request for report status and handover.";
  } else if (r.dispute) hint = "Awaiting pharmacy review · " + r.dispute.reason;
  else if (!r.lines) hint = "Historical statement · preserved for reference.";
  else if (r.pending) {
    hint =
      "Pending " +
      r.pending.kind +
      " · " +
      (r.pending.value ? rupees(r.pending.value) + " · " : "") +
      r.pending.reason;
    if (can(u, approvals[r.pending.kind]) && r.pending.by !== u.id) {
      add("Approve");
      add("Reject");
    }
  } else {
    if (!r.closed && r.stage !== "Settled") {
      if (!r.ownerBill) add("Accept request");
      else if (r.ownerBill === u.id) {
        if (r.stage === "Accepted") add("Start processing");
        else if (r.stage === "On hold") add("Resume");
        else {
          if (!r.invoice) {
            if (
              r.lines.some(
                (x) => x.rx && !x.cancelled && x.qty > (x.returned || 0),
              )
            )
              add("Dispute medicine", true);
            if (d.Total)
              add(r.verified ? "Generate invoice" : "Verify charges");

            if (d.Balance > 0) add("Apply deposit", true);
            if (!d.Reduction && d.Balance > 0) add("Request discount", true);
            if (!r.deferred && d.Balance > 0) add("Request deferral", true);

            add("Return for correction", true);
          } else if (d.Balance > 0) add("Collect payment");
          if (!d.Balance && (r.invoice || !d.Total)) add("Close account");
          if (!d.Reduction && r.lines.some((x) => !x.rx && !x.cancelled))
            add("Request cancellation", true);
          add("Hold", true);
        }
      }
      if (r.ownerBill) add("Reassign", true);
    }
    if (d.Paid > 0 && (r.invoice || d.Balance < 0)) add("Request refund", true);
    if (r.invoice && d.Balance === 0) {
      if (
        [r.id, ...r.receipts.map((x) => x.id)].some(
          (id) => !s.handover.some((h) => h.document === id),
        )
      )
        add("Confirm handover");
      else hint = "Invoice and receipts handed over";
      if (!r.reconciled) add("Reconcile", true);
    }
  }
  if (
    !rx &&
    d.Balance > 0 &&
    !r.correction &&
    !r.lab?.exception &&
    !r.lab?.pendingException &&
    can(u, "pay") &&
    (r.invoice || can(u, "invoice")) &&
    (r.lab || (can(u, "accept") && can(u, "receive"))) &&
    [
      "Accept request",
      "Start processing",
      "Verify charges",
      "Generate invoice",
      "Record payment",
    ].includes(acts[0])
  ) {
    more.unshift(acts.shift());
    acts.unshift("Verify & pay");
  }
  return (
    <div className="ac-box ac-stack">
      <div className="ac-row">
        <b>
          {rx ? "Prescription" : r.closed ? "Closed" : r.stage || "Billing"}
        </b>
        <Tag
          text={r.deferred && d.Balance > 0 ? "Approved deferral" : r.status}
        />
      </div>
      <p>
        {hint ||
          (r.ownerBill
            ? "Assigned to " + (r.cashier || r.ownerBill)
            : r.ownerRx
              ? "Pharmacist " + (r.pharmacist || r.ownerRx)
              : "Department queue")}
      </p>
      {(r.correction || r.hold) && <p>{r.hold || r.correction}</p>}
      {acts.map((a, i) => (
        <Button
          key={a}
          variant={i ? "outline" : "default"}
          onClick={() => ask(a)}
        >
          {a}
        </Button>
      ))}
      {!acts.length && !hint && (
        <small>Waiting for the responsible team.</small>
      )}
      {more.length > 0 && (
        <details>
          <summary>More actions</summary>
          <div className="ac-stack">
            {more.map((a) => (
              <Button key={a} variant="outline" onClick={() => ask(a)}>
                {a}
              </Button>
            ))}
          </div>
        </details>
      )}
      {r.lab &&
        (eligible(u, "Billing") ||
          eligible(u, "Desk") ||
          eligible(u, "Admin")) && (
          <Link to={"/laboratory?request=" + r.id}>Laboratory workflow ↗</Link>
        )}
    </div>
  );
}
function History({ r }) {
  return (
    <div>
      {r.history.map((h, i) => (
        <div key={i} className="ac-line">
          <div>
            <b>{h.label}</b>
            <p>
              {[h.name, h.actor, h.reason, h.status]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <small>{date(h.time)}</small>
        </div>
      ))}
    </div>
  );
}
function RxDetails({ s, r }) {
  const d = r.data;
  return (
    <section className="ac-box ac-stack">
      <h2>{d.Medicine}</h2>
      <p>
        {d.Source || "Hospital prescription"} ·{" "}
        {d.Provider || d.Reference || r.parent} · {d.Instructions}
      </p>
      <strong>
        {d.Supplied || 0} / {d.Quantity} supplied
      </strong>
      {r.reservation && (
        <Tag
          text={"Reserved · " + r.reservation.qty + " × " + r.reservation.batch}
        />
      )}
      <h3>Batch availability</h3>
      {r.sales?.map((x) => (
        <details key={x.id}>
          <summary>Sale invoice · {x.saleInvoice || x.id}</summary>
          <p>
            {r.patient} · {x.date} · {x.actor} · {x.bill}
          </p>
          <p>
            {r.data.Medicine} · {x.batch} · {x.qty} × {rupees(x.price || 0)} ·
            Returned {x.returned}
          </p>
          <Button onClick={() => window.print()}>Print sale</Button>
        </details>
      ))}
      {s.settings.batches
        .filter((x) => x.medicine === d.Medicine)
        .map((b) => (
          <div key={b.batch} className="ac-line">
            <div>
              {b.batch} · {rupees(b.price)}
              <p>
                Expires {b.expiry} · {b.quarantined || 0} quarantined
              </p>
            </div>
            <Tag
              text={
                b.blocked
                  ? "Blocked"
                  : b.expiry < s.day
                    ? "Expired"
                    : free(s, b) + " available"
              }
            />
          </div>
        ))}
      <h3>Dispensing history</h3>
      <History r={r} />
    </section>
  );
}
function Detail(props) {
  const { s, r, rx, rows, u, go } = props;
  const [tab, choose] = useState("Overview"),
    [doc, show] = useState(null);
  const person = find(s, r.patient)?.data || {};
  const linked = treatment(s, rows, r);
  const adm = find(s, r.visit);
  const balance = can(u, "balance"),
    money = can(u, "history");
  const tabs = [
    "Overview",
    "Charges",
    money && "Payments",
    can(u, "download") && "Documents",
    money && "Activity",
  ].filter(Boolean);
  const t = rx ? {} : totals(linked);
  return (
    <>
      <Button className="w-fit" variant="outline" onClick={() => go("")}>
        ← Back to queue
      </Button>
      <section className="ac-box ac-profile">
        <h2>{patient(s, r.patient)}</h2>
        <p>
          {[
            r.patient,
            person.Mobile,
            person.Age && "Age " + person.Age,
            person.Gender,
            r.type,
            r.example && "Demo · " + r.example,
            r.doctor,
            r.department,
            r.visit,
            r.id,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </section>
      <div className="ac-detail">
        <div className="ac-stack">
          {rx ? (
            <RxDetails s={s} r={r} />
          ) : (
            <>
              {balance && (
                <div className="ac-tiles">
                  {[
                    ["Visit charges", t.gross],
                    ["Discount / credits", t.discount + t.credit],
                    ["Paid incl. deposits", t.paid],
                    ["Visit balance", t.balance],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <small>{k}</small>
                      <strong>{rupees(v)}</strong>
                    </div>
                  ))}
                </div>
              )}
              <div className="ac-box ac-stack">
                <div className="ac-tabs">
                  {tabs.map((k) => (
                    <button
                      key={k}
                      aria-pressed={tab === k}
                      onClick={() => choose(k)}
                    >
                      {k}
                    </button>
                  ))}
                </div>
                {tab === "Overview" && (
                  <>
                    <h3>Visit statement</h3>
                    {adm?.module === 7 &&
                      ["Cleared", "Discharged"].includes(adm.status) &&
                      adm.wardFinal &&
                      can(u, "download") &&
                      linked.every((x) => x.invoice || !x.data.Total) && (
                        <Button
                          onClick={() =>
                            show(
                              "Consolidated discharge invoice · " +
                                adm.id +
                                "\n" +
                                statement(s, linked),
                            )
                          }
                        >
                          View discharge invoice
                        </Button>
                      )}
                    {adm?.module === 7 && (
                      <p>
                        {adm.data.Ward} · {adm.data.Bed} · {adm.status} ·{" "}
                        {clearance(s, rows, adm).status}
                        {adm.exception &&
                          " · Exception " +
                            adm.exception.reference +
                            " · " +
                            adm.exception.actor}
                      </p>
                    )}
                    {balance && (
                      <p>
                        Net payable {rupees(t.total)} · Verified{" "}
                        {rupees(
                          sum(linked, (x) =>
                            x.verified || x.invoice ? x.data.Total : 0,
                          ),
                        )}{" "}
                        · Pending verification{" "}
                        {rupees(
                          sum(linked, (x) =>
                            x.verified || x.invoice ? 0 : x.data.Total,
                          ),
                        )}
                      </p>
                    )}
                    {linked.map((x) => (
                      <button
                        key={x.id}
                        className="ac-line"
                        onClick={() => go(x.id)}
                      >
                        <div>
                          {x.id} · {x.type || "Hospital"}
                          <p>
                            {x.status} {x.id === r.id ? " · Selected" : ""}
                          </p>
                        </div>
                        {balance && <b>{rupees(x.data.Total)}</b>}
                      </button>
                    ))}
                    {can(u, "download") && (
                      <Button
                        variant="outline"
                        onClick={() => show(statement(s, linked))}
                      >
                        View consolidated statement
                      </Button>
                    )}
                  </>
                )}
                {["Overview", "Charges"].includes(tab) && (
                  <>
                    <h3>Charges · {r.id}</h3>
                    {Object.entries(
                      Object.groupBy(
                        r.lines || [],
                        (x) => x.category || "Other",
                      ),
                    ).map(([group, items]) => (
                      <details key={group} open>
                        <summary>
                          {group} ·{" "}
                          {rupees(sum(items, (x) => (x.cancelled ? 0 : x.net)))}
                        </summary>
                        {items.map((x) => (
                          <div className="ac-line" key={x.id}>
                            <div>
                              <b>{x.name}</b>
                              <p>
                                {x.category} · {x.qty} × {rupees(x.price)}{" "}
                                {x.taxAmount
                                  ? " + tax " + rupees(x.taxAmount)
                                  : ""}{" "}
                                {x.batch || ""}
                              </p>
                              <p>
                                {x.source || r.id + "/" + x.id} ·{" "}
                                {date(x.time || r.created)} ·{" "}
                                {r.verified || r.invoice
                                  ? "Verified"
                                  : "Pending verification"}{" "}
                                · {r.status}{" "}
                                {x.discount
                                  ? " · Discount " + rupees(x.discount)
                                  : ""}{" "}
                                {x.returned ? " · Returned " + x.returned : ""}
                              </p>
                            </div>
                            {x.cancelled ? (
                              <Tag text="Cancelled" />
                            ) : (
                              <b>{rupees(x.net)}</b>
                            )}
                          </div>
                        ))}
                      </details>
                    ))}
                    {!r.lines && (
                      <p>Historical bill · {rupees(r.data.Total)}</p>
                    )}
                  </>
                )}
                {tab === "Payments" && (
                  <>
                    <h3>Payment history</h3>
                    {!r.receipts.length && <p>No payments recorded.</p>}
                    {r.receipts.map((x) => (
                      <div className="ac-line" key={x.id}>
                        <div>
                          {x.id} · {x.method}
                          <p>
                            {x.actor} · {date(x.time || x.date)}
                          </p>
                        </div>
                        <b>{rupees(x.amount)}</b>
                      </div>
                    ))}
                  </>
                )}
                {tab === "Activity" && (
                  <History
                    r={{
                      ...r,
                      history: linked
                        .flatMap((b) =>
                          b.history.map((h) => ({
                            ...h,
                            label: b.id + " · " + h.label,
                          })),
                        )
                        .sort((a, b) => new Date(b.time) - new Date(a.time)),
                    }}
                  />
                )}
                {tab === "Documents" && (
                  <>
                    {r.original && (
                      <Button
                        variant="outline"
                        onClick={() =>
                          show(
                            statement(s, [
                              {
                                ...r,
                                ...r.original,
                                status: "Issued " + date(r.issued),
                                receipts: r.receipts.filter((x) => x.advance),
                              },
                            ]),
                          )
                        }
                      >
                        Original invoice
                      </Button>
                    )}
                    {r.invoice ? (
                      <Button onClick={() => show(statement(s, [r]))}>
                        View invoice
                      </Button>
                    ) : (
                      <p>Invoice pending</p>
                    )}
                    {r.receipts.map((x) => (
                      <Button
                        key={x.id}
                        variant="outline"
                        onClick={() => show(statement(s, [r], x))}
                      >
                        Receipt · {x.id}
                      </Button>
                    ))}
                    {s.handover
                      .filter((x) => x.invoice === r.id)
                      .map((x) => (
                        <p key={x.document}>
                          {x.document} · Delivered by {x.actor} · {date(x.time)}
                        </p>
                      ))}
                  </>
                )}
              </div>
            </>
          )}
        </div>
        <aside className="ac-stack">
          {!rx && balance && (
            <div className="ac-box ac-stack">
              <h3>Selected bill</h3>
              {[
                ["Net payable", r.data.Total],
                ["Advance applied", r.data["Deposit paid"] || 0],
                ["Paid incl. advance", r.data.Paid],
                ["Outstanding", r.data.Balance],
              ].map(([k, v]) => (
                <div className="ac-row" key={k}>
                  <span>{k}</span>
                  <b>{rupees(v)}</b>
                </div>
              ))}
            </div>
          )}
          <Actions {...props} />
          {can(u, "receipt") &&
            r.receipts?.map((x) => (
              <Button
                key={x.id}
                variant="outline"
                onClick={() => show(statement(s, [r], x))}
              >
                Receipt · {x.id}
              </Button>
            ))}
        </aside>
      </div>
      {doc && (
        <Popup title="Billing document" close={() => show(null)}>
          <pre>{doc}</pre>
          <div className="ac-row">
            <Button onClick={() => window.print()}>Print</Button>
            <Button onClick={() => download(r.id + ".txt", doc)}>
              Download
            </Button>
          </div>
        </Popup>
      )}
    </>
  );
}

import Supplies from "../Supplies.jsx";
function Queue({ s, rx, rows, u, ask, go, filter, department, lab, refresh }) {
  const [q, search] = useState(filter || ""),
    [tab, setTab] = useState("All"),
    [page, move] = useState(0),
    [category, select] = useState(department || ""),
    [from, startDate] = useState(""),
    [to, endDate] = useState(""),
    [sort, order] = useState("Latest");
  const payments = rows.flatMap((r) => r.receipts || []);
  const collections = payments.filter(
    (x) =>
      new Date(x.time || x.date).toDateString() === new Date().toDateString(),
  );
  const metrics = rx
    ? {
        Incoming: (r) => !r.ownerRx && r.status === "Signed",
        Disputed: (r) => r.dispute,
        "Out of stock": (r) =>
          ["Signed", "Partial"].includes(r.status) &&
          !ready(s, r.data.Medicine).length,
        Reserved: (r) => r.reservation,
        Partial: (r) => r.status === "Partial",
        Dispensed: (r) => r.status === "Dispensed",
      }
    : {
        "Today's requests": (r) =>
          new Date(r.created).toDateString() === new Date().toDateString(),
        "Pending verification": (r) =>
          !r.invoice && !r.verified && r.data.Total > 0,
        "Discharge billing": (r) =>
          find(s, r.visit)?.status === "Cleared" && r.data.Balance > 0,
        Outstanding: (r) => r.data.Balance > 0,
        "Collected today": (r) =>
          r.receipts.some((x) => collections.includes(x)),
        "Payment history": (r) => r.receipts.length,
        Disputed: (r) => r.dispute,
        Incoming: (r) => r.stage === "Incoming",
        Running: (r) => !r.closed && !r.lab && r.status === "Unbilled",
        "Pending payments": (r) =>
          r.data.Balance > 0 && r.status !== "Unbilled",
        "Part paid": (r) => ["Part paid", "Partially paid"].includes(r.status),
        Paid: (r) => r.status === "Paid",
        Approvals: (r) => r.pending,
        "Ready for handover": (r) =>
          r.invoice &&
          !r.data.Balance &&
          [r.invoice, ...r.receipts.map((x) => x.id)].some(
            (id) =>
              !s.handover.some((h) => h.invoice === r.id && h.document === id),
          ),
        Refunds: (r) => r.pending?.kind === "refund" || r.data.Balance < 0,
        Invoices: (r) => r.invoice,
      };
  const primary = rx
    ? Object.keys(metrics)
    : ["Incoming", "Outstanding", "Paid"];
  const filtered = rows.filter(
    (r) =>
      (!metrics[tab] || metrics[tab](r)) &&
      (!from || r.created?.slice(0, 10) >= from) &&
      (!to || r.created?.slice(0, 10) <= to) &&
      (!category ||
        r.type === category ||
        r.lines?.some((l) => l.category === category)) &&
      [
        patient(s, r.patient),
        r.patient,
        r.id,
        r.visit,
        r.invoice,
        r.doctor,
        r.department,
        r.type,
        r.status,
        r.stage,
        r.data.Medicine,
        r.example,
        find(s, r.patient)?.data.Mobile,
        ...(r.receipts || []).map((x) => x.id),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  if (sort === "Patient")
    filtered.sort((a, b) =>
      patient(s, a.patient).localeCompare(patient(s, b.patient)),
    );
  if (sort === "Oldest") filtered.reverse();
  const datePage = Math.min(
    page,
    Math.max(0, Math.ceil(filtered.length / 10) - 1),
  );
  return (
    <>
      <div className="ac-tiles">
        {Object.entries(metrics)
          .filter(
            ([name]) =>
              rx ||
              ["Incoming", "Outstanding", "Collected today", "Paid"].includes(
                name,
              ),
          )
          .map(([name, test]) => (
            <button
              key={name}
              onClick={() => {
                setTab(name);
                move(0);
              }}
            >
              <small>
                {name}
                <ArrowUpRight size={16} />
              </small>
              <strong>
                {name === "Outstanding"
                  ? rupees(sum(rows.filter(test), (x) => x.data.Balance))
                  : name === "Collected today"
                    ? rupees(sum(collections, (x) => x.amount))
                    : rows.filter(test).length}
              </strong>
            </button>
          ))}
      </div>
      {!rx && can(u, "reports") && (
        <>
          <div className="ac-tiles">
            {[
              ["Collected today", sum(collections, (x) => x.amount)],
              ["Outstanding", sum(rows, (x) => Math.max(0, x.data.Balance))],
              [
                "Advances received",
                sum(payments, (x) => (x.advance ? x.amount : 0)),
              ],
              ["Refunds issued", -sum(payments, (x) => Math.min(0, x.amount))],
            ].map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                <strong>{rupees(v)}</strong>
              </div>
            ))}
          </div>
          <details className="ac-box">
            <summary>Financial breakdown · all requests</summary>
            <div className="ac-row">
              Invoiced{" "}
              <b>{rupees(sum(rows, (r) => (r.invoice ? r.data.Total : 0)))}</b>
            </div>
            <div className="ac-row">
              Discounts <b>{rupees(totals(rows).discount)}</b>
            </div>
            {[
              [payments, "method", "Payment method"],
              [payments, "actor", "Employee"],
              [
                rows.flatMap((x) => x.lines || []).filter((l) => !l.cancelled),
                "category",
                "Gross service charges",
              ],
            ].map(([data, k, title]) => (
              <div key={k}>
                <h3>{title}</h3>
                {Object.entries(Object.groupBy(data, (x) => x[k])).map(
                  ([name, items]) => (
                    <div key={name} className="ac-line">
                      <span>{name}</span>
                      <b>{rupees(sum(items, (x) => x.amount ?? x.net))}</b>
                    </div>
                  ),
                )}
              </div>
            ))}
            <Button
              variant="outline"
              onClick={() =>
                download(
                  "billing.json",
                  JSON.stringify(
                    filtered.map((x) => ({
                      patient: x.patient,
                      visit: x.visit,
                      id: x.id,
                      status: x.status,
                      total: x.data.Total / 100,
                      balance: x.data.Balance / 100,
                    })),
                    null,
                    2,
                  ),
                )
              }
            >
              Export filtered totals
            </Button>
          </details>
        </>
      )}
      {rx && <Supplies user={u} area="Pharmacy" state={lab} refresh={refresh}/>}
      {(rx || can(u, "catalog") || can(u, "reports")) && (
        <details className="ac-box">
          <summary>Inventory · {s.settings.batches.length} batches</summary>
          {s.settings.batches.map((b) => (
            <div className="ac-line" key={b.batch}>
              <div>
                <b>
                  {b.medicine} · {b.batch}
                </b>
                <p>
                  {[b.generic, b.category, b.manufacturer, b.supplier]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <small>
                  Expiry {b.expiry} · Stock {b.quantity} · Reorder {b.reorder} ·
                  Sale {rupees(b.price)}{" "}
                  {b.cost ? " · Purchase " + rupees(b.cost) : ""}
                </small>
              </div>
              {can(u, "catalog") && (
                <Button
                  variant="outline"
                  onClick={() =>
                    ask("Edit medicine", {
                      ...b,
                      purchase: b.cost ? b.cost / 100 : "",
                      selling: b.price / 100,
                      availability: b.inactive ? "Inactive" : "Active",
                    })
                  }
                >
                  Edit medicine
                </Button>
              )}
              <Tag
                text={
                  b.inactive
                    ? "Inactive"
                    : b.blocked
                      ? "Blocked"
                      : b.expiry < s.day
                        ? "Expired"
                        : free(s, b) +
                          " available" +
                          (free(s, b) <= b.reorder ? " · Low stock" : "")
                }
              />
            </div>
          ))}
        </details>
      )}
      <section className="ac-box ac-stack">
        <div className="ac-tabs">
          {["All", ...primary].map((k) => (
            <button
              key={k}
              aria-pressed={tab === k}
              onClick={() => {
                setTab(k);
                move(0);
              }}
            >
              {k}
            </button>
          ))}
          {!rx && (
            <select
              className="rounded-lg border bg-background p-2 text-sm"
              aria-label="More billing views"
              value={primary.includes(tab) || tab === "All" ? "" : tab}
              onChange={(e) => {
                setTab(e.target.value || "All");
                move(0);
              }}
            >
              <option value="">More views</option>
              {Object.keys(metrics)
                .filter((k) => !primary.includes(k))
                .map((k) => (
                  <option key={k}>{k}</option>
                ))}
            </select>
          )}
        </div>
        <Field
          label={rx ? "Find a prescription" : "Find a patient or bill"}
          placeholder="Patient, UHID, mobile or reference"
          value={q}
          onChange={(v) => {
            search(v);
            move(0);
          }}
        />
        <details>
          <summary>
            Filters & sort{" "}
            {[category, from, to, sort !== "Latest" && sort]
              .filter(Boolean)
              .join(" · ")}
          </summary>
          <div className="ac-filters">
            <Field label="From" type="date" value={from} onChange={startDate} />
            <Field label="Through" type="date" value={to} onChange={endDate} />
            {!rx && (
              <Field
                label="Department / setting"
                options={[
                  ...new Set(
                    rows
                      .flatMap((x) => [
                        x.type,
                        ...(x.lines || []).map((l) => l.category),
                      ])
                      .filter(Boolean),
                  ),
                ]}
                value={category}
                onChange={(v) => {
                  select(v);
                  move(0);
                }}
              />
            )}
            <Field
              label="Sort"
              options={["Latest", "Oldest", "Patient"]}
              value={sort}
              onChange={order}
            />
          </div>
        </details>
        {!filtered.length && (
          <div className="ac-row">
            <p>No matches in this view.</p>
            <Button
              variant="outline"
              onClick={() => {
                search("");
                select("");
                startDate("");
                endDate("");
                setTab("All");
                move(0);
                order("Latest");
              }}
            >
              Show all
            </Button>
          </div>
        )}
        <div>
          {filtered.slice(datePage * 10, datePage * 10 + 10).map((r) => (
            <button key={r.id} className="ac-line" onClick={() => go(r.id)}>
              <div>
                <b>{patient(s, r.patient)}</b>
                <p>
                  {[
                    r.patient,
                    r.id,
                    r.type,
                    r.visit,
                    r.doctor,
                    r.department,
                    r.data.Medicine,
                    r.example && "Demo · " + r.example,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              {!rx && can(u, "balance") && (
                <small>
                  {r.verified || r.invoice
                    ? "Verified"
                    : "Pending verification"}{" "}
                  · {rupees(r.data.Total)} · Paid {rupees(r.data.Paid)}
                  <br />
                  {r.cashier || r.stage} ·{" "}
                  {date(r.history[0]?.time || r.created)}
                </small>
              )}
              <Tag
                text={
                  r.dispute
                    ? "Disputed"
                    : r.pending
                      ? "Pending " + r.pending.kind
                      : r.closed
                        ? "Closed"
                        : r.stage === "Incoming"
                          ? "Incoming"
                          : r.status
                }
              />
              {!rx && can(u, "balance") && (
                <div>
                  <b>{rupees(r.data.Balance)}</b>
                  <p>Outstanding</p>
                </div>
              )}
              <ArrowUpRight size={18} />
            </button>
          ))}
        </div>
        <div className="ac-row">
          <small>
            {filtered.length} records · Page {datePage + 1}
          </small>
          <div>
            <Button
              variant="ghost"
              disabled={!datePage}
              onClick={() => move(datePage - 1)}
            >
              Previous
            </Button>
            <Button
              variant="ghost"
              disabled={filtered.length <= (datePage + 1) * 10}
              onClick={() => move(datePage + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </section>
      {rx ? (
        <Link to="/work/12">Prescription records ↗</Link>
      ) : (
        <div className="ac-stack">
          {can(u, "pay") && (
            <Button onClick={() => ask("Close shift")}>Close shift</Button>
          )}
          {s.rows
            .filter(
              (x) =>
                x.module === 14 &&
                x.status === "Shift closed" &&
                (x.owner === u.id || can(u, "reports")),
            )
            .map((x) => (
              <p key={x.id}>
                {x.id} · Expected {rupees(x.data.Expected)} · Variance{" "}
                {rupees(x.data.Variance)}
              </p>
            ))}
        </div>
      )}
      {!rx &&
        can(u, "manage") &&
        prescriptions(s).some(
          (x) =>
            x.ownerRx && ["Signed", "Partial", "Reserved"].includes(x.status),
        ) && (
          <details className="ac-box">
            <summary>Pharmacy assignments</summary>
            {prescriptions(s)
              .filter(
                (x) =>
                  x.ownerRx &&
                  ["Signed", "Partial", "Reserved"].includes(x.status),
              )
              .map((x) => (
                <div key={x.id} className="ac-line">
                  <span>
                    {x.id} · {x.pharmacist || x.ownerRx} · {x.status}
                  </span>
                  <Button
                    variant="outline"
                    onClick={() => ask("Release assignment", { rxId: x.id })}
                  >
                    Return to queue
                  </Button>
                </div>
              ))}
          </details>
        )}
      {can(u, "catalog") && !rx && (
        <details className="ac-box">
          <summary>Service catalogue & pharmacy policy</summary>
          <Button onClick={() => ask("Toggle discharge day")}>
            Discharge day ·{" "}
            {s.excludeDischargeDay ? "Exclude for overnight stays" : "Include"}
          </Button>
          <Button onClick={() => ask("Toggle queue forwarding")}>
            Queue checked-in patients on payment ·{" "}
            {s.forwardPaid !== false ? "On" : "Off"}
          </Button>
          {u.roles.includes("HOSPITAL_ADMIN") && !find(s, "UH-DEMO-RIYA") && (
            <Button onClick={() => ask("Import Riya treatment")}>
              Import Riya treatment
            </Button>
          )}
          {u.roles.includes("HOSPITAL_ADMIN") && !s.exampleImport && (
            <Button
              className="mb-4"
              variant="outline"
              onClick={() => ask("Import demo bills")}
            >
              Import demo bills
            </Button>
          )}
          <div className="ac-row">
            <Button
              onClick={() =>
                ask("Save service", {
                  from: s.day,
                  active: "Active",
                  limit: 0,
                  tax: 0,
                  policy: "Standard",
                })
              }
            >
              New service
            </Button>
            <Button variant="outline" onClick={() => ask("Direct sale policy")}>
              Direct sales · {s.allowDirect ? "Enabled" : "Disabled"}
            </Button>
          </div>
          <p>
            Medicine and diagnostic prices come from their existing department
            catalogues.
          </p>
          {list(s)
            .filter((x) => !["S4", "S5", "S6"].includes(x.code))
            .map((x) => (
              <button
                className="ac-line"
                key={x.code}
                onClick={() =>
                  ask("Save service", {
                    ...x,
                    rate: x.price / 100,
                    active: x.active ? "Active" : "Inactive",
                  })
                }
              >
                {x.name} · {x.active ? "Active" : "Inactive"}
                <b>
                  {rupees(x.price)} / {x.unit}
                </b>
              </button>
            ))}
        </details>
      )}
    </>
  );
}
export default function Accounts({ rx }) {
  const { user: u } = useAuth();
  const [params, setParams] = useSearchParams();
  const [data, set] = useState(null),
    [modal, open] = useState(null),
    [error, fail] = useState(""),
    [busy, work] = useState(false),
    [notice, tell] = useState(""),
    [version, reload] = useState(0);
  const lock = useRef(false);
  const allowed = rx ? pharmacy(u) : can(u, "view");
  useEffect(() => {
    if (!allowed) return;
    let live = true;
    const refresh = () =>
      dataset()
        .then((db) => {
          if (live) set({ ...load(db, u), db });
        })
        .catch((e) => {
          if (live) fail(e.message);
        });
    refresh();
    const storage = () => {
      if (live)
        tell("Records changed in another tab. Refresh before continuing.");
    };
    window.addEventListener("storage", storage);
    return () => {
      live = false;
      window.removeEventListener("storage", storage);
    };
  }, [u, version, allowed]);
  if (!allowed) return <Navigate to="/403" replace />;
  const go = (id) => {
    setParams(id ? { id } : {});
    fail("");
    tell("");
  };
  const refresh = () => {
    open(null);
    fail("");
    tell("");
    reload((v) => v + 1);
  };
  if (!data)
    return (
      <p>
        {error || "Loading workspace…"}
        {error && <Button onClick={refresh}>Retry</Button>}
      </p>
    );
  const { s, db } = data;
  const rows = rx ? prescriptions(s) : records(data),
    r = rows.find((x) => x.id === params.get("id"));
  const ask = (action, initial = {}) => {
    fail("");
    open({ action, initial });
  };
  const run = async (action, p) => {
    if (lock.current) return;
    lock.current = true;
    work(true);
    try {
      const cmd = {
        action,
        key: action === "Release assignment" ? p.rxId || r?.id : r?.id,
        data: p,
        lab: !!r?.lab,
        id: r?.id,
        task: r?.task?.id,
      };
      await save(db, u, data, cmd);
      const next = load(db, u);
      set({ ...next, db });
      if (["New bill", "New sale"].includes(action)) go(next.s.events[0].id);
      open(null);
      fail("");
      tell(
        action === "Verify & pay" ||
          action === "Collect payment" ||
          action === "Record payment"
          ? p.outcome === "Failed"
            ? "Payment failed. No payment recorded."
            : "Payment recorded. Open Receipt to print or download."
          : action + " · Saved",
      );
    } catch (e) {
      fail(e.message);
    } finally {
      lock.current = false;
      work(false);
    }
  };
  const props = { s, r, rx, rows, u, ask, go };
  return (
    <main className="ac-page ac-stack">
      <header className="ac-row">
        <div>
          <h1>
            {rx ? <Pill /> : <ReceiptText />}
            {rx ? "Pharmacy" : "Billing counter"}
          </h1>
          <p>
            {s.facility} · Demo transactions · {s.day}
          </p>
        </div>
        <div className="ac-tabs">
          <Button variant="outline" onClick={refresh}>
            <RefreshCw />
            Refresh
          </Button>
          {!r && rx && (
            <Button
              onClick={() =>
                ask(rx ? "New sale" : "New bill", {
                  patient: params.get("patient") || "",
                })
              }
            >
              <Plus />
              New sale
            </Button>
          )}
        </div>
      </header>
      {params.get("id") && !r && (
        <p role="alert">
          Record unavailable in this facility. Select another request or
          refresh.
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && !modal && <p role="alert">{error}</p>}
      {r ? (
        <Detail {...props} key={r.id} />
      ) : (
        <Queue
          {...props}
          lab={data.lab}
          refresh={refresh}
          filter={params.get("patient")}
          department={params.get("department")}
        />
      )}
      {modal && (
        <Form
          {...modal}
          error={error}
          close={() => {
            open(null);
            fail("");
          }}
          s={s}
          r={r}
          run={run}
          busy={busy}
        />
      )}
    </main>
  );
}
