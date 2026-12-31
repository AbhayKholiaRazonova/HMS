import { assignedOn } from "../../operations/providers.js";
import dayjs from "dayjs";
import { definitions } from "../../../config/roles.js";
import {
  hasRole,
  hasPermission,
  canAccessFacility,
} from "../../../utils/authorization.js";
export const ranges = [
  "Today",
  "Yesterday",
  "Last 7 Days",
  "Last 30 Days",
  "This Month",
  "Last Month",
  "Custom Date Range",
];
export const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
export const moneyFields =
  "amount billed outstanding expense payable valuation value bank cash".split(
    " ",
  );
export const format = (x, key) =>
  moneyFields.includes(key)
    ? currency.format(x)
    : typeof x === "number"
      ? x.toLocaleString("en-IN", { maximumFractionDigits: 2 })
      : x;
export const human = (s) =>
  s.replace(/([A-Z])/g, " $1").replace(/^./, (x) => x.toUpperCase());
const unique = (rows) => [...new Set(rows.filter(Boolean))];
function dates(today, { range = "Today", start, end }) {
  const t = dayjs(today),
    last = t.subtract(1, "month");
  const options = [
    [t, t],
    [t.subtract(1, "day"), t.subtract(1, "day")],
    [t.subtract(6, "day"), t],
    [t.subtract(29, "day"), t],
    [t.startOf("month"), t],
    [last.startOf("month"), last.endOf("month")],
    [dayjs(start || null), dayjs(end || null)],
  ];
  const [a, b] = options[ranges.indexOf(range)] || [];
  if (!a?.isValid() || !b.isValid() || a.isAfter(b))
    throw Error("Select a valid date range.");
  const iso = (x) => x.format("YYYY-MM-DD"),
    days = b.startOf("day").diff(a, "day") + 1;
  return { from: iso(a), to: iso(b), previous: iso(a.subtract(days, "day")) };
}
export function measure(rows, key) {
  if (!key) return rows.length;
  if (key.startsWith("@")) return rows[0]?.[key.slice(1)] ?? "—";
  const total = rows.reduce(
    (n, r) => n + Number(r[key.replace("~", "")] || 0),
    0,
  );
  return key.startsWith("~") ? total / (rows.length || 1) : total;
}
export function select(rows, spec) {
  const [source, condition, key] = spec.replaceAll("_", " ").split(":");
  const parts = condition?.split("=") || [],
    field = parts.length === 2 ? parts[0] : "status",
    value = parts.at(-1);
  const list = value?.replace("!", "").split(",");
  const records = (rows[source] || []).filter(
    (r) => !value || list.includes(r[field]) !== value.startsWith("!"),
  );
  return { source, records, key, value: measure(records, key) };
}
export function metric(rows, previous, [title, spec]) {
  const m = select(rows, spec),
    old = select(previous, spec);
  return {
    ...m,
    title,
    comparison:
      m.records[0]?.date && old.records.length && typeof m.value === "number"
        ? m.value - old.value
        : null,
  };
}
export function calculate(db, user, request = {}) {
  const {
    role = user?.roles[0],
    preview = false,
    filters = {},
    patient,
  } = request;
  const def = definitions.find((d) => d.id === role),
    config =
      db.roleDashboardConfig[
        role === "LAB_ASSISTANT" ? "LAB_TECHNICIAN" : role
      ];
  if (
    !config ||
    !def ||
    role === "AI_SERVICE" ||
    (preview
      ? !hasRole(user, "HOSPITAL_ADMIN")
      : !hasRole(user, role) || !hasPermission(user, def.permissions[0]))
  )
    throw Error("Dashboard access denied");
  const portal = ["PATIENT", "CAREGIVER"].includes(role),
    admin = role === "HOSPITAL_ADMIN";
  const identity = preview
    ? db.staff.find(
        (s) =>
          s.roles.includes(role) &&
          (!filters.previewName || filters.previewName === s.name),
      )?.id
    : user.id;
  const selected = preview && portal ? db.patientPortal[0].patient : patient;
  const consent = db.caregiverAccess.find(
    (a) => a.user === identity && a.patient === selected,
  );
  if (
    portal &&
    !preview &&
    !(role === "PATIENT"
      ? selected && selected === user.own
      : user.dependents.includes(selected) && consent)
  )
    throw Error("No authorized patient selected");
  const facilities = user.facilities.filter((f) => db.facilities.includes(f));
  const { facility, department, speciality } = filters;
  if (facility && !canAccessFacility(user, facility))
    throw Error("Unauthorized facility");
  const inSite = (r) =>
    facility ? r.facility === facility : facilities.includes(r.facility);
  const scoped = ["DOCTOR", "NURSE"].includes(role) && !preview;
  const registry = db.registry.filter(
    (r) =>
      inSite(r) &&
      (!scoped || user.departments.includes(r.department)) &&
      (!portal || r.patient === selected),
  );
  const patientKey = (r) => JSON.stringify([r.facility, r.patient]);
  const patientNames = new Map(
    registry.filter((r) => r.patient).map((r) => [patientKey(r), r.name]),
  );
  const departments = unique(registry.map((r) => r.department));
  const specialities = unique(
    registry
      .filter((r) => !department || department === r.department)
      .map((r) => r.speciality),
  );
  if (
    (department && !departments.includes(department)) ||
    (speciality && !specialities.includes(speciality))
  )
    throw Error("Invalid department or speciality");
  const period = dates(db.metadata.referenceDate, filters),
    rows = {},
    previous = {};
  const clinical = [
    "DOCTOR",
    "NURSE",
    "SURGEON",
    "ANAESTHESIOLOGIST",
    "OT_STAFF",
    "LAB_TECHNICIAN",
    "LAB_VERIFIER",
    "RADIOLOGIST",
    "RADIOLOGY_TECHNICIAN",
    "PHARMACIST",
  ].includes(role);
  const assignments = new Set(db.assignments[identity] || []);
  const patientContext = admin ? indexVisits(db) : null;
  const flow = { arrivals: new Map(), urgent: new Map(), waiting: new Map() };
  const sources = [
    ...config.sources,
    ...(role === "DOCTOR" && !preview ? ["emergencyCases", "medicines"] : []),
    ...(admin ? ["beds", "theatres", "registry"] : []),
    "criticalAlerts",
    "recentActivities",
    "notifications",
  ];
  for (const source of new Set(sources)) {
    rows[source] = [];
    previous[source] = [];
    for (const row of db[source]) {
      if (
        !inSite(row) ||
        (department && row.department !== department) ||
        (speciality && row.speciality !== speciality)
      )
        continue;
      if (
        ["criticalAlerts", "recentActivities", "notifications"].includes(
          source,
        ) &&
        row.role !== role
      )
        continue;
      if (
        portal &&
        (row.patient !== selected ||
          (source === "labResults" && row.status !== "Released") ||
          (source === "imagingReports" && row.status !== "Signed"))
      )
        continue;
      if (
        clinical &&
        !preview &&
        ((scoped && !user.departments.includes(row.department)) ||
          (row.patient &&
            !assignments.has(row.patient) &&
            !user.assigned.includes(row.patient)))
      )
        continue;
      if (row.date && (row.date < period.previous || row.date > period.to))
        continue;
      if (
        role === "DOCTOR" &&
        source === "appointments" &&
        row.doctorId !== identity
      )
        continue;
      if (role === "DOCTOR_PA" && source === "appointments") {
        const doctor = db.operations.providers.find(
          (p) =>
            p.id ===
            (preview
              ? db.operations.assistants.find((x) => x.id === identity)
                  ?.provider
              : user.provider),
        );
        if (
          (!preview && !assignedOn(user, db.metadata.referenceDate)) ||
          !doctor ||
          row.doctor !== doctor.name ||
          row.facility !== doctor.facility
        )
          continue;
      }
      if (
        source === "appointments" &&
        ((filters.doctor && filters.doctor !== row.doctor) ||
          (filters.status &&
            filters.status !==
              (row.status === "Confirmed" ? "Booked" : row.status)))
      )
        continue;
      const item = { ...row };
      if (patientContext && source === "patients")
        Object.assign(item, patientContext(row));
      if (source === "appointments") delete item.doctorId;
      if (
        preview ||
        admin ||
        ["ACCOUNTANT", "SYSTEM_ADMIN", "AUDITOR"].includes(role)
      ) {
        delete item.patient;
        delete item.actor;
      }
      if (
        source === "appointments" &&
        !preview &&
        row.patient &&
        (admin || item.patient)
      ) {
        item.uhid = row.patient;
        item.patientName = patientNames.get(patientKey(row)) || "";
      }
      if (source === "registry")
        for (const key of ["mobile", "reason", "providerId"]) delete item[key];
      if (preview && item.record) delete item.record;
      if (row.date && row.date < period.from) previous[source].push(item);
      else {
        rows[source].push(item);
        if (admin) {
          if (
            source === "appointments" &&
            ["Booked", "Confirmed"].includes(row.status)
          )
            flow.arrivals.set(row.patient || row.id, item);
          if (
            source === "appointments" &&
            ["Checked in", "In queue", "Waiting", "Ready"].includes(row.status)
          )
            flow.waiting.set(row.patient || row.id, item);
          if (
            source === "emergencyCases" &&
            ["High", "Urgent", "Critical"].includes(
              row.acuity || row.priority,
            ) &&
            !["Discharged", "Transferred", "Admitted"].includes(row.status)
          )
            flow.urgent.set(row.patient || row.id, item);
        }
      }
    }
  }
  if (rows.doctors)
    for (const d of rows.doctors)
      d.appointments = rows.appointments.filter(
        (a) => a.doctor === d.doctor && a.facility === d.facility,
      ).length;

  if (rows.encounters && admin) {
    for (const [key, days] of [
      ["weekly", 7],
      ["monthly", 30],
    ]) {
      const after = dayjs(period.to)
        .subtract(days - 1, "day")
        .format("YYYY-MM-DD");
      rows[key] = db.encounters
        .filter(
          (r) =>
            inSite(r) &&
            (!department || r.department === department) &&
            (!speciality || r.speciality === speciality) &&
            r.date >= after &&
            r.date <= period.to,
        )
        .map((r) => ({ ...r, patient: undefined }));
    }
  }

  if (rows.finance) {
    const sums = (source, key) =>
      source.reduce((total, r) => total + r[key], 0);
    const opening = db.balances
      .filter(inSite)
      .filter(
        (r) =>
          (!department || department === r.department) &&
          (!speciality || speciality === r.speciality),
      );
    rows.balances = opening.map((b) => {
      const belongs = (r) =>
        r.facility === b.facility && r.department === b.department;
      const receipts = rows.payments.filter(belongs);
      return {
        ...b,
        cash:
          b.cash +
          sums(
            receipts.filter((r) => r.method === "Cash"),
            "amount",
          ),
        bank:
          b.bank +
          sums(
            receipts.filter((r) => r.method !== "Cash"),
            "amount",
          ) -
          sums(rows.finance.filter(belongs), "expense"),
      };
    });
  }
  const metrics = config.metrics.map((pair) => metric(rows, previous, pair));
  const history = {},
    secondary = [];
  if (admin) {
    const start = dayjs(period.to).subtract(29, "day").format("YYYY-MM-DD");
    for (const source of [
      "patients",
      "encounters",
      "payments",
      "finance",
      "admissions",
    ]) {
      history[source] = db[source]
        .filter(
          (r) =>
            inSite(r) &&
            (!department || r.department === department) &&
            (!speciality || r.speciality === speciality) &&
            r.date >= start &&
            r.date <= period.to,
        )
        .map((r) => {
          const safe = { ...r };
          delete safe.patient;
          return safe;
        });
    }
    for (const pair of [
      ["Pending lab reports", "labOrders:!Released,Rejected"],
      ["Surgeries", "surgeries"],
      ["Pending claims", "insuranceClaims:!Rejected,Settled"],
      ["Low stock medicines", "medicines:Low_stock"],
    ])
      secondary.push(metric(rows, previous, pair));
  }
  return {
    arrivals: [...flow.arrivals.values()],
    urgent: [...flow.urgent.values()],
    waiting: [...flow.waiting.values()],
    role,
    preview,
    portal,
    admin,
    profile: portal
      ? {
          name: user.name,
          patient: selected,
          consent: "Not recorded",
          preferences: "Not set",
          ...db.patientPortal.find((p) => p.patient === selected),
          relationship: consent?.relationship,
        }
      : null,
    config,
    rows,
    metrics,
    history,
    secondary,
    period,
    options: { facilities, departments, specialities },
    today: db.metadata.referenceDate,
    canExport:
      !preview &&
      ((admin && hasPermission(user, "reports.read")) ||
        hasPermission(user, "reports.export") ||
        (role === "AUDITOR" && hasPermission(user, "audit.export"))),
    updated: Date.now(),
  };
}

