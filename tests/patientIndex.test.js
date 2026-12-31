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

test("Only OPD patient summaries expose active slots", () => {
  const state = initial(db, facility);
  const patients = [...patientIndex(db, state).values()];
  assert.ok(patients.some((p) => p.summary.patientType === "OPD" && p.visit));
  for (const p of patients.filter((p) => p.summary.patientType === "IPD"))
    assert.equal(p.visit, undefined);
  const { summary: past } = patients.find(
    (p) => p.summary.admission === "Discharged",
  );
  assert.equal(past.condition, undefined);
  assert.equal(past.previousCondition, "Critical");
  assert.ok(past.age && past.contact && past.doctor && past.dischargedOn);
});

test("Only overdue bookings can be marked no-show", async () => {
  const { canMarkNoShow } = await import("../src/modules/operations/engine.js");
  const day = db.metadata.referenceDate;
  const row = { status: "Booked", data: { Date: day, Time: "12:00" } };
  const at = (time) => canMarkNoShow(row, day, { format: () => time });
  assert.equal(at("11:59:59"), false);
  assert.equal(at("12:00:00"), false);
  assert.equal(at("12:00:01"), true);
  for (const status of ["Completed", "Cancelled", "No-show", "Checked in"]) {
    row.status = status;
    assert.equal(at("12:01:00"), false);
  }
});

test("Patient locations follow the facility and current bed across sites", () => {
  for (const site of db.facilities) {
    const state = initial(db, site);
    const index = patientIndex(db, state);
    for (const bed of state.beds) assert.ok(bed.room && bed.ward);
    for (const { summary: p, seed } of index.values()) {
      assert.ok(p.location.startsWith(site), p.uhid);
      if (p.patientType === "OPD") assert.equal(p.location, site);
      if (p.admission === "Discharged") {
        assert.ok(p.location.includes(seed.ward));
        assert.ok(!p.location.includes("BEDS-"));
      }
      if (p.bed) {
        for (const part of [p.ward, p.room, p.bed])
          assert.ok(p.location.includes(part), p.uhid);
      }
    }
  }
});

test("Demo records link to patients and doctors at the same facility", () => {
  const sites = new Map(db.registry.map((r) => [r.patient, r.facility]));
  for (const rows of Object.values(db)) {
    if (!Array.isArray(rows)) continue;
    for (const r of rows) {
      if (r.patient && r.facility)
        assert.equal(sites.get(r.patient), r.facility, r.id);
    }
  }
  for (const r of db.appointments)
    assert.ok(
      db.doctors.some(
        (d) =>
          d.facility === r.facility &&
          d.department === r.department &&
          d.doctor === r.doctor,
      ),
      r.id,
    );
});

test("Discharged cards keep treatment details without an appointment slot", () => {
  const state = initial(db, facility);
  const stay = db.admissions.find(
    (r) =>
      r.facility === facility &&
      r.date === state.day &&
      r.status === "Discharged",
  );
  const row = { ...db.registry.find((r) => r.patient === stay.patient) };
  const doctor = db.doctors.find((d) => d.id === row.providerId);
  enrichDashboard({ rows: { registry: [row] } }, db, state);
  assert.equal(row.patientName, row.name);
  assert.equal(row.contact, row.mobile);
  assert.ok(row.age);
  assert.equal(row.doctor, doctor.doctor);
  assert.equal(row.reason, stay.reason);
  assert.equal(row.status, "Discharged");
  assert.equal(row.dischargedOn, stay.date + " " + stay.time);
  assert.equal(row.appointmentDate, undefined);
  assert.equal(row.appointmentTime, undefined);
});

test("Mixed patient lists keep every record and show care-specific fields", () => {
  const state = initial(db, facility);
  const rows = {};
  for (const key of ["patients", "registry"]) {
    rows[key] = db[key]
      .filter(
        (r) => r.facility === facility && (!r.date || r.date === state.day),
      )
      .map((r) => ({ ...r }));
  }
  const counts = Object.values(rows).map((list) => list.length);
  enrichDashboard({ rows }, db, state);
  assert.deepEqual(
    Object.values(rows).map((list) => list.length),
    counts,
  );
  for (const list of Object.values(rows)) {
    const groups = Object.groupBy(list, (r) => r.careGroup);
    const booked = groups.OPD.find((r) => r.appointmentTime);
    assert.ok(
      booked.appointmentDate &&
        booked.appointmentDoctor &&
        booked.location &&
        booked.appointmentStatus,
    );
    for (const r of [...groups.IPD, ...groups.ICU]) {
      assert.ok(
        r.ward && r.room && r.bed && r.admittedOn && r.reason && r.doctor,
      );
      assert.equal(r.appointmentTime, undefined);
    }
    assert.ok(groups.ICU.every((r) => r.ward === "ICU" && r.condition));
    assert.ok(
      groups.Discharged.every(
        (r) =>
          r.previousTreatmentSummary && r.dischargedOn && !r.appointmentDate,
      ),
    );
  }
});
