import test from "node:test";
import assert from "node:assert/strict";
import {
  inpatientCare,
  showProgress,
} from "../src/modules/operations/inpatientCare.js";
import rounds from "../src/modules/operations/inpatientRounds.json" with { type: "json" };
const example = rounds[0],
  patient = example.patient,
  facility = example.facility;
const s = { facility, rows: [] },
  p = { uhid: patient, admission: "Admitted", doctor: "Assigned" };
const seed = { id: example.admission, date: example.date, time: "08:00" };
test("Admission progress checks facility, role, active stay and assignment", () => {
  const u = {
    name: "Assigned",
    roles: ["DOCTOR"],
    status: "Active",
    facility,
    facilities: [facility],
  };
  assert.equal(showProgress(u, s, p), true);
  assert.equal(showProgress({ ...u, name: "Other" }, s, p), false);
  assert.equal(showProgress({ ...u, roles: ["RECEPTIONIST"] }, s, p), false);
  assert.equal(
    showProgress({ ...u, roles: ["NURSE"], assigned: [patient] }, s, p),
    true,
  );
  assert.equal(showProgress({ ...u, roles: ["HOSPITAL_ADMIN"] }, s, p), true);
  assert.equal(showProgress(u, s, { ...p, admission: "Discharged" }), false);
  assert.equal(showProgress(u, { ...s, facility: "Other" }, p), false);
});
test("No demo readings or unrelated lab orders carry over to a new admission", () => {
  assert.equal(inpatientCare(s, p, null, seed).readings.length, 4);
  const stay = { id: "new", patient, module: 7 };
  assert.equal(inpatientCare(s, p, stay, seed).readings.length, 0);
  const event = (hour, Vitals) => ({
    time: "2026-12-22T" + hour + ":00",
    values: { Vitals },
  });
  const rows = [
    stay,
    {
      module: 8,
      parent: "new",
      patient,
      history: [event(12, "119/80/78/98"), event(11, "120/80/82/97")],
    },
    {
      module: 12,
      patient,
      visit: "new",
      status: "Dispensed",
      data: { Medicine: "Demo" },
    },
  ];
  const lab = {
    facility,
    patient: { id: patient },
    encounter: "new",
    tests: [{ name: "CBC", status: "Pending" }],
  };
  const care = inpatientCare({ ...s, rows }, p, stay, seed, [
    lab,
    { ...lab, encounter: "other" },
    { ...lab, facility: "Other" },
  ]);
  assert.deepEqual(
    care.readings.map((x) => x.pulse),
    [82, 78],
  );
  assert.equal(care.tests.length, 1);
  assert.equal(care.meds[0][2], "No administration recorded");
});
