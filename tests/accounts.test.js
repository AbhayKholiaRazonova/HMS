import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { users, facilities } from "../src/mocks/data.js";
import { definitions } from "../src/config/roles.js";
import { resolve } from "../src/utils/authorization.js";
import { initial } from "../src/modules/operations/engine.js";
import {
  execute,
  bills,
  find,
  post,
  occupancy,
  free,
  init,
} from "../src/modules/billing/engine.js";
import { can, cashier } from "../src/modules/billing/access.js";
import { eligible } from "../src/modules/laboratory/access.js";
const db = JSON.parse(readFileSync("src/mocks/dashboardData.json")),
  facility = facilities[0];
const actor = (role) =>
  resolve(
    { ...users.find((x) => x.roles.includes(role)), facility },
    definitions,
  );
const desk = actor("RECEPTIONIST"),
  cash = actor("CASHIER"),
  finance = actor("ACCOUNTANT"),
  pharm = actor("PHARMACIST"),
  admin = actor("HOSPITAL_ADMIN");
const patient = "UH-2041";
function demo() {
  let s = initial(db, facility);
  init(s);
  const doIt = (u, action, data = {}, key = bills(s)[0]?.id) => {
    s = execute(s, u, { action, data, key });
    return s;
  };
  const bill = () => bills(s)[0];
  function start(u = cash) {
    doIt(u, "Accept request");
    doIt(u, "Start processing");
  }
  function issue(u = cash) {
    doIt(u, "Verify charges");
    doIt(u, "Generate invoice");
  }
  return { s: () => s, doIt, start, issue, bill };
}
test("Verify & pay validates before committing and receipts only once", () => {
  const { s, bill, doIt } = demo();
  post(s(), desk, { id: "DEMO", patient, module: 4 }, "S1", "DEMO/Consultation");
  const payment = { amount: bill().data.Total / 100, method: "Cash" };
  assert.throws(() => doIt(desk, "Verify & pay", payment));
  assert.throws(() => doIt(cash, "Verify & pay", { ...payment, amount: payment.amount + 1 }));
  assert.equal(bill().stage, "Incoming");
  doIt(cash, "Verify & pay", payment);
  assert.ok(bill().verified && bill().invoice);
  assert.equal(bill().data.Balance, 0);
  assert.throws(() => doIt(cash, "Verify & pay", payment));
  assert.equal(s().receipts.filter(r => r.invoice === bill().id).length, 1);
});
for (const [type, code] of [
  ["OPD", "S1"],
  ["Direct", "S0"],
  ["Emergency", "S11"],
  ["Surgery", "S14"],
  ["ICU", "S9"],
  ["IPD", "S7"],
]) {
  test(type + " bill completes without any lab dependency", () => {
    const { doIt, bill, start, issue, s } = demo();
    if (["Surgery", "ICU", "IPD"].includes(type))
      post(
        s(),
        actor("BED_MANAGER"),
        { id: "VIS-1", patient, module: 7 },
        code,
        "SERVICE-1",
        1,
        type,
      );
    else doIt(desk, "New bill", { patient, type, code, qty: 1 });
    assert.throws(() => start(desk));
    start();
    issue();
    const p = { amount: bill().data.Total / 100, method: "Cash" };
    doIt(cash, "Collect payment", p);
    assert.throws(() => doIt(cash, "Collect payment", p));
    assert.equal(bill().status, "Paid");
    doIt(desk, "Confirm handover");
    assert.throws(() => doIt(desk, "Confirm handover"));
  });
}
test("Custom cashier access, facility guards, deposit, independent discount and split receipts", () => {
  const both = { ...desk, accounts: cashier };
  assert.ok(eligible(both, "Billing"));
  assert.ok(!eligible(desk, "Billing"));
  assert.ok(!can({ ...cash, accounts: [] }, "pay"));
  const { doIt, start, issue, s, bill } = demo();
  doIt(both, "New bill", { patient, code: "S1", qty: 1 });
  assert.throws(() => start({ ...both, facility: "other" }));
  start(both);
  doIt(both, "Apply deposit", { amount: 100, method: "Cash" });
  doIt(both, "Request discount", { amount: 50, reason: "Demo" });
  assert.throws(() =>
    doIt({ ...both, accounts: [...cashier, "approveDiscount"] }, "Approve", {
      reason: "Self",
    }),
  );
  doIt(finance, "Approve", { reason: "Approved" });
  issue(both);
  const part = { amount: 200, method: "UPI", ref: "x" };
  assert.throws(() => doIt(both, "Collect payment", { ...part, split: part }));
  assert.equal(s().receipts.length, 1);
  doIt(both, "Collect payment", {
    ...part,
    split: { method: "Cash", amount: 250 },
  });
  assert.equal(bill().data.Balance, 0);
  doIt(both, "Request refund", { amount: 50, reason: "Correction" });
  doIt(finance, "Approve", { reason: "Checked" });
  assert.equal(bill().data.Paid, 50000);
  assert.equal(bill().data.Balance, 0);
});
test("Reservations, partial supply, quarantine, return and refund are bounded", () => {
  const { doIt, start, issue, bill, s } = demo();
  const sale = {
    patient,
    source: "External",
    ref: "DEMO",
    medicine: "Paracetamol",
    qty: 10,
  };
  doIt(pharm, "New sale", sale);
  const key = s().events[0].id;
  const go = (a, p) => doIt(pharm, a, p, key);
  go("Accept prescription");
  go("Verify prescription");
  assert.throws(() => go("Reserve stock", { qty: 10, batch: "RX-401" }));
  go("Reserve stock", { qty: 4, batch: "RX-401" });
  assert.equal(free(s(), s().settings.batches[0]), 2);
  assert.equal(bills(s()).length, 0);
  go("Dispense");
  start();
  issue();
  doIt(cash, "Collect payment", { amount: 400, method: "Cash" });
  assert.equal(find(s(), key).status, "Partial");
  assert.throws(() => go("Dispense"));
  const data = { qty: 2, reason: "Demo", sale: bill().lines[0].id };
  go("Return medicine", data);
  assert.throws(() => go("Return medicine", { ...data, qty: 3 }));
  assert.equal(bill().data.Balance, -20000);
  doIt(cash, "Request refund", { amount: 200, reason: "Return" });
  doIt(finance, "Approve", { reason: "Checked" });
  assert.equal(bill().data.Balance, 0);
  assert.equal(s().settings.batches[0].quantity, 2);
  assert.equal(s().settings.batches[0].quarantined, 2);
});
test("Visit isolation, historical prices, charge retry and discharge cutoff", () => {
  const { s, doIt, bill } = demo();
  const r = {
    id: "ADM",
    module: 7,
    patient,
    status: "Discharged",
    data: { Ward: "Ward" },
    history: [
      { label: "Complete discharge", billingDate: "2026-12-04" },
      { label: "Admit", billingDate: "2026-12-02" },
    ],
  };
  s().rows.push(r);
  occupancy(s(), cash, r);
  occupancy(s(), cash, r);
  assert.equal(bill().lines.length, 3);
  const original = bill().data.Total;
  doIt(admin, "Save service", {
    service: { ...s().services.find((x) => x.code === "S8"), price: 999 },
  });
  assert.equal(bill().data.Total, original);
  post(s(), cash, { id: "OTHER", module: 5, patient }, "S1", "other-visit");
  assert.equal(bills(s()).length, 2);
});
test("Direct pharmacy policy, expired and blocked batches, cancellation and retries", () => {
  const { s, doIt } = demo();
  const p = {
    patient,
    source: "Direct",
    medicine: "Paracetamol",
    confirmed: true,
    qty: 1,
  };
  assert.throws(() => doIt(pharm, "New sale", p));
  doIt(admin, "Direct sale policy");
  doIt(pharm, "New sale", p);
  const k = s().events[0].id;
  doIt(pharm, "Accept prescription", {}, k);
  doIt(pharm, "Verify prescription", {}, k);
  for (const patch of [
    { blocked: true },
    { blocked: false, expiry: "2000-01-01" },
  ]) {
    Object.assign(s().settings.batches[0], patch);
    assert.throws(() =>
      doIt(pharm, "Reserve stock", { batch: "RX-401", qty: 1 }, k),
    );
  }
  doIt(pharm, "Cancel prescription", { reason: "Unavailable" }, k);
  assert.equal(bills(s()).length, 0);
});

