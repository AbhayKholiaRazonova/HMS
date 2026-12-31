import dayjs from "dayjs";
import rounds from "./inpatientRounds.json" with { type: "json" };
import { match } from "./flows.js";
export function showProgress(u, s, p, current) {
  if (
    !["Admitted", "Discharge approved"].includes(p.admission) ||
    u.status !== "Active" ||
    u.facility !== s.facility ||
    !u.facilities.includes(s.facility)
  )
    return false;
  return (
    match(u, "A") ||
    (match(u, "DG") &&
      (u.assigned?.includes(p.uhid) ||
        current?.data.Provider === u.name ||
        p.doctor === u.name)) ||
    (match(u, "N") &&
      (u.assigned?.includes(p.uhid) ||
        current?.data.Nurse === u.name ||
        s.rows.some(
          (x) =>
            current &&
            x.module === 8 &&
            x.parent === current.id &&
            x.patient === p.uhid &&
            x.data.Nurse === u.name,
        )))
  );
}
export function inpatientCare(s, p, current, seed, requests = []) {
  const stay = current || seed;
  const demo =
    !current &&
    rounds.find(
      (x) =>
        x.facility === s.facility &&
        x.admission === stay?.id &&
        x.patient === p.uhid &&
        x.date === stay.date,
    );
  const rows = s.rows.filter((x) => x.patient === p.uhid);
  const referral =
    current?.parent &&
    rows.find((x) => x.id === current.parent && [5, 6].includes(x.module));
  const fromReferral =
    referral &&
    rows.filter(
      (x) =>
        x.module === 7 &&
        x.parent === referral.id &&
        ["Admitted", "Cleared", "Discharged"].includes(x.status),
    ).length === 1;
  const related = rows.filter(
    (x) =>
      stay?.id &&
      (x.parent === stay.id ||
        x.visit === stay.id ||
        (fromReferral &&
          x.parent === referral.id &&
          [10, 11, 12].includes(x.module))),
  );
  const nursing = related.filter((x) => x.module === 8);
  const events = nursing
    .flatMap((x) => x.history)
    .sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  const readings = [],
    tests = [],
    meds = [],
    notes = [];
  function read(at, value, actor) {
    const [systolic, diastolic, pulse, oxygen] = String(value)
      .split("/")
      .map(Number);
    if (
      ![systolic, diastolic, pulse, oxygen].every(
        (x) => Number.isFinite(x) && x > 0,
      ) ||
      systolic <= diastolic ||
      oxygen > 100 ||
      !dayjs(at).isValid()
    )
      return;
    readings.push({
      at: dayjs(at).valueOf(),
      systolic,
      diastolic,
      pulse,
      oxygen,
      actor,
    });
  }
  for (const h of events) {
    const v = h.values || {};
    if (v.Vitals) read(h.time, v.Vitals, h.name);
    if (v.Notes || v["Care plan"])
      notes.push({
        at: h.time,
        actor: h.name,
        note: v.Notes || v["Care plan"],
      });
  }
  if (demo) {
    const start = dayjs(seed.date + "T" + seed.time);
    if (!readings.length)
      demo.values.forEach((v, i) =>
        read(start.add(i, "hour"), v, "Demo round"),
      );
    if (!notes.length)
      notes.push({
        at: start.add(3, "hour"),
        actor: "Demo round",
        note: demo.note,
      });
  }
  for (const x of related) {
    if ([10, 11].includes(x.module))
      tests.push([x.data.Test || x.data.Modality || x.id, x.status, x.id]);
  }
  for (const x of requests) {
    if (
      x.facility !== s.facility ||
      x.patient.id !== p.uhid ||
      !stay?.id ||
      (![x.encounter, x.billingVisit].includes(stay.id) &&
        !(fromReferral && x.encounter === referral.id)) ||
      ["Draft", "Generated"].includes(x.stage)
    )
      continue;
    for (const t of x.tests)
      tests.push([
        t.name,
        x.cancelled || t.cancelled
          ? "Cancelled"
          : t.report
            ? "Released"
            : t.status,
        x.id +
          (t.report ? " · " + dayjs(t.report.time).format("D MMM HH:mm") : ""),
      ]);
  }
  const doses = events.filter((e) =>
    ["Administer medication", "Schedule dose"].includes(e.label),
  );
  for (const x of rows.filter(
    (x) =>
      x.module === 12 &&
      (related.includes(x) ||
        doses.some((h) => h.values.Prescription === x.id)),
  )) {
    const given = doses.filter(
      (h) =>
        h.values.Prescription === x.id && h.label === "Administer medication",
    );
    meds.push([
      x.data.Medicine || x.id,
      x.status,
      given.length
        ? "Last administered · " +
          dayjs(given.at(-1).time).format("D MMM HH:mm")
        : doses.some((h) => h.values.Prescription === x.id)
          ? "Dose scheduled"
          : "No administration recorded",
    ]);
  }
  if (demo && !tests.length)
    tests.push([demo.test, demo.status, "Demo investigation"]);
  if (demo && !meds.length && demo.medicine !== "No medicine recorded")
    meds.push([demo.medicine, "Administered", "Demo medication record"]);
  return {
    demo,
    readings,
    notes,
    tests,
    meds,
    concern: referral?.data.Diagnosis || demo?.concern || p.reason,
    progress:
      p.condition && p.condition !== "Not assessed"
        ? p.condition
        : demo?.progress || "Awaiting assessment",
  };
}
