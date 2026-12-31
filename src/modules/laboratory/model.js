import { eligible, label } from "./access.js";
export const active = (r) => r.tasks.filter((t) => !t.end);
export const pending = (t) => !t.accepted;
export const live = (r) => r.tests.filter((x) => !x.cancelled);
export const money = (n) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const round = (n) => Math.round(n * 100) / 100;
export function bill(r) {
  const gross = round(live(r).reduce((n, x) => n + x.price, 0));
  const paid = round(r.payments.reduce((n, p) => n + p.amount, 0));
  const total = round((gross * (100 - (r.discount || 0))) / 100);
  const balance = round(total - paid);
  const status =
    balance < 0
      ? "Refund due"
      : r.payments.length && !paid
        ? "Refunded"
        : r.exception === "Waiver"
          ? "Waived"
          : balance === 0
            ? "Paid"
            : paid
              ? "Partially paid"
              : "Pending";
  return {
    gross,
    total,
    paid,
    balance,
    status,
    cleared: balance === 0 || !!r.exception,
  };
}
export function overall(r) {
  const items = live(r);
  if (r.cancelled) return "Cancelled";
  if (!items.length) return "Draft";
  if (active(r).some((t) => t.pickup)) return "Awaiting patient handover";
  if (items.every((x) => x.report)) return "Completed";
  if (items.some((x) => x.report)) return "Partially completed";
  if (active(r).every((t) => t.hold)) return "On hold";
  if (active(r).some((t) => t.reason)) return "Returned";
  return r.stage;
}
export const minutes = (from, to = Date.now()) =>
  Math.max(0, Math.floor((to - from) / 60000));
export function timing(t, config, now = Date.now()) {
  const sla = config.sla[t.team],
    wait = minutes(t.received, t.accepted || t.end || now),
    work = t.accepted ? minutes(t.accepted, t.end || now) : 0;
  const limit =
    t.urgent && !t.accepted
      ? config.criticalMinutes
      : t.accepted
        ? sla.process
        : sla.accept;
  const ratio = (t.accepted ? work : wait) / limit;
  return {
    wait,
    work,
    alert: t.end
      ? ""
      : ratio >= 1
        ? "Overdue " + (t.accepted ? "processing" : "acceptance")
        : ratio >= 0.8
          ? "Approaching SLA"
          : "",
  };
}
export function status(t) {
  return t.end
    ? t.response
    : t.hold
      ? "On hold"
      : !t.accepted
        ? "Pending Acceptance"
        : t.phase || "Accepted";
}
export function canTake(u, t, config) {
  return (
    eligible(u, t.team) &&
    !config.unavailable.includes(u.id) &&
    (!t.assigned || t.assigned === u.id)
  );
}
export function canRead(r, u) {
  if (r.facility !== u.facility) return false;
  if (eligible(u, "Patient"))
    return r.source === "Internal" && r.patient.id === u.own;
  return (
    eligible(u, "Admin") ||
    (r.creator === u.id && eligible(u, r.tasks[0].team)) ||
    r.tests.some(
      (x) => x.report && r.doctorId === u.id && eligible(u, "Doctor"),
    ) ||
    r.tasks.some(
      (t) =>
        eligible(u, t.team) &&
        (t.owner === u.id ||
          t.assigned === u.id ||
          (!t.end && !t.assigned && !t.owner)),
    )
  );
}
export const catalogue = (c) =>
  c.catalog.filter(
    (x) =>
      x.active &&
      c.categories.some((p) => p.active && p.name === x.category) &&
      c.subcategories.some(
        (p) => p.active && p.parent === x.category && p.name === x.sub,
      ),
  );
export function metrics(requests, config, now = Date.now()) {
  const count = (fn) => requests.filter(fn).length;
  const tasks = requests.flatMap(active);
  const queued = (team, owned = false) =>
    tasks.filter((t) => t.team === team && !!t.accepted === owned).length;
  const tests = requests.flatMap(live);
  return {
    Requests: requests.length,
    Today: count(
      (r) =>
        new Date(r.created).toDateString() === new Date(now).toDateString(),
    ),
    "Billing incoming": queued("Billing"),
    "Billing active": queued("Billing", true),
    "Payment pending": count((r) => !!r.invoice && !bill(r).cleared),
    "Collection incoming": queued("Collection"),
    "Pending samples": tests.filter((x) => x.status === "Pending collection")
      .length,
    "Collected tests": tests.filter((x) => x.sample).length,
    "Technician incoming": queued("Testing"),
    "Testing active": queued("Testing", true),
    "Verification incoming": queued("Verification"),
    "Under review": queued("Verification", true),
    "Imaging tasks": tasks.filter((t) =>
      ["Imaging", "Reading"].includes(t.team),
    ).length,
    "Awaiting patient handover": count((r) => active(r).some((t) => t.pickup)),
    "Released tests": tests.filter((x) => x.report).length,
    "Doctor acknowledgement": tasks.filter(
      (t) => t.team === "Doctor" && !t.intake && !t.accepted,
    ).length,
    "Partial requests": count((r) => overall(r) === "Partially completed"),
    "Completed requests": count((r) => overall(r) === "Completed"),
    "Returned tasks": tasks.filter((t) => t.reason).length,
    "On hold": tasks.filter((t) => t.hold).length,
    "Overdue requests": count((r) =>
      active(r).some((t) => timing(t, config, now).alert.startsWith("Overdue")),
    ),
    "Cancelled requests": count((r) => overall(r) === "Cancelled"),
    "Net receipts": money(requests.reduce((n, r) => n + bill(r).paid, 0)),
  };
}
export function exceptions(r, t, config, staff, now) {
  const issues = [];
  if (!t.owner && !t.assigned) issues.push("Unassigned");
  const available = staff.filter((u) => canTake(u, t, config));
  if (!available.some((u) => !t.owner || t.owner === u.id))
    issues.push("Employee unavailable");
  if (t.hold) issues.push("On hold: " + t.hold);
  if (t.reason) issues.push(t.reason);
  if (t.escalation) issues.push("Escalated: " + t.escalation);
  if (t.team === "Billing" && r.pendingException)
    issues.push("Payment exception: " + r.pendingException);
  if (t.urgent && !t.accepted) issues.push("Critical acknowledgement pending");
  const alert = timing(t, config, now).alert;
  if (alert) issues.push(alert);
  return issues;
}
export const nextStep = (t) =>
  t.hold
    ? "Resume"
    : t.intake && t.started
      ? "Submit to billing"
      : pending(t)
        ? "Accept request"
        : !t.started
          ? "Start processing"
          : {
              Billing: "Clear balance and forward",
              Collection: "Collect and forward",
              Testing: "Submit results",
              Verification: "Review and release",
              Imaging: "Submit study",
              Reading: "Review and release",
              Doctor: "Mark reviewed",
              Desk: t.pickup ? "Confirm patient handover" : "Submit to billing",
            }[t.team];
export function history(r) {
  return r.tasks.map((t) => ({
    ...t,
    department: label(t.team),
    state: status(t),
  }));
}
