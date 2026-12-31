import { snapshot } from "../../services/mockApi.js";
import { readState, save } from "../operations/service.js";
import { visible } from "../operations/engine.js";
import { eligible } from "./access.js";
import { resolve } from "../../utils/authorization.js";
export function context(db) {
  const {
    auth: { user: actor },
    users,
    roles,
  } = snapshot();
  if (!actor) throw Error("Session expired");
  const facility = actor.facility;
  const staff = eligible(actor, "Admin")
    ? users
        .filter((x) => x.facilities.includes(facility))
        .map((x) => resolve({ ...x, facility }, roles))
    : [];
  const data = { actor, facility, staff, patients: [], encounters: [] };
  if (!eligible(actor, "Desk") && !eligible(actor, "Doctor")) return data;
  const s = readState(db, facility);
  data.patients = visible(s, actor, 3).map(({ id, data: d }) => ({
    id,
    name: d["Full name"],
    age: d.Age,
    gender: d.Gender,
    mobile: d.Mobile,
  }));
  data.billingVisits = s.rows
    .filter((r) => r.module === 14 && r.visit && !r.closed)
    .map((r) => ({ id: r.visit, patient: r.patient }));
  if (eligible(actor, "Doctor")) {
    const permitted = new Set(data.patients.map((p) => p.id));
    data.encounters = [
      ...s.rows
        .filter(
          (r) =>
            [5, 6, 7].includes(r.module) &&
            permitted.has(r.patient) &&
            (actor.assigned.includes(r.patient) ||
              r.data.Provider === actor.name) &&
            !["Cancelled", "Discharged"].includes(r.status),
        )
        .map((r) => ({
          id: r.id,
          patient: r.patient,
          type: r.module === 7 ? "IPD" : r.module === 6 ? "Emergency" : "OPD",
          date: r.data.Date || s.day,
          local: r.module,
          prescription: s.rows.find((x) => x.module === 12 && x.parent === r.id)
            ?.id,
        })),
      ...[...db.encounters, ...db.admissions]
        .filter(
          (x) =>
            x.facility === facility &&
            x.date === s.day &&
            actor.assigned.includes(x.patient) &&
            permitted.has(x.patient) &&
            !["Cancelled", "Discharged"].includes(x.status),
        )
        .map((x) => ({
          id: x.id,
          patient: x.patient,
          type: x.type || "IPD",
          date: x.date,
          prescription: db.prescriptions.find(
            (y) =>
              y.patient === x.patient &&
              y.facility === facility &&
              y.date === x.date,
          )?.id,
        })),
    ];
  }
  return data;
}
export function register(db, fields) {
  const { actor, facility } = context(db);
  if (!eligible(actor, "Desk")) throw Error("Front desk only");
  const s = readState(db, facility);
  return save(db, s, 3, null, "Register patient", fields).events[0].id;
}
