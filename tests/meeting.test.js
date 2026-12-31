import { doctorAvailability } from "../src/modules/dashboard/services/doctorAvailability.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import db from "../src/mocks/dashboardData.json" with { type: "json" };
import { users, facilities } from "../src/mocks/data.js";
import {
  initial,
  transition,
  visible,
  choices,
} from "../src/modules/operations/engine.js";
import { availability, command } from "../src/modules/operations/advanced.js";
import { doctorsFor, times } from "../src/modules/operations/providers.js";
import { resolve } from "../src/utils/authorization.js";
import { definitions } from "../src/config/roles.js";
import { calculate } from "../src/modules/dashboard/services/calculations.js";
const facility = facilities[0];
const actor = (i) => ({ ...resolve(users[i], definitions), facility });
test("Admin patient groups de-duplicate UHIDs and redact identifiers", () => {
  const model = calculate(db, actor(0), {
    filters: { facility, range: "Today" },
  });
  for (const [rows, src, include] of [
    [model.arrivals, db.appointments, (x) => x.status === "Confirmed"],
    [
      model.urgent,
      db.emergencyCases,
      (x) =>
        ["Critical", "High"].includes(x.acuity) &&
        !["Discharged", "Transferred", "Admitted"].includes(x.status),
    ],
  ]) {
    const expected = new Set(
      src
        .filter(
          (x) =>
            x.facility === facility && x.date === model.today && include(x),
        )
        .map((x) => x.patient),
    );
    assert.equal(rows.length, expected.size);
    assert(rows.every((x) => !x.patient));
  }
});
test("PA scope enforced in read, creation, holds and reassignment", () => {
  const s = initial(db, facility),
    pa = actor(26),
    other = actor(27);
  const provider = doctorsFor(s, pa)[0];
  assert.equal(doctorsFor(s, pa).length, 1);
  assert(visible(s, pa, 4).every((x) => x.data.Provider === provider.name));
  assert.throws(() => visible(s, pa, 5));
  const data = {
    Provider: provider.name,
    Date: s.day,
    Time: "11:15",
    Patient: "UH-2041",
    Complaint: "Training",
    Duration: "Today",
  };
  assert.throws(() => command(s, other, 4, "Hold slot", data));
  assert.throws(() => transition(s, other, 4, null, "Book appointment", data));
  assert.throws(() =>
    transition(s, actor(1), 4, null, "Book appointment", data),
  );
  assert.equal(availability(s, provider.name, s.day, "08:00"), "Booked");
  const next = transition(s, pa, 4, null, "Book appointment", data);
  assert.equal(next.rows[0].data.Channel, "Doctor PA");
  assert(
    !visible(next, { ...pa, provider: other.provider }, 4).some(
      (x) => x.id === next.rows[0].id,
    ),
  );
  assert.throws(() =>
    transition(next, actor(1), 4, next.rows[0].id, "Cancel booking", {
      Reason: "Test",
    }),
  );
  assert.throws(() =>
    transition(next, actor(3), 4, null, "Book appointment", data),
  );
});
test("Capacity, leave, admin-only profile updates and invoice eligibility", () => {
  const s = initial(db, facility);
  const profile = {
    ...s.settings.providers[0],
    start: "09:00",
    end: "11:00",
    mode: "Capacity",
    capacity: 4,
    leaves: [{ from: s.day, to: s.day }],
  };
  assert.deepEqual(times(profile), ["09:00", "09:30", "10:00", "10:30"]);
  assert.throws(() => command(s, actor(26), 21, "Save doctor", profile));
  const updated = command(s, actor(0), 21, "Save doctor", profile);
  assert.equal(availability(updated, profile.name, s.day, "10:30"), "Leave");
  updated.rows.push({
    module: 14,
    status: "Unbilled",
    id: "pending",
    patient: "UH-2041",
    data: { Balance: 500 },
  });
  assert(
    !choices(updated, actor(12), { patient: "UH-2041" }).Invoice.includes(
      "pending",
    ),
  );
});

