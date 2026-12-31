import { bill, active, live } from "../laboratory/model.js";
import { bills } from "./engine.js";
const paise = (v) => Math.round(v * 100);
export function records({ s, lab }) {
  const rows = bills(s).map((r) => ({
    ...r,
    invoice:
      r.invoice || (!r.lines && r.status !== "Unbilled" ? r.id : undefined),
    visit: r.visit || r.id,
    receipts: (s.receipts || []).filter((x) => x.invoice === r.id),
  }));
  for (const x of lab.requests) {
    if (!x.invoice && !active(x).some((t) => t.team === "Billing")) continue;
    const b = bill(x),
      task = active(x).find((t) => t.team === "Billing");
    const waived = x.exception === "Waiver";
    rows.push({
      id: x.id,
      lab: { exception: x.exception, pendingException: x.pendingException },
      task,
      visit: x.billingVisit || x.encounter || x.id,
      patient: x.patient.id,
      doctor: x.doctor,
      invoice: x.invoice,
      created: new Date(x.created).toISOString(),
      type: x.tests.every((t) => t.kind === "Imaging")
        ? "Radiology"
        : "Laboratory",
      stage: task ? (task.owner ? "Processing" : "Incoming") : "Forwarded",
      status:
        b.status === "Pending"
          ? x.invoice
            ? "Invoiced"
            : "Unbilled"
          : b.status,
      lines: live(x).map((t) => ({
        id: t.code,
        source: x.id + "/" + t.code,
        name: t.name,
        category: t.kind === "Imaging" ? "Radiology" : "Laboratory",
        qty: 1,
        price: paise(t.price),
        net: paise(t.price),
      })),
      history: x.history
        .filter((e) => e.team === "Billing")
        .map(({ action, time, actor, name }) => ({
          time,
          actor,
          name,
          label: action,
        })),
      receipts: x.payments.map((p) => ({
        ...p,
        actor: p.by,
        invoice: x.id,
        amount: paise(p.amount),
        date: new Date(p.time).toLocaleDateString("en-CA"),
      })),
      data: {
        Total: waived ? paise(b.paid) : paise(b.total),
        Reduction: paise(b.gross - (waived ? b.paid : b.total)),
        Paid: paise(b.paid),
        Balance: waived ? 0 : paise(b.balance),
      },
    });
  }
  return rows.sort(
    (a, b) =>
      new Date(b.history[0]?.time || b.created || 0) -
      new Date(a.history[0]?.time || a.created || 0),
  );
}
