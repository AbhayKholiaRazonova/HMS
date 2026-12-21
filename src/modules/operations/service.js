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
    next = transition(registered, user, m, null, label, {
      ...input,
      Patient: registered.events[0].id,
    });
  } else next = transition(state, user, m, id, label, input, dependent);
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
