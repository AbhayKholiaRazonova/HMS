import { account, line, init, recalc, check, find } from "./engine.js";
import { can } from "./access.js";

export function episode(s, key) {
  const row = find(s, key);
  if (row?.module === 5 && find(s, row.parent)?.billingId) return row.parent;
  return row?.previousVisit || key;
}
export function treatment(s, rows, r) {
  return rows.filter(
    (x) =>
      x.patient === r.patient && episode(s, x.visit) === episode(s, r.visit),
  );
}
export function clearance(s, rows, adm) {
  const linked = treatment(s, rows, { patient: adm.patient, visit: adm.id });
  const outstanding = linked.reduce(
    (n, x) => n + Math.max(0, x.data.Balance),
    0,
  );
  const pending = linked.some(
    (x) => x.pending || x.dispute || (!x.invoice && x.data.Total > 0),
  );
  const pharmacy = s.rows.some(
    (x) =>
      x.module === 12 &&
      x.patient === adm.patient &&
      (x.parent === adm.id || x.visit === adm.id) &&
      !["Dispensed", "Returned", "Cancelled"].includes(x.status),
  );
  return {
    outstanding,
    status: !adm.wardFinal
      ? "Ward review pending"
      : pharmacy
        ? "Pharmacy pending"
        : pending
          ? "Verification pending"
          : outstanding
            ? "Payment pending"
            : "Financially cleared",
  };
}
export function importTreatment(source, u) {
  check(
    can(u, "catalog") &&
      source.facility === u.facility &&
      u.roles.includes("HOSPITAL_ADMIN"),
  );
  const s = structuredClone(source);
  init(s);
  const patient = "UH-DEMO-RIYA",
    doctor = "Dr Arjun Menon",
    opd = "OPD-DEMO-RIYA",
    adm = "ADM-DEMO-RIYA",
    time = new Date().toISOString();
  check(!find(s, patient), "Treatment already imported");
  function row(module, id, status, data, parent) {
    const r = {
      module,
      id,
      status,
      data,
      patient,
      parent,
      history: [],
      created: time,
      example: "Synthetic treatment",
    };
    s.rows.unshift(r);
    return r;
  }
  row(3, patient, "Registered", {
    "Full name": "Riya Patel",
    Age: "39",
    Gender: "Female",
    Mobile: "9800000982",
    Department: "Cardiology",
  });
  const appointment = row(4, opd, "Completed", {
    Date: s.day,
    Time: "08:00",
    Provider: doctor,
    Payment: "Paid",
    Type: "New",
  });
  const admission = row(
    7,
    adm,
    "Cleared",
    {
      Provider: doctor,
      Ward: "Private",
      Bed: "Demo P-301",
      Reason: "Postoperative observation",
      admissionReason: "Postoperative observation",
      admittedOn:
        new Date(Date.parse(s.day) - 172800000).toISOString().slice(0, 10) +
        " 10:00",
    },
    opd,
  );
  admission.previousVisit = opd;
  admission.wardFinal = true;
  admission.archivedOccupancy = true;
  function bill(key, type, items) {
    const b = account(s, u, patient, key, type, { doctor });
    b.example = "Riya · synthetic treatment";
    for (const [category, name, qty, price] of items)
      line(
        s,
        u,
        b,
        { category, name, price: price * 100, unit: "unit", limit: 20 },
        qty,
        key + "/" + name,
        "Imported snapshot",
      );
    return b;
  }
  const paid = bill(opd, "OPD", [
    ["Registration", "Registration", 1, 200],
    ["OPD", "Consultation", 1, 1000],
  ]);
  appointment.billingId = paid.id;
  Object.assign(paid, {
    invoice: paid.id,
    issued: time,
    verified: true,
    stage: "Settled",
    original: { lines: structuredClone(paid.lines), data: { ...paid.data } },
  });
  paid.data.Paid = 120000;
  recalc(paid);
  s.receipts.unshift({
    id: "DEMO-RC-" + paid.id,
    actor: "Demo import",
    amount: 120000,
    invoice: paid.id,
    patient,
    method: "Cash",
    date: s.day,
    time,
    remaining: 0,
  });
  const final = bill(adm, "IPD", [
    ["Ward", "Private room", 3, 2000],
    ["Ward", "Nursing", 3, 500],
    ["Ward", "Meals", 3, 300],
    ["Ward", "Oxygen cylinder", 2, 800],
    ["Ward", "Accessories", 1, 500],
    ["Lab", "Blood sugar", 1, 300],
    ["Lab", "CBC", 1, 500],
    ["Imaging", "CT scan", 1, 3000],
    ["Pharmacy", "Medicine A", 10, 50],
    ["Pharmacy", "Medicine B", 5, 100],
    ["Pharmacy", "Injection", 3, 400],
    ["Visits", "Hospital visit", 3, 800],
    ["Surgery", "Surgery package", 1, 15000],
    ["Other", "Processing", 1, 300],
  ]);
  final.data.Reduction = 100000;
  final.lines.find((x) => x.category === "Surgery").discount = 100000;
  final.history.unshift({
    ...final.history[0],
    label: "Imported approved concession · ₹1,000",
    name: "Demo archive",
  });
  recalc(final);
  return s;
}