test("Admin demo import adds labelled cases once and preserves existing bills", async () => {
  const { importExamples } = await import("../src/modules/billing/examples.js");
  const { s, doIt, bill } = demo();
  doIt(desk, "New bill", { patient, code: "S0", qty: 1 });
  const initial = bill();
  assert.throws(() => importExamples(s(), desk));
  const next = importExamples(s(), admin);
  assert.deepEqual(find(next, initial.id), initial);
  assert.equal(bills(next).length, 13);
  assert.equal(
    bills(next).filter((b) => b.example && b.status === "Part paid").length,
    1,
  );
  assert.throws(() => importExamples(next, admin));
});
test("Cancelled prepaid service creates bounded refundable credit, rejection preserves pending balance", () => {
  const { start, issue, doIt, bill } = demo();
  doIt(desk, "New bill", { patient, code: "S11", qty: 1 });
  start();
  issue();
  doIt(cash, "Collect payment", { method: "Cash", amount: 150 });
  doIt(cash, "Request refund", { amount: 50, reason: "Demo" });
  doIt(finance, "Reject", { reason: "Reviewed" });
  assert.equal(bill().data.Paid, 15000);
  doIt(cash, "Request cancellation", {
    line: bill().lines[0].id,
    reason: "Cancelled",
  });
  doIt(finance, "Approve", { reason: "Confirmed" });
  assert.equal(bill().data.Balance, -15000);
  doIt(cash, "Request refund", { amount: 150, reason: "Credit" });
  doIt(finance, "Approve", { reason: "Checked" });
  assert.equal(bill().data.Balance, 0);
  assert.equal(bill().status, "Refunded");
  assert.equal(bill().original.data.Total, 15000);
});