function indexVisits(db) {
  const key = (r) => JSON.stringify([r.facility, r.patient]);
  const appointments = new Map(),
    triage = new Map();
  for (const a of db.appointments) {
    if (
      !a.patient ||
      !a.doctor ||
      !a.time ||
      ![
        "Confirmed",
        "Booked",
        "Waiting",
        "Checked in",
        "In queue",
        "Ready",
        "In consultation",
      ].includes(a.status)
    )
      continue;
    const id = key(a);
    if (!appointments.has(id)) appointments.set(id, []);
    appointments.get(id).push(a);
  }
  for (const list of appointments.values())
    list.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  for (const e of db.emergencyCases) {
    if (
      !e.patient ||
      ["Discharged", "Transferred", "Admitted"].includes(e.status)
    )
      continue;
    const id = key(e) + e.date;
    if (!triage.has(id) || triage.get(id).time < e.time) triage.set(id, e);
  }
  return (row) => {
    const id = key(row);
    const emergency = triage.get(id + row.date);
    const visit = appointments.get(id)?.find((a) => a.date >= row.date);
    return {
      urgency: emergency
        ? emergency.acuity || emergency.priority || "Not triaged"
        : undefined,
      appointmentStatus: visit
        ? { Confirmed: "Booked", Waiting: "In queue" }[visit.status] ||
          visit.status
        : "No active appointment",
      appointmentDoctor: visit?.doctor || "No active appointment",
      appointmentDate: visit?.date,
      appointmentTime: visit?.time,
    };
  };
}

export function chartPeriod(row, unit) {
  if (typeof row?.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(row.date))
    return null;
  if (unit === "month") return row.date.slice(0, 7);
  if (unit === "day") return row.date;
  if (
    typeof row.time !== "string" ||
    !/^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(row.time)
  )
    return null;
  return row.time.split(":")[0].padStart(2, "0") + ":00";
}

export function sparklineData(records, field) {
  const dated = records.filter((r) => chartPeriod(r, "day"));
  if (dated.length < 3) return [];
  const unit = dated.every((r) => r.date === dated[0].date) ? "hour" : "day";
  const groups = new Map();
  for (const row of dated) {
    const period = chartPeriod(row, unit);
    if (!period) continue;
    if (!groups.has(period)) groups.set(period, []);
    groups.get(period).push(row);
  }
  return [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, rows]) => ({ value: measure(rows, field) }));
}
