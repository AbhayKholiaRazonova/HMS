import { project } from "../src/modules/operations/projections.js";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { users, facilities } from "../src/mocks/data.js";
import { actions, roles } from "../src/modules/operations/flows.js";
import {
  initial,
  transition,
  visible,
  choices,
  numeric,
} from "../src/modules/operations/engine.js";
const db = JSON.parse(readFileSync("src/mocks/dashboardData.json"));
const facility = facilities[0];
const actor = (key) => ({
  ...users.find((u) => u.roles.includes(roles[key])),
  facility,
});
function scenario() {
  let s = initial(db, facility);
  const find = (m) => s.rows.find((x) => x.module === m);
  function go(m, label, extra = {}, role) {
    const r = find(m);
    const a = actions.find(
      (x) =>
        x.module === m &&
        x.label === label &&
        (!x.from || r?.status === x.from),
    );
    assert(a, label + " from " + r?.status);
    const u = actor(role || a.by[0]);
    const opts = choices(s, u, r);
    const input = Object.fromEntries(
      a.fields.map((k) => [
        k,
        opts[k]?.[0] ||
          {
            Time: "10:30",
            Minutes: "60",
            Vitals: "120/80/70/98",
            "Safety checks": s.settings.checks[label]?.join(" · "),
            Date: s.day,
            "Expected delivery": s.day,
            Expiry: "2027-09-30",
            Mobile: "9000000011",
            Batch: "RX-401",
          }[k] ||
          (numeric.includes(k) ? "10" : "Sample"),
      ]),
    );
    s = transition(s, u, m, a.from ? r.id : null, label, {
      ...input,
      ...extra,
    });
    return find(m);
  }
  return { find, go, state: () => s };
}
test("Paid OPD queue is shared by assigned PA and doctor without a nurse step", () => {
  const { go, state } = scenario();
  go(4, "Check in");
  const row = go(4, "Issue token");
  const s = state(),
    doctor = actor("D");
  const provider = s.settings.providers.find(
    (p) => p.name === row.data.Provider,
  );
  const pa = {
    ...actor("Q"),
    provider: provider.id,
    roles: ["DOCTOR_PA"],
    status: "Active",
    assigned: [],
  };
  const sees = (u) => visible(s, u, 4).some((x) => x.id === row.id);
  assert.ok(sees(pa) && sees(doctor));
  assert.ok(!sees({ ...pa, provider: "different" }));
  assert.ok(!sees(actor("N")));
  const call = (source, u) => transition(source, u, 4, row.id, "Call patient");
  const called = call(s, pa);
  assert.throws(() => call(called, pa));
  for (const source of [called, s]) {
    const result = transition(source, doctor, 4, row.id, "Start consultation", {
      History: "Demo",
    });
    assert.equal(
      result.rows.filter((x) => x.module === 5 && x.parent === row.id).length,
      1,
    );
    assert.throws(() => call(result, pa));
  }
});
test("Patient registration and appointment collision", () => {
  const { go, state } = scenario();
  const p = go(3, "Register patient");
  assert(p.id.startsWith("UH-"));
  assert.throws(() => go(3, "Register patient"), /Mobile/);
  go(3, "Book appointment");
  assert.throws(() => go(3, "Book appointment"), /Slot/);
  assert.throws(() =>
    transition(state(), actor("I"), 3, null, "Register patient"),
  );
});
test("OPD through diagnostics, dispensing, procurement, receipt, claims, settlement", () => {
  const { go, find, state } = scenario();
  for (const label of ["Check in", "Issue token", "Start consultation"])
    go(4, label);
  for (const label of [
    "Document assessment",
    "Order laboratory test",
    "Order imaging",
    "Sign prescription",
    "Sign encounter",
    "Add signed addendum",
  ])
    go(5, label);
  for (const label of [
    "Collect specimen",
    "Reject specimen",
    "Collect specimen",
    "Accession",
    "Process specimen",
    "Enter result",
    "Verify result",
    "Release report",
    "Request correction",
    "Enter result",
    "Verify result",
    "Release report",
  ])
    go(10, label);
  for (const label of [
    "Schedule scan",
    "Safety screening",
    "Complete study",
    "Sign report",
    "Release report",
  ])
    go(11, label);
  assert.throws(() => go(12, "Dispense"), /stock/);
  assert.equal(go(12, "Dispense", { "Units supplied": "6" }).status, "Partial");
  for (const label of [
    "Raise requisition",
    "Approve purchase",
    "Issue purchase order",
    "Receive stock",
  ])
    go(13, label);
  go(12, "Dispense", { "Units supplied": "4" });
  assert.equal(find(14).data.Total, 360000);
  go(14, "Apply deposit", { Deposit: "1000" });
  assert.equal(go(14, "Generate invoice").data.Balance, 260000);
  for (const label of [
    "Verify policy",
    "Check eligibility",
    "Request authorization",
    "Authorize",
    "Prepare claim",
    "Submit claim",
    "Deny",
    "Appeal",
    "Approve claim",
    "Settle claim",
  ])
    go(15, label, { Patient: "UH-2041" });
  assert.throws(() => go(14, "Collect payment", { Amount: "2600" }));
  go(14, "Collect payment", { Amount: "2590" });
  assert.equal(find(14).data.Balance, 0);
  const postings = state().rows.filter((x) => x.module === 16);
  assert(postings.length >= 5);
  assert(
    postings.some(
      (x) => x.data.Credit === "Services" && x.data["Credit amount"] === 360000,
    ),
  );
  const snapshot = project(db, state());
  assert.equal(snapshot.invoices[0].billed, 3600);
  assert.equal(snapshot.invoices[0].outstanding, 0);
  assert.equal(snapshot.labResults[0].status, "Released");
  assert(visible(state(), actor("I"), 18).some((r) => r.data.Receipt));
  assert.throws(() => visible(state(), actor("K"), 18, "other"));
  for (const label of [
    "Approve contract",
    "Calculate fees",
    "Compliance check",
    "Finance approval",
    "Second approval",
    "Simulate payout",
  ])
    go(17, label);
  assert.equal(find(17).data.Net, 11500000);
  for (const row of state().rows.filter((r) => r.module === 16))
    assert.equal(row.data["Debit amount"], row.data["Credit amount"]);
});
test("Triage, admission and nursing", () => {
  const { go, state, find } = scenario();
  for (const label of [
    "Emergency arrival",
    "Triage",
    "Assess emergency",
    "Request admission",
  ])
    go(6, label);
  go(7, "Reserve bed");
  go(7, "Admit");
  go(8, "Nursing assessment");
  go(7, "Transfer");
  assert(state().beds.some((b) => b.status === "Cleaning"));
  go(7, "Complete cleaning");
  assert.equal(find(8).status, "Under care");
});
test("Surgery and configuration", () => {
  const { go, state } = scenario();
  for (const label of [
    "Request surgery",
    "Clinical clearance",
    "Record consent",
    "Pre-anaesthetic assessment",
    "Schedule theatre",
    "Readiness check",
    "Time out",
    "Operative record",
    "Recovery assessment",
    "Sign operation",
  ])
    go(9, label);
  go(21, "Add department");
  go(21, "Add provider schedule", { "Department name": "Sample" });
  assert(state().settings.departments.includes("Sample"));
});
test("Closed periods block postings until approved reopening", () => {
  const { go, state } = scenario();
  go(16, "Submit close");
  go(16, "Close period");
  assert(state().closed);
  for (const label of ["Check in", "Issue token", "Start consultation"])
    go(4, label);
  go(5, "Document assessment");
  go(5, "Sign encounter");
  assert.throws(() => go(14, "Generate invoice"), /closed/);
  go(16, "Request reopening");
  go(16, "Reopen period");
  assert.equal(go(14, "Generate invoice").status, "Invoiced");
});

