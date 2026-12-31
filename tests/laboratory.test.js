import { test } from "node:test";
import assert from "node:assert/strict";
import { users, facilities } from "../src/mocks/data.js";
import { definitions } from "../src/config/roles.js";
import { resolve } from "../src/utils/authorization.js";
import {
  active,
  bill,
  canRead,
  metrics,
  overall,
  exceptions,
} from "../src/modules/laboratory/model.js";
import { transition, reference } from "../src/modules/laboratory/workflow.js";
import { read, commit } from "../src/modules/laboratory/store.js";
import { teams } from "../src/modules/laboratory/access.js";
import { balance } from "../src/modules/supplies.js";
const facility = facilities[0];
const actors = Object.fromEntries(
  Object.entries(teams).map(([k, [role]]) => [
    k,
    {
      ...resolve(
        users.find((u) => u.roles.includes(role)),
        definitions,
      ),
      facility,
    },
  ]),
);
const ctx = {
  facility,
  patients: [{ id: "UH-2041", name: "Demo", age: 28 }],
  encounters: [{ id: "E", patient: "UH-2041" }],
  staff: Object.values(actors),
};
const input = {
  patient: "UH-2041",
  priority: "Routine",
  source: "Direct",
  codes: ["GLU", "UA"],
  encounter: "E",
};
function setup(role = "Desk", form = input) {
  let s = read(facility, { getItem: () => null });
  const r = () => s.requests[0];
  function act(team, action, data = {}, code) {
    const t =
      r() &&
      active(r()).find(
        (t) =>
          (team === "Admin" || t.team === team) &&
          (!code || t.codes.includes(code)),
      );
    s = transition(
      s,
      actors[team],
      { action, id: r()?.id, task: t?.id, data, code },
      ctx,
    );
    return s;
  }
  function start(team, code) {
    act(team, "Accept request", {}, code);
    act(team, "Start processing", {}, code);
  }
  function pay() {
    start("Billing");
    act("Billing", "Generate invoice");
    act("Billing", "Record payment", {
      amount: bill(r()).total,
      method: "Cash",
    });
    act("Billing", "Complete billing and forward");
  }
  function deliver(code) {
    start("Collection", code);
    act("Collection", "Generate checklist", {}, code);
    act("Collection", "Collect", {}, code);
    act("Collection", "Forward collected", {}, code);
  }
  function submit(team, code) {
    start(team, code);
    act(
      team,
      team === "Testing" ? "Confirm receipt" : "Confirm screening",
      {},
      code,
    );
    act(team, "Start test", {}, code);
    act(team, "Save result draft", { values: ["0"] }, code);
    act(
      team,
      "Submit for verification",
      { values: ["0"], critical: true },
      code,
    );
  }
  function release(team, code) {
    start(team, code);
    assert.throws(() => act(team, "Release", {}, code));
    act(team, "Approve", { remarks: "Demo only" }, code);
    act(team, "Authorize", {}, code);
    act(team, "Release", {}, code);
  }
  act(role, "Submit to billing", form);
  return { r, act, start, pay, deliver, submit, release, state: () => s };
}
test("Collection and ward usage share store balances with receipts and replay protection", () => {
  const {pay,deliver,state,act} = setup();
  pay();
  deliver("GLU");
  assert.equal(balance(state(),"Blood test tube"),99);
  assert.throws(()=>act("Collection","Collect",{},"GLU"));
  assert.equal(state().supplyMoves.length,1);
  const move=(s,role,area,quantity,reference)=>transition(s,{...actors.Collection,roles:[role]},
    {action:"Record supply movement",data:{area,quantity,reference,item:"Blood test tube"}},ctx);
  const used=move(state(),"NURSE","Ward",2,"WARD-1");
  assert.equal(balance(used,"Blood test tube"),97);
  assert.throws(()=>move(used,"NURSE","Ward",2,"WARD-1"));
  assert.throws(()=>move(used,"NURSE","Ward",98,"WARD-2"));
  assert.throws(()=>move(used,"CASHIER","Stores",3,"R1"));
  assert.equal(balance(move(used,"STOREKEEPER","Stores",3,"R1"),"Blood test tube"),100);
});
test("Verify & pay forwards lab work only after full payment", () => {
  const { act, r } = setup();
  act("Billing", "Verify & pay", { amount: 1, method: "Cash" });
  assert.ok(active(r()).some(t => t.team === "Billing"));
  act("Billing", "Verify & pay", { amount: bill(r()).balance, method: "Cash" });
  assert.equal(bill(r()).balance, 0);
  assert.ok(!active(r()).some(t => t.team === "Billing"));
});
test("Billing requires a claim, correction reopens intake, waiver requires separate approval", () => {
  const { act, r, start } = setup();
  assert.throws(() => act("Billing", "Generate invoice"));
  start("Billing");
  assert.throws(() => act("Billing", "Return for correction"));
  act("Billing", "Return for correction", { reason: "Check order" });
  assert.throws(() => act("Desk", "Submit to billing", input));
  start("Desk");
  act("Desk", "Submit to billing", input);
  start("Billing");
  assert.throws(() =>
    act("Billing", "Generate invoice", { discount: 80, reason: "test" }),
  );
  act("Billing", "Generate invoice");
  act("Billing", "Record payment", {
    amount: 50,
    method: "Card",
    ref: "reference",
  });
  assert.throws(() =>
    act("Billing", "Record payment", {
      amount: 50,
      method: "Card",
      ref: "reference",
    }),
  );
  assert.throws(() => act("Billing", "Complete billing and forward"));
  act("Billing", "Request exception", {
    exception: "Partial",
    reason: "Training",
  });
  act("Admin", "Approve exception", { reason: "Training" });
  act("Billing", "Complete billing and forward");
  assert.equal(bill(r()).status, "Partially paid");
  assert.equal(active(r())[0].accepted, undefined);
});
test("Partial collection, recollection, result correction, retest, imaging, approval and independent reviews", () => {
  const { act, r, start, pay, deliver, submit, release, state } = setup(
    "Doctor",
    { ...input, codes: ["GLU", "UA", "MRI"] },
  );
  pay();
  assert.deepEqual(
    active(r()).map((t) => t.team),
    ["Collection", "Imaging"],
  );
  deliver("GLU");
  assert.equal(r().tests[1].status, "Pending collection");
  start("Testing", "GLU");
  assert.throws(() => act("Testing", "Request recollection", {}, "GLU"));
  act("Testing", "Request recollection", { reason: "Replace" }, "GLU");
  deliver("GLU");
  assert.equal(r().tests[0].samples.length, 2);
  for (const action of ["Return for correction", "Request retest"]) {
    submit("Testing", "GLU");
    start("Verification", "GLU");
    assert.throws(() => act("Admin", "Approve", { remarks: "No" }, "GLU"));
    act("Verification", action, { reason: "Repeat" }, "GLU");
  }
  submit("Testing", "GLU");
  release("Verification", "GLU");
  assert.equal(r().tests[0].versions.length, 3);
  assert.equal(overall(r()), "Partially completed");
  assert.throws(() => act("Admin", "Cancel test", { reason: "No" }, "GLU"));
  act("Collection", "Collect", {}, "UA");
  act("Collection", "Forward collected", {}, "UA");
  submit("Testing", "UA");
  release("Verification", "UA");
  submit("Imaging", "MRI");
  release("Reading", "MRI");
  assert.equal(overall(r()), "Completed");
  assert.equal(metrics([r()], state().config)["Doctor acknowledgement"], 3);
  assert.equal(canRead(r(), actors.Patient), true);
  assert.equal(canRead(r(), { ...actors.Patient, own: "OTHER" }), false);
  act("Doctor", "Acknowledge report", {}, "GLU");
  act("Doctor", "Mark reviewed", { notes: "Reviewed" }, "GLU");
  assert.equal(metrics([r()], state().config)["Doctor acknowledgement"], 2);
});
test("Reassignment, hold and resume, escalation, staff unavailable, test cancellation and refund", () => {
  const { act, r, pay, state } = setup();
  pay();
  act("Collection", "Accept request");
  act("Collection", "Hold", { reason: "Pause" });
  assert.throws(() => act("Collection", "Start processing"));
  act("Admin", "Resume");
  act("Admin", "Escalate", { reason: "Check" });
  const config = structuredClone(state().config);
  config.unavailable = [actors.Collection.id];
  config.notifications = false;
  act("Admin", "Configure", { config });
  const t = active(r())[0];
  assert.ok(
    exceptions(r(), t, config, ctx.staff, t.received + 9000000).includes(
      "Employee unavailable",
    ),
  );
  assert.throws(() => act("Collection", "Start processing"));
  act("Admin", "Reassign", { reason: "Off shift" });
  assert.equal(active(r())[0].owner, undefined);
  act("Admin", "Cancel test", { reason: "Not needed" }, "GLU");
  assert.equal(bill(r()).balance, -200);
  act("Billing", "Refund", { reason: "Correction" });
  assert.equal(bill(r()).balance, 0);
});
test("Browser storage rejects stale claims, supports retry after failure and preserves corrupt data", async () => {
  let raw = null;
  const storage = {
    getItem: () => raw,
    setItem: (k, v) => {
      raw = v;
    },
  };
  const context = () => ({ ...ctx, actor: actors.Desk });
  const command = { action: "Submit to billing", data: input };
  await assert.rejects(
    commit(facility, 0, command, context, {
      ...storage,
      setItem: () => {
        throw Error("full");
      },
    }),
    /Could not save/,
  );
  const s = await commit(facility, 0, command, context, storage);
  await assert.rejects(
    commit(facility, 0, command, context, storage),
    /Another action/,
  );
  const r = s.requests[0],
    task = active(r)[0].id;
  const accept = (actor) =>
    commit(
      facility,
      1,
      { action: "Accept request", id: r.id, task },
      () => ({ ...ctx, actor }),
      storage,
    );
  const results = await Promise.allSettled([
    accept(actors.Billing),
    accept({ ...actors.Billing, id: "OTHER" }),
  ]);
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(
    active(read(facility, storage).requests[0])[0].owner,
    actors.Billing.id,
  );
  raw = "invalid";
  assert.throws(() => read(facility, storage), /retained/);
  assert.equal(raw, "invalid");
});
test("Catalogue updates preserve existing charges and reject imaging in the collection route", () => {
  const { state, r, act } = setup();
  const config = structuredClone(state().config);
  config.catalog.find((x) => x.code === "GLU").price = 123;
  act("Admin", "Configure", { config });
  assert.equal(bill(r()).total, 450);
  const bad = structuredClone(config);
  bad.catalog.find((x) => x.code === "MRI").kind = "Lab";
  assert.throws(() => act("Admin", "Configure", { config: bad }));
  assert.equal(
    reference(
      { rules: [{ min: 18, max: 60, range: "Configured" }] },
      r().patient,
    ),
    "Configured",
  );
});