test("Riya treatment includes previously settled appointment once and remains isolated", async () => {
  const { importTreatment, treatment, clearance } =
    await import("../src/modules/billing/treatment.js");
  const s = importTreatment(demo().s(), admin);
  assert.throws(() => importTreatment(s, admin));
  const adm = find(s, "ADM-DEMO-RIYA");
  const linked = treatment(s, bills(s), bills(s)[0]);
  assert.equal(linked.length, 2);
  const total = (k) => linked.reduce((sum, b) => sum + (b.data[k] || 0), 0);
  assert.deepEqual(
    [
      total("Total") + total("Reduction"),
      total("Reduction"),
      total("Total"),
      total("Paid"),
      total("Balance"),
    ],
    [3540000, 100000, 3440000, 120000, 3320000],
  );
  let state = JSON.parse(JSON.stringify(s));
  for (const action of [
    "Accept request",
    "Start processing",
    "Verify charges",
    "Generate invoice",
    "Collect payment",
  ])
    state = execute(state, cash, {
      action,
      key: linked[0].id,
      data: { amount: 33200, method: "Cash" },
    });
  assert.equal(
    clearance(state, bills(state), adm).status,
    "Financially cleared",
  );
  assert.equal(state.receipts.length, 2);
  const { transition } = await import("../src/modules/operations/engine.js");
  const { clinicalEvent } = await import("../src/modules/billing/engine.js");
  const manager = actor("BED_MANAGER");
  const discharged = transition(
    state,
    manager,
    7,
    adm.id,
    "Complete discharge",
    {
      Checklist: "Reviewed",
      "Billing handoff": "Paid in full",
      "Safety checks": state.settings.checks["Complete discharge"].join(" · "),
    },
  );
  clinicalEvent(discharged, manager, "Complete discharge");
  assert.equal(find(discharged, adm.id).status, "Discharged");
  assert.deepEqual(discharged.beds, state.beds);
  assert.equal(bills(discharged).length, 2);
  assert.equal(clearance(discharged, bills(discharged), adm).outstanding, 0);
});
test("Dispense before payment, disputed quantity corrected at source, failed payment produces no receipt", () => {
  const { s, doIt, bill, start, issue } = demo();
  doIt(pharm, "New sale", {
    patient,
    medicine: "Paracetamol",
    source: "External",
    ref: "DEMO",
    qty: 3,
  });
  const id = s().events[0].id;
  for (const action of [
    "Accept prescription",
    "Verify prescription",
    "Reserve stock",
    "Dispense",
  ])
    doIt(pharm, action, { batch: "RX-401", qty: 3 }, id);
  start();
  assert.throws(() => doIt(cash, "Add service", { code: "S14", qty: 1 }));
  const line = bill().lines[0].id;
  doIt(cash, "Dispute medicine", { line, reason: "One unit not supplied" });
  assert.throws(() => issue());
  doIt(
    pharm,
    "Return medicine",
    {
      sale: line,
      qty: 1,
      disposition: "Restock",
      reason: "Sealed unit verified",
    },
    id,
  );
  assert.equal(bill().data.Total, 20000);
  issue();
  doIt(cash, "Collect payment", {
    outcome: "Failed",
    method: "Cash",
    amount: 200,
  });
  assert.equal(s().receipts.length, 0);
  assert.equal(bill().data.Balance, 20000);
  for (let i = 0; i < 2; i++)
    doIt(cash, "Collect payment", { amount: 100, method: "Cash" });
  assert.equal(s().receipts.length, 2);
  assert.equal(bill().status, "Paid");
});
test("Registration, booking using doctor fee, payment and sign do not double charge", async () => {
  const { clinicalEvent } = await import("../src/modules/billing/engine.js");
  const { s, doIt, bill, start, issue } = demo();
  const a = {
    id: "APPOINTMENT",
    module: 4,
    patient,
    status: "Checked in",
    history: [],
    data: { Provider: "Dr Arjun Menon", Fee: 1000, Date: s().day },
  };
  s().rows.unshift(a);
  s().events.unshift({ id: patient });
  clinicalEvent(s(), desk, "Register patient");
  s().events.unshift({ id: a.id });
  clinicalEvent(s(), desk, "Book appointment");
  assert.equal(bill().lines.length, 2);
  assert.equal(bill().lines[1].price, 100000);
  // Paid check-ins enter OPD automatically by default.
  start();
  issue();
  doIt(cash, "Collect payment", {
    method: "Cash",
    amount: bill().data.Total / 100,
  });
  assert.equal(find(s(), a.id).status, "In queue");
  post(
    s(),
    actor("DOCTOR"),
    { patient, module: 5, id: "OPD-1", parent: a.id },
    "S1",
    "OPD-1/Consultation",
  );
  assert.equal(bills(s()).length, 1);
});