test("Staff separation, patient merges and report access", () => {
  const { go, state } = scenario();
  go(3, "Register patient");
  go(3, "Request merge");
  assert.equal(go(3, "Approve merge").status, "Merged");
  assert.throws(() => visible(state(), actor("D"), 20));
  assert.throws(() =>
    visible(state(), { ...actor("A"), facility: facilities[1] }, 3),
  );
  assert.throws(() =>
    transition(
      state(),
      actor("V"),
      10,
      state().rows.find((x) => x.module === 10).id,
      "Release report",
      { Impression: "Example" },
    ),
  );
});

test("Registration records a facility-scoped preference without reserving an appointment", () => {
  const { go, state } = scenario();
  const before = state().rows.filter((r) => r.module === 4).length;
  const input = {
    Department: "Cardiology",
    "Preferred doctor": "Dr Arjun Menon",
  };
  assert.throws(
    () => go(3, "Register patient", { ...input, Department: "Surgery" }, "A"),
    /department/,
  );
  const row = go(3, "Register patient", input, "A");
  assert.equal(row.data.Department, "Cardiology");
  assert.equal(row.data["Preferred doctor"], "Dr Arjun Menon");
  assert.equal(state().rows.filter((r) => r.module === 4).length, before);
  assert.equal(
    project(db, state()).patients.find((r) => r.id === row.id).department,
    "Cardiology",
  );
});

