import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { initial, transition } from "../src/modules/operations/engine.js";
import {
  availability,
  command,
  configure,
  targets,
} from "../src/modules/operations/advanced.js";
import { statements } from "../src/modules/operations/statements.js";
import { users, facilities } from "../src/mocks/data.js";
const db = JSON.parse(readFileSync("src/mocks/dashboardData.json"));
const site = facilities[0];
const user = (i) => ({ ...users[i], facility: site });
const start = () => initial(db, site);
test("schedule holds, blocked slots, promotion and old data migration", () => {
  let s = start();
  const data = { Provider: s.providers[0], Date: s.day, Time: "11:15" };
  assert.equal(availability(s, data.Provider, s.day, "13:00"), "Blocked");
  s = command(s, user(26), 4, "Hold slot", data);
  assert.equal(
    availability(s, data.Provider, s.day, data.Time, null, user(4).id),
    "Held",
  );
  assert.throws(() =>
    transition(
      s,
      { ...user(26), id: "second-pa" },
      4,
      null,
      "Book appointment",
      {
        ...data,
        Patient: "UH-2041",
        Complaint: "Routine",
        Duration: "Day",
      },
    ),
  );
  s = transition(s, user(26), 4, null, "Book appointment", {
    ...data,
    Patient: "UH-2041",
    Complaint: "Routine",
    Duration: "Day",
  });
  const id = s.rows[0].id;
  s = transition(s, user(4), 4, null, "Add to waitlist", {
    ...data,
    Patient: "UH-2042",
    Complaint: "Review",
  });
  s = transition(s, user(3), 4, id, "Cancel booking", {
    Reason: "Unavailable",
  });
  assert.equal(s.rows[0].status, "Booked");
  assert.equal(s.rows[0].data.Time, "11:15");
  delete s.settings.calendar;
  delete s.holds;
  assert.equal(configure(s, db).settings.calendar.minutes, 15);
  assert.equal(s.rows[0].patient, "UH-2042");
});
test("automation previews, retries, cancellation and grants", () => {
  let s = start();
  assert.equal(targets(s, 2).length, 0);
  s.settings.batches[0].quantity = 5;
  assert.equal(targets(s, 2).length, 1);
  for (const rule of s.rules) assert(Array.isArray(targets(s, rule.id)));
  const run = (label, input) =>
    command(s, user(0), 20, label, { rule: 2, ...input });
  assert.throws(() => command(s, user(1), 20, "Run automation", { rule: 2 }));
  s = run("Dry run");
  assert.equal(s.messages.length, 0);
  s = run("Run automation", { fail: true });
  assert.equal(s.runs[0].status, "Failed");
  s = run("Retry run", { id: s.runs[0].id });
  assert.equal(s.messages.length, 1);
  s = run("Cancel run", { id: s.runs[0].id });
  assert.equal(s.messages.length, 0);
  s = run("Toggle automation");
  assert.throws(() => run("Run automation"));
});
test("document upload, scope, versioning and archive", () => {
  let s = start();
  const upload = {
    record: "UH-2041",
    name: "consent.txt",
    content: "data:text/plain;base64,SGk=",
    type: "Consent",
  };
  assert.throws(() => command(s, user(1), 3, "Upload document", upload));
  assert.throws(() =>
    command(s, user(3), 3, "Upload document", {
      ...upload,
      content: "data:text/html;base64,SGk=",
    }),
  );
  for (let i = 0; i < 2; i++)
    s = command(s, user(3), 3, "Upload document", upload);
  assert.equal(s.documents[0].version, 2);
  s = command(s, user(3), 3, "Archive document", {
    ...upload,
    id: s.documents[0].id,
  });
  assert(s.documents[0].archived);
});
test("finance reports and independent journal approval", () => {
  let s = start();
  const input = {
    "Debit account": "Cash",
    "Credit account": "Services",
    "Debit rupees": "500",
    "Credit rupees": "501",
    "Cost centre": "Administration",
    Description: "Training",
  };
  assert.throws(() =>
    transition(s, user(11), 16, null, "Create journal", input),
  );
  s = transition(s, user(11), 16, null, "Create journal", {
    ...input,
    "Credit rupees": "500",
  });
  const id = s.rows[0].id;
  assert.throws(() =>
    transition(s, user(11), 16, id, "Approve journal", { Review: "Checked" }),
  );
  s = transition(s, user(0), 16, id, "Approve journal", { Review: "Checked" });
  const read = () => statements(s, s.day, s.day, "");
  assert.equal(read()["Profit and loss"][2][1], 515000);
  assert.equal(read()["Balance sheet"][3][1], 0);
  s = transition(s, user(11), 16, id, "Reconcile", { "Bank reference": "OK" });
  s = transition(s, user(11), 16, id, "Request reversal", {
    Reason: "Duplicate",
  });
  s = transition(s, user(0), 16, id, "Approve reversal", {
    Review: "Approved",
  });
  assert.equal(read()["Profit and loss"][2][1], 465000);
});
test("clinical checks reject malformed observations and incomplete sign-off", () => {
  let s = start();
  const r = s.rows.find((x) => x.module === 6);
  assert.throws(
    () =>
      transition(s, user(2), 6, r.id, "Triage", {
        Acuity: "High",
        Vitals: "120/80/70/115",
        Allergies: "Unknown",
      }),
    /systolic/,
  );
  const x = s.rows.find((x) => x.module === 11);
  s = transition(s, user(9), 11, x.id, "Schedule scan", {
    Date: s.day,
    Time: "14:00",
    Room: "R1",
  });
  assert.throws(
    () =>
      transition(s, user(9), 11, x.id, "Safety screening", {
        Checklist: "Recorded",
        "Safety checks": "Incomplete",
      }),
    /safety checks/,
  );
});

