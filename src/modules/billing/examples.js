import examples from "./examples.json" with { type: "json" };
import { account, line, rate, check, init, recalc } from "./engine.js";
import { can } from "./access.js";

// Explicit import of synthetic snapshots. No live payment, approval or identity is simulated here.
export function importExamples(source, u) {
  check(
    source.facility === u.facility &&
      can(u, "catalog") &&
      u.roles.includes("HOSPITAL_ADMIN"),
  );
  check(!source.exampleImport, "Examples already imported");
  const s = structuredClone(source);
  init(s);
  const patients = s.rows.filter(
    (x) => x.module === 3 && !x.owner && x.status === "Registered",
  );
  check(
    patients.length >= examples.length,
    "Insufficient sample registrations",
  );
  const time = new Date().toISOString();
  for (const [i, example] of examples.entries()) {
    const { type, scenario, codes, stage } = example;
    const r = account(s, u, patients[i].id, "DEMO-" + (i + 1), type);
    r.example = scenario;
    for (const code of codes) {
      const item = rate(s, r, code);
      check(item, "Restore active base services before importing examples.");
      line(s, u, r, item, 1, r.visit + "/" + code, "Demo import");
    }
    if (stage === "Cancelled") {
      r.lines[0].cancelled = true;
      r.lines[0].reversal = "Demo cancellation";
      r.closed = true;
      r.stage = "Closed";
    }
    if (stage === "Discount") {
      const l = r.lines[0];
      l.discount = Math.floor((l.net * Math.min(10, l.limit)) / 100);
      r.data.Reduction = l.discount;
    }
    if (stage === "Deferred") r.deferred = true;
    recalc(r);
    const issued = ["Paid", "Partial", "Refund"].includes(stage);
    if (issued) {
      r.invoice = r.id;
      r.issued = time;
      r.verified = true;
      r.original = { lines: structuredClone(r.lines), data: { ...r.data } };
    }
    if (issued || stage === "Deposit") {
      const advance = stage === "Deposit",
        amount =
          advance || stage === "Partial"
            ? Math.floor(r.data.Total / 2)
            : r.data.Total;
      s.receipts.unshift({
        id: "DEMO-RC-" + r.id,
        actor: "Demo import",
        amount,
        invoice: r.id,
        patient: r.patient,
        advance,
        method: "Cash",
        date: s.day,
        time,
      });
      r.data.Paid = amount;
      if (advance) r.data["Deposit paid"] = amount;
    }
    if (stage === "Refund")
      r.pending = {
        kind: "refund",
        by: "Demo import",
        reason: "Synthetic duplicate charge review",
        value: r.data.Paid,
      };
    recalc(r);
    if (issued && !r.data.Balance) r.stage = "Settled";
    r.history.unshift({
      ...r.history[0],
      eventId: "DEMO-" + r.id,
      label: "Imported example · " + scenario,
      status: r.status,
      values: {},
    });
  }
  s.exampleImport = { time, actor: u.id, count: examples.length };
  return s;
}
