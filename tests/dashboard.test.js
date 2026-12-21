import { test } from "node:test";
import assert from "node:assert/strict";
import db from "../src/mocks/dashboardData.json" with { type: "json" };
import {
  calculate,
  chartPeriod,
  sparklineData,
  select,
} from "../src/modules/dashboard/services/calculations.js";
import { definitions } from "../src/config/roles.js";
import { users, facilities } from "../src/mocks/data.js";
import { resolve } from "../src/utils/authorization.js";
const actor = (i) => resolve(users[i], definitions);
const filters = { facility: facilities[0] };
test("reference totals, financial and bed consistency", () => {
  const { metrics, rows } = calculate(db, actor(0), { filters });
  assert.deepEqual(
    metrics.slice(0, 5).map((m) => m.value),
    [248, 186, 12, 7, 185000],
  );
  assert.equal(rows.beds.length, 21);
  assert.equal(select(rows, "beds:Available").value, 9);
  assert.equal(rows.surgeries.length, 5);
  assert.equal(select(rows, "medicines:Low_stock").value, 8);
  assert.equal(select(rows, "insuranceClaims:!Rejected,Settled").value, 14);
  assert.equal(select(rows, "labOrders:!Released,Rejected").value, 18);
  assert.equal(
    select(rows, "invoices::billed").value,
    185000 + metrics.at(-1).value,
  );
});
test("preview across human roles leaves identity unchanged and blocks export", () => {
  const admin = actor(0),
    copy = structuredClone(admin);
  for (const { id: role } of definitions.slice(0, -1)) {
    const m = calculate(db, admin, { role, preview: true, filters });
    assert(!m.canExport);
    assert(m.metrics.length >= 4);
    assert(
      Object.values(m.rows).every((list) => list.every((x) => !x.patient)),
    );
  }
  assert.deepEqual(admin, copy);
  assert.throws(() =>
    calculate(db, admin, { role: "AI_SERVICE", preview: true }),
  );
  assert.throws(() =>
    calculate(db, actor(1), { role: "ACCOUNTANT", preview: true }),
  );
  assert.throws(() => calculate(db, actor(1), { role: "ACCOUNTANT" }));
});
test("date, facility, speciality and department filtering", () => {
  const get = (f) =>
    calculate(db, actor(0), { filters: { ...filters, ...f } }).rows;
  assert.equal(get({ range: "Last 7 Days" }).beds.length, 21);
  assert(get({ range: "Yesterday" }).patients.length < 248);
  assert(
    get({ speciality: "Cardiac care" }).patients.every(
      (r) => r.department === "Cardiology",
    ),
  );
  assert.equal(get({ facility: facilities[1] }).patients.length, 32);
  assert.throws(() => get({ facility: facilities[2] }));
  assert.throws(() => get({ department: "Outside" }));
  assert.equal(
    get({ range: "Custom Date Range", start: "2024-01-01", end: "2024-01-03" })
      .patients.length,
    0,
  );
});
test("portal ownership, consent and clinical assignments", () => {
  for (const i of [19, 20]) {
    const { rows } = calculate(db, actor(i), { patient: "UH-2041" });
    assert(!rows.finance);
    assert(
      Object.values(rows).every((list) =>
        list.every((r) => r.patient === "UH-2041"),
      ),
    );
    assert.throws(() => calculate(db, actor(i), { patient: "UH-2045" }));
  }
  assert.throws(() => calculate(db, actor(19), { patient: "UH-2042" }));
  assert.equal(
    calculate(db, actor(20), { patient: "UH-2042" }).profile.relationship,
    "Daughter",
  );
  assert(
    calculate(db, actor(1)).rows.encounters.every(
      (r) =>
        db.assignments.HM1202.includes(r.patient) &&
        r.department === "Cardiology",
    ),
  );
  assert(!calculate(db, actor(18)).rows.patients);
});

test("Missing appointment times stay in totals without inventing an hourly slot", () => {
  const date = "2026-12-18";
  const records = [
    { date },
    { date, time: "09:00" },
    { date, time: null },
    { date, time: "10:15" },
    { date, time: 0 },
    { date, time: "9:45" },
  ];
  assert.deepEqual(sparklineData(records), [{ value: 2 }, { value: 1 }]);
  assert.equal(select({ appointments: records }, "appointments").value, 6);
  assert.deepEqual(sparklineData(records.filter((r) => !r.time)), []);
  assert.equal(chartPeriod({}, "month"), null);
  assert.equal(chartPeriod({ date, time: "27:30" }, "hour"), null);
});
test("Multi-day trends include untimed visits even if first and last dates match", () => {
  const a = { date: "2026-12-18", amount: 10 },
    b = { date: "2026-12-19", amount: 4 };
  assert.deepEqual(sparklineData([a, b, {}, a], "amount"), [
    { value: 20 },
    { value: 4 },
  ]);
});