test("Paused delivery preserves the queue and supports retry", () => {
  const { state, r, act, pay } = setup();
  act("Admin", "Configure", {
    config: { ...state().config, pauseDelivery: true },
  });
  pay();
  assert.ok(r().undelivered.length);
  assert.equal(active(r())[0].team, "Collection");
  assert.throws(() => act("Admin", "Retry notifications"));
  act("Admin", "Configure", {
    config: { ...state().config, pauseDelivery: false },
  });
  act("Admin", "Retry notifications");
  assert.equal(r().undelivered.length, 0);
});
test("Only the releasing verifier can amend an issued report and the original survives", () => {
  const { r, act, pay, deliver, submit, release } = setup("Desk", {
    ...input,
    codes: ["GLU"],
  });
  pay();
  deliver("GLU");
  submit("Testing", "GLU");
  release("Verification", "GLU");
  const original = r().tests[0].report;
  const data = { reason: "Correction", remarks: "Edited" };
  assert.throws(() => act("Admin", "Amend report", data, "GLU"));
  act("Verification", "Amend report", data, "GLU");
  assert.deepEqual(r().tests[0].archive[0], original);
  assert.equal(r().tests[0].report.version, original.version + 1);
});

test("Walk-in reports wait for all tests and require front desk handover without portal access", () => {
  const { r, act, pay, deliver, submit, release, start, state } = setup();
  pay();
  for (const code of input.codes) {
    if (code === "GLU") deliver(code);
    else {
      act("Collection", "Collect", {}, code);
      act("Collection", "Forward collected", {}, code);
    }
    submit("Testing", code);
    release("Verification", code);
    if (code === "GLU") assert.ok(!active(r()).some((t) => t.pickup));
  }
  assert.equal(canRead(r(), actors.Patient), false);
  assert.equal(overall(r()), "Awaiting patient handover");
  const legacy = structuredClone(state());
  legacy.requests[0].tasks.pop();
  const restore = (s) => read(facility, { getItem: () => JSON.stringify(s) });
  assert.equal(active(restore(legacy).requests[0])[0].pickup.length, 2);
  assert.throws(() => act("Desk", "Confirm patient handover"));
  start("Desk");
  assert.throws(() => act("Desk", "Submit to billing", input));
  act("Desk", "Confirm patient handover");
  assert.equal(overall(r()), "Completed");
  assert.equal(active(restore(state()).requests[0]).length, 0);
  act(
    "Verification",
    "Amend report",
    { reason: "Correction", remarks: "Demo amended" },
    "GLU",
  );
  assert.equal(active(r()).length, 1);
  assert.equal(active(r())[0].team, "Desk");
});

test("Inpatient diagnostic processing can begin while billing is still pending", () => {
  const inpatient = {
    ...ctx,
    encounters: [{ ...ctx.encounters[0], type: "IPD" }],
  };
  let s = read(facility, { getItem: () => null });
  s = transition(
    s,
    actors.Doctor,
    { action: "Submit to billing", data: { ...input, source: "Internal" } },
    inpatient,
  );
  const request = s.requests[0];
  assert.equal(request.billingVisit, "E");
  assert.deepEqual(
    active(request)
      .map((t) => t.team)
      .sort(),
    ["Billing", "Collection"],
  );
  assert.equal(request.payments.length, 0);
});