test("Weekly capacity, fixed breaks, leave and collision checks", () => {
  const s = initial(db, facility),
    u = actor(0);
  const am = { start: "12:00", end: "15:00", mode: "Capacity", capacity: 20 };
  const pm = {
    start: "16:00",
    end: "18:00",
    mode: "Duration",
    capacity: 10,
    duration: 30,
    from: "16:45",
    to: "17:00",
  };
  const p = {
    ...s.settings.providers[0],
    leaves: [],
    weekly: { 1: [am, pm], 3: [{ ...am, capacity: 15 }] },
  };
  const result = command(s, u, 21, "Save doctor", p);
  assert.equal(times(p, "2026-12-21")[1], "12:09");
  assert.deepEqual(times(p, "2026-12-21").slice(20), [
    "16:00",
    "17:00",
    "17:30",
  ]);
  assert.equal(times(p, "2026-12-23")[1], "12:12");
  assert.equal(times(p, "2026-12-22").length, 0);
  assert.equal(availability(result, p.name, "2026-12-21", "16:30"), "Closed");
  assert.throws(
    () => command(s, u, 21, "Save doctor", { ...p, weekly: { 1: [am, am] } }),
    /overlap/,
  );
  assert.throws(
    () =>
      command(s, u, 21, "Save doctor", {
        ...p,
        weekly: { 1: [{ ...pm, to: "16:00" }] },
      }),
    /Break/,
  );
  assert.deepEqual(times({ ...p, paused: true }, "2026-12-21"), []);
  assert.deepEqual(times({ ...p, effective: "2027-01-01" }, "2026-12-21"), []);
});
test("Expired or paused assistant assignments deny scheduling and operational reads", () => {
  const s = initial(db, facility);
  for (const settings of [
    { assignmentStart: "2027-01-01" },
    { assignmentEnd: "2025-12-18" },
    { assignmentStatus: "Paused" },
  ]) {
    const u = { ...actor(26), ...settings };
    assert.equal(doctorsFor(s, u).length, 0);
    assert.equal(visible(s, u, 4).length, 0);
    assert.equal(visible(s, u, 3).length, 0);
    assert.throws(() =>
      command(s, u, 4, "Hold slot", {
        Date: s.day,
        Provider: s.providers[0],
        Time: "11:15",
      }),
    );
  }
});

test("Patient cards use active triage and appointments without disclosing UHIDs", () => {
  const { rows } = calculate(db, actor(0), {
    filters: { facility, range: "Today" },
  });
  const [first, second, third, , , cancelled] = rows.patients;
  assert.equal(first.urgency, "Critical");
  assert.equal(first.appointmentDoctor, "Dr Arjun Menon");
  assert.equal(second.urgency, "High");
  assert.equal(third.urgency, undefined);
  assert.notEqual(cancelled.appointmentDate, cancelled.date);
  assert.ok(rows.patients.every((r) => !r.patient));
});

test("Front Desk and assigned PAs can book, unrelated roles cannot", () => {
  const s = initial(db, facility);
  const data = {
    Provider: s.providers[0],
    Date: s.day,
    Time: "11:15",
    Patient: "UH-2041",
    Complaint: "Review",
    Duration: "Day",
  };
  const held = command(s, actor(3), 4, "Hold slot", data);
  const booked = transition(held, actor(3), 4, null, "Book appointment", data);
  assert.equal(
    booked.rows.find((x) => x.id === booked.events[0].id).data.Channel,
    "Front Desk",
  );
  for (const i of [0, 1, 4]) {
    assert.throws(() => command(s, actor(i), 4, "Hold slot", data));
    assert.throws(() =>
      transition(s, actor(i), 4, null, "Book appointment", data),
    );
    assert.throws(() =>
      transition(s, actor(i), 3, data.Patient, "Book appointment", data),
    );
  }
});

test("Admin appointments identify the patient within the facility, preview stays anonymous", () => {
  const filters = { facility, range: "Today" };
  const first = calculate(db, actor(0), { filters }).rows.appointments[0];
  assert.equal(first.patientName, "Mira Anand");
  assert.equal(first.uhid, "UH-2041");
  assert.equal(first.doctor, "Dr Arjun Menon");
  const preview = calculate(db, actor(0), {
    filters,
    preview: true,
    role: "DOCTOR",
  });
  assert(preview.rows.appointments.every((a) => !a.uhid && !a.patientName));
});

test("Doctor availability groups visiting days, separates different shifts and respects leave", () => {
  const state = initial(db, facility);
  const p = state.settings.providers.find((x) => x.facility === facility);
  const doctor = { doctor: p.name, facility };
  const session = {
    mode: "Duration",
    duration: 30,
    capacity: 10,
    start: "11:00",
    end: "16:00",
  };
  p.weekly = {
    1: [session],
    3: [session],
    5: [{ ...session, start: "17:00", end: "21:00" }],
  };
  p.leaves = [];
  const day = doctorAvailability(state, doctor, "2026-12-21");
  assert.match(day.weeklySchedule, /Mon, Wed · 11:00 AM – 4:00 PM/);
  assert.match(day.weeklySchedule, /Fri · 5:00 PM – 9:00 PM/);
  assert.equal(
    doctorAvailability(state, doctor, "2026-12-22").availability,
    "Day off",
  );
  p.leaves = [{ from: "2026-12-21", to: "2026-12-21" }];
  assert.equal(doctorAvailability(state, doctor, "2026-12-21").openSlots, 0);
});
