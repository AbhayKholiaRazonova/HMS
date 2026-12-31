import test from "node:test";
import assert from "node:assert/strict";
import db from "../src/mocks/dashboardData.json" with { type: "json" };
import { initial } from "../src/modules/operations/engine.js";
import { dischargeReports } from "../src/modules/operations/dischargeReports.js";

const facility = db.facilities[0];
const id = "UH-2056";
const actor = {
  facility,
  roles: ["HOSPITAL_ADMIN"],
  status: "Active",
  assigned: [],
};

test("Patient report history isolates facilities and separates pending imaging from released lab reports", () => {
  const state = initial(db, facility);
  const reports = dischargeReports(db, state, actor, id);
  assert.deepEqual(
    reports.map((r) => [r.name, r.status]),
    [
      ["TSH", "Released"],
      ["Ultrasound", "Pending report"],
    ],
  );
  assert.ok(reports.every((r) => Object.keys(r.details).length === 0));
  assert.deepEqual(
    dischargeReports(db, state, { ...actor, facility: db.facilities[1] }, id),
    [],
  );
  assert.deepEqual(
    dischargeReports(db, state, { ...actor, roles: ["RECEPTIONIST"] }, id),
    [],
  );
});

test("Released report results are available to the assigned doctor only", () => {
  const state = initial(db, facility);
  state.rows.push({
    module: 10,
    id: "test-report",
    patient: id,
    status: "Released",
    history: [],
    data: { Test: "CBC", Result: "Sample result" },
  });
  const doctor = {
    ...actor,
    name: "Test doctor",
    roles: ["DOCTOR"],
    assigned: [id],
  };
  const report = (user) =>
    dischargeReports(db, state, user, id).find((r) => r.id === "test-report");
  assert.equal(report(doctor).details.Result, "Sample result");
  assert.equal(report(actor).details.Result, undefined);
  assert.equal(report({ ...doctor, assigned: [] }), undefined);
  const pending = dischargeReports(db, state, doctor, id).find(
    (r) => r.status === "Pending report",
  );
  assert.deepEqual(pending.details, {});
});
