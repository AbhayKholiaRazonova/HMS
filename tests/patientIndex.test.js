import test from "node:test";
import assert from "node:assert/strict";
import db from "../src/mocks/dashboardData.json" with { type: "json" };
import { initial } from "../src/modules/operations/engine.js";
import { command } from "../src/modules/operations/advanced.js";
import {
  patientIndex,
  enrichDashboard,
  arrival,
} from "../src/modules/operations/patientIndex.js";
const facility = db.facilities[0];
test("Patient dashboard joins and bed changes follow the same patient", () => {
  const s = initial(db, facility);
  const rows = {};
  for (const key of [
    "beds",
    "appointments",
    "encounters",
    "registry",
    "patients",
  ])
    rows[key] = db[key]
      .filter((x) => x.facility === facility && (!x.date || x.date === s.day))
      .map((x) => ({ ...x, patient: undefined }));
  enrichDashboard({ rows }, db, s);
  for (const r of rows.beds.filter((b) => b.status === "Occupied"))
    assert.ok(r.uhid && r.patientName && r.doctor, r.id);
  for (const r of rows.encounters.filter((x) => x.type === "OPD"))
    assert.ok(r.uhid && r.patientName && r.doctor, r.id);
  const id = rows.beds[0].uhid;
  assert.equal(id, rows.registry[0].uhid);
  const stay = {
    module: 7,
    patient: id,
    data: { Bed: s.beds[0].id },
    history: [],
    status: "Admitted",
  };
  s.rows.unshift(stay);
  const read = () => patientIndex(db, s).get(id).summary;
  assert.equal(read().patientType, "IPD");
  stay.data.Bed = s.beds.at(-1).id;
  assert.equal(read().bed, stay.data.Bed);
  stay.status = "Discharged";
  assert.equal(read().admission, "Discharged");
  assert.equal(read().bed, undefined);
});
test("Only authorized clinicians can record condition", () => {
  const s = initial(db, facility),
    id = db.registry[0].patient;
  const u = {
    facility,
    status: "Active",
    roles: ["RECEPTIONIST"],
    assigned: [id],
  };
  const act = () =>
    command(s, u, 3, "Update condition", { Patient: id, Condition: "Stable" });
  assert.throws(act, /Access denied/);
  u.roles = ["DOCTOR"];
  assert.equal(patientIndex(db, act()).get(id).summary.condition, "Stable");
  assert.equal(arrival("Checked in"), "Arrived");
  assert.equal(arrival("Booked"), "Not arrived");
});
