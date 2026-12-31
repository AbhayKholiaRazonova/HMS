import { clearance, treatment } from "../billing/treatment.js";
import { records } from "../billing/ledger.js";
import { read as labState } from "../laboratory/store.js";
import { clinicalEvent, find } from "../billing/engine.js";

import { configure, command } from "./advanced.js";
import { project } from "./projections.js";
import { snapshot } from "../../services/mockApi.js";
import { initial, keyFor, transition, visible } from "./engine.js";
import { allowed, match } from "./flows.js";
export function readState(db, f) {
  const saved = JSON.parse(localStorage.getItem(keyFor(db, f)));
  return saved ? configure(saved, db) : initial(db, f);
}
export function overlay(db, f) {
  if (!f || !localStorage.getItem(keyFor(db, f))) return db;
  const s = readState(db, f);
  return project(db, s);
}
export function save(db, source, m, id, label, input, dependent) {
  const user = snapshot().auth.user;
  if (!allowed(user, m) || source.facility !== user.facility)
    throw Error("Access denied");
  const state = readState(db, user.facility);
  if (JSON.stringify(state) !== JSON.stringify(source))
    throw Error("Records changed. Refresh before continuing.");
  if (m === 14) throw Error("Use the central billing counter");
  if (
    m === 12 &&
    (label === "Dispense" ||
      (label === "Return unused units" && find(state, id)?.sales))
  )
    throw Error("Open Pharmacy to manage this prescription");
  state.central = true;
  let next;
  if (label === "Reset Demo Data" && m === 21 && match(user, "AY")) {
    next = initial(db, user.facility);
    next.seq = Math.max(next.seq, state.seq);
    next.events.push({
      label,
      actor: user.id,
      name: user.name,
      time: new Date().toISOString(),
      module: 21,
      id: "Reset",
    });
  } else if (label.startsWith("tool/"))
    next = command(state, user, m, label.slice(5), input);
  else if (m === 4 && label === "Book appointment" && input.newPatient) {
    if (input.Type === "Follow-up") throw Error("Select an existing patient");
    const registered = transition(
      state,
      user,
      3,
      null,
      "Register patient",
      input,
    );
    const registeredId = registered.events[0].id;
    clinicalEvent(registered, user, "Register patient");
    next = transition(registered, user, m, null, label, {
      ...input,
      Patient: registeredId,
    });
  } else next = transition(state, user, m, id, label, input, dependent);
  const event = next.events[0];
  delete next.central;
  if (!label.startsWith("tool/")) clinicalEvent(next, user, label);

  if (label === "Complete discharge") {
    const admission = find(next, id);
    const rows = records({ s: next, lab: labState(next.facility) });
    const result = clearance(next, rows, admission);
    if (result.status !== "Financially cleared" && !admission.exception)
      throw Error(
        result.status +
          ". Finalize charges and collect outstanding payments or obtain a discharge exception from the administrator.",
      );
    admission.financialHandoff = {
      ...result,
      time: event.time,
      actor: user.id,
      exception: admission.exception,
      documents: treatment(next, rows, {
        patient: admission.patient,
        visit: id,
      }).map((b) => ({
        id: b.id,
        invoice: b.invoice,
        total: b.data.Total,
        paid: b.data.Paid,
        balance: b.data.Balance,
      })),
    };
  }
  if (event && event !== next.events[0])
    next.events.unshift(...next.events.splice(next.events.indexOf(event), 1));
  localStorage.setItem(keyFor(db, user.facility), JSON.stringify(next));
  return next;
}
export function inbox(s, u, dependent) {
  return s.events.filter(
    (e) =>
      allowed(u, e.module) &&
      visible(s, u, e.module, dependent).some((r) => r.id === e.id),
  );
}

export function releaseHold(db, facility, hold) {
  if (!hold || snapshot().auth?.user?.id !== hold.owner) return;
  const state = readState(db, facility);
  const index = state.holds.findIndex(
    (h) =>
      h.owner === hold.owner &&
      h.until === hold.until &&
      h.Provider === hold.Provider &&
      h.Time === hold.Time &&
      h.Date === hold.Date,
  );
  if (index < 0) return state;
  state.holds.splice(index, 1);
  localStorage.setItem(keyFor(db, facility), JSON.stringify(state));
  return state;
}