test("Central billing posts a signed consultation once and preserves its encounter and prescription", () => {
  const { go, find, state } = scenario();
  state().central = true;
  for (const step of ["Check in", "Issue token", "Start consultation"])
    go(4, step);
  go(5, "Document assessment");
  go(5, "Sign prescription");
  go(5, "Sign encounter");
  go(5, "Add signed addendum");
  assert.equal(find(14).visit, find(5).id);
  assert.equal(find(12).parent, find(5).id);
  assert.equal(find(14).lines.length, 1);
  assert.equal(find(14).data.Total, state().settings.fees.Consultation);
  assert.equal(state().rows.filter((x) => x.module === 16).length, 0);
});

test("Supplier receipts post only verified quantities and reject duplicate GRNs", () => {
  const { go, state } = scenario();
  const batch = state().settings.batches[0],
    initial = batch.quantity;
  go(13, "Raise requisition", { Medicine: batch.medicine, Quantity: "10" });
  go(13, "Approve purchase");
  go(13, "Issue purchase order");
  const delivery = {
    Batch: batch.batch,
    Expiry: batch.expiry,
    "Received units": "4",
    GRN: "RC-01",
  };
  assert.equal(state().settings.batches[0].quantity, initial);
  assert.equal(go(13, "Receive stock", delivery).data.Pending, 6);
  assert.equal(state().settings.batches[0].quantity, initial + 4);
  assert.throws(() => go(13, "Receive stock", delivery));
  assert.equal(
    go(13, "Receive stock", {
      ...delivery,
      GRN: "RC-02",
      "Received units": "6",
    }).status,
    "Received",
  );
  assert.equal(state().settings.batches[0].quantity, initial + 10);
});

test("Ward service, doctor visit and finalization share one admission with no duplicate occupancy", async () => {
  const { go, state } = scenario();
  const { clinicalEvent, bills } =
    await import("../src/modules/billing/engine.js");
  for (const action of [
    "Emergency arrival",
    "Triage",
    "Assess emergency",
    "Request admission",
  ])
    go(6, action);
  go(7, "Reserve bed");
  const adm = go(7, "Admit");
  clinicalEvent(state(), actor("M"), "Admit");
  for (const [action, role, fields] of [
    ["Record ward service", "M", { "Ward service": "Meals", Quantity: "3" }],
    ["Complete hospital visit", "D", {}],
    ["Approve discharge", "D", {}],
    ["Finalize ward charges", "M", {}],
  ]) {
    go(7, action, fields);
    clinicalEvent(state(), actor(role), action);
  }
  const bill = bills(state()).find((x) => x.visit === adm.id);
  assert.equal(bill.lines.filter((x) => x.source.includes("/bed/")).length, 1);
  assert.equal(bill.lines.find((x) => x.code === "W1").net, 90000);
  assert.equal(bill.lines.find((x) => x.code === "W6").net, 80000);
  assert.ok(state().rows.find((x) => x.id === adm.id).wardFinal);
});

test("External reports stay with the assessed encounter and do not add orders or bills", () => {
  const { go, find, state } = scenario();
  for (const a of ["Check in", "Issue token", "Start consultation"]) go(4, a);
  go(5, "Document assessment");
  const report = {
    kind: "Lab test",
    date: state().day,
    source: "Demo lab",
    test: "CBC",
    findings: "Demo result",
  };
  const before = state().rows.length;
  const add = (r) => go(5, "Add external report", r);
  assert.throws(() => add({ ...report, findings: "" }));
  assert.throws(() => add({ ...report, image: "data:text/html,invalid" }));
  assert.throws(() => go(5, "Add external report", report, "R"));
  add(report);
  assert.throws(() => add(report));
  add({
    ...report,
    kind: "X-ray",
    test: "Chest",
    findings: "",
    image:
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aC00AAAAASUVORK5CYII=",
  });
  assert.equal(state().rows.length, before);
  assert.equal(find(5).status, "Assessed");
  go(5, "Sign encounter");
  assert.equal(find(5).externalReports.length, 2);
  assert.equal(find(5).externalReports[1].findings, report.findings);
  assert.throws(() => add(report));
});