test("Inventory transfers and weekly sessions preserve balances and avoid overlaps", () => {
  let s = start();
  const move = {
    "Item batch": "SUP-101",
    "From store": "Main store",
    "To store": "Ward A",
    Quantity: "15",
    Reason: "Ward restock",
  };
  s = transition(s, user(6), 13, null, "Transfer stock", move);
  assert.equal(s.settings.stock[0].locations["Ward A"], 30);
  assert.throws(() =>
    transition(s, user(6), 13, null, "Transfer stock", {
      ...move,
      Quantity: "90",
    }),
  );
  const session = {
    Provider: s.providers[0],
    Time: "11:15",
    Date: s.day,
    Weeks: "4",
    "Department name": "Cardiology",
  };
  s = transition(s, user(0), 21, null, "Repeat weekly schedule", session);
  assert.equal(s.rows.filter((r) => r.module === 21).length, 4);
  assert.throws(() =>
    transition(s, user(0), 21, null, "Repeat weekly schedule", session),
  );
});

test("Declining appointment reminders excludes the patient from reminder runs", () => {
  const s = start();
  const patient = s.rows.find((r) => r.module === 3);
  const visit = {
    module: 4,
    id: "test-reminder",
    patient: patient.id,
    status: "Booked",
    data: { Date: s.day },
  };
  s.rows = [patient, visit];
  patient.data["Appointment reminders"] = "No";
  assert.deepEqual(targets(s, 1), []);
  patient.data["Appointment reminders"] = "Yes";
  assert.deepEqual(targets(s, 1), [visit.id]);
});

test("A vacant bed stays blocked until cleaning is confirmed", () => {
  const s = start(),
    bed = s.beds.find((b) => b.status === "Occupied"),
    input = { Bed: bed.id };
  assert.throws(() => command(s, user(2), 7, "Confirm vacancy", input));
  const linked = structuredClone(s);
  linked.rows.push({ module: 7, status: "Admitted", data: input });
  assert.throws(() => command(linked, user(0), 7, "Confirm vacancy", input));
  const pending = command(s, user(0), 7, "Confirm vacancy", input);
  assert.equal(pending.beds.find((b) => b.id === bed.id).status, "Cleaning");
  assert.throws(() => command(pending, user(0), 7, "Confirm vacancy", input));
  const task = pending.events[0].id;
  const clean = transition(pending, user(0), 7, task, "Complete cleaning", {
    Checklist: "Confirmed",
  });
  assert.equal(clean.beds.find((b) => b.id === bed.id).status, "Available");
  assert.equal(clean.beds.find((b) => b.id === bed.id).housekeeping, "Ready");
  assert.throws(() =>
    transition(clean, user(0), 7, task, "Complete cleaning", {
      Checklist: "Confirmed",
    }),
  );
});
