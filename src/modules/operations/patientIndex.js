import dayjs from "dayjs";
import { activeBedRecord } from "./flows.js";
export function arrival(status) {
  if (
    [
      "Checked in",
      "Checked In",
      "In queue",
      "Ready",
      "Waiting for consultation",
      "In consultation",
      "Completed",
    ].includes(status)
  )
    return "Arrived";
  if (
    [
      "Cancelled",
      "No-show",
      "Waiting",
      "Waitlisted",
      "Follow-up requested",
    ].includes(status)
  )
    return status;
  return "Not arrived";
}
export function patientIndex(db, s) {
  const site = (r) => r.facility === s.facility;
  const byPatient = (key) =>
    new Map(
      db[key]
        .filter((r) => site(r) && (!r.date || r.date === s.day))
        .map((r) => [r.patient, r]),
    );
  const registry = byPatient("registry"),
    registrations = byPatient("patients"),
    admissions = byPatient("admissions");
  const providers = s.settings.providers.filter(site);
  const records = new Map();
  for (const row of s.rows) {
    if (!records.has(row.patient)) records.set(row.patient, []);
    records.get(row.patient).push(row);
  }
  const result = new Map();
  for (const [id, list] of records) {
    const patient = list.find((r) => r.module === 3);
    if (!patient) continue;
    const info = patient.data,
      original = registry.get(id),
      registration = registrations.get(id);
    const bookings = list
      .filter(
        (r) =>
          r.module === 4 &&
          r.data.Time &&
          ![
            "Cancelled",
            "No-show",
            "Waiting",
            "Waitlisted",
            "Follow-up requested",
          ].includes(r.status),
      )
      .sort((a, b) =>
        (a.data.Date + a.data.Time).localeCompare(b.data.Date + b.data.Time),
      );
    const nextBooking = bookings.find(
      (r) => r.data.Date >= s.day && r.status !== "Completed",
    );
    const stays = list.filter(
      (r) =>
        r.module === 7 &&
        ["Admitted", "Cleared", "Discharged"].includes(r.status),
    );
    const current = stays.find((r) => r.status !== "Discharged") || stays[0];
    const seed = admissions.get(id);
    const bed =
      !current && seed?.status === "Discharged"
        ? undefined
        : current
          ? s.beds.find(
              (b) =>
                b.id === current.data.Bed && current.status !== "Discharged",
            )
          : s.beds.find(
              (b) =>
                seed?.bed === b.id &&
                b.status === "Occupied" &&
                !activeBedRecord(s, b.id) &&
                !s.rows.some(
                  (r) =>
                    r.module === 7 && r.data.Bed === b.id && r.history.length,
                ),
            );
    const discharged =
      current?.status === "Discharged" ||
      (!current && (seed?.status === "Discharged" || (!!seed?.bed && !bed)));
    const inpatient = !!bed || !!current || discharged;
    const visit = inpatient ? undefined : nextBooking;
    const providerName =
      current?.data.Provider ||
      (inpatient && seed?.doctor) ||
      info["Preferred doctor"] ||
      visit?.data.Provider ||
      (!inpatient ? bookings.at(-1)?.data.Provider : undefined);
    const provider =
      providers.find((p) => p.name === providerName) ||
      (!providerName && providers.find((p) => p.id === original?.providerId));
    const doctor = provider?.name || providerName || "Unassigned";
    const admission =
      bed || (current && !discharged)
        ? current?.status === "Cleared"
          ? "Discharge approved"
          : "Admitted"
        : discharged
          ? "Discharged"
          : list.some(
                (r) =>
                  r.module === 7 &&
                  ["Requested", "Reserved"].includes(r.status),
              )
            ? "Admission pending"
            : "Not admitted";
    const assessments = list
      .filter((r) => r.data.Condition)
      .sort((a, b) =>
        (b.data.assessedAt || "").localeCompare(a.data.assessedAt || ""),
      );
    const condition = assessments[0]?.data.Condition;
    const admissionReason =
      current?.history?.find((h) => h.label === "Request admission")?.values
        ?.Reason ||
      current?.data.admissionReason ||
      current?.data.Reason ||
      seed?.reason ||
      info["Reason for visit"];
    const dischargedOn = discharged
      ? current?.data.dischargedOn ||
        (seed?.status === "Discharged"
          ? [seed.date, seed.time].filter(Boolean).join(" ")
          : "Not recorded")
      : undefined;
    const lastWard = discharged
      ? current
        ? s.beds.find((b) => b.id === current.data.Bed)?.ward ||
          current.data.Ward
        : seed?.ward
      : undefined;
    const summary = {
      location: [s.facility, lastWard || bed?.ward, bed?.room, bed?.id]
        .filter(Boolean)
        .join(" \u00b7 "),
      uhid: id,
      patientName: info["Full name"],
      contact: info.Mobile || "Not recorded",
      department: provider?.department || info.Department || "Unassigned",
      doctor,
      speciality: provider?.specialization || provider?.speciality,
      patientType: inpatient ? "IPD" : "OPD",
      age: info.Age || original?.age,
      dischargedOn,
      previousCondition: discharged
        ? patient.history.some((h) => h.values?.Condition === "Critical") ||
          list.some((r) => r.data.Acuity === "Critical")
          ? "Critical"
          : condition || seed?.previousCondition
        : undefined,
      admission,
      condition: discharged ? undefined : condition || "Not assessed",
      ward: bed?.ward,
      bed: bed?.id,
      room: bed?.room,
      admittedOn:
        current?.data.admittedOn ||
        (!current && discharged && seed?.stay
          ? dayjs(seed.date)
              .subtract(seed.stay - 1, "day")
              .format("YYYY-MM-DD")
          : !current && seed?.bed
            ? seed.date + " " + seed.time
            : undefined),
      reason:
        (inpatient
          ? admissionReason
          : visit?.data.Complaint || info["Reason for visit"]) ||
        "Not recorded",
    };
    result.set(id, {
      summary,
      info,
      list,
      provider,
      registration,
      current,
      visit,
      seed,
    });
  }
  return result;
}
export function enrichDashboard(model, db, state) {
  const index = patientIndex(db, state);
  const ids = new Map();
  for (const key of [
    "patients",
    "registry",
    "encounters",
    "appointments",
    "admissions",
    "emergencyCases",
  ]) {
    for (const r of db[key])
      if (r.facility === state.facility) ids.set(r.id, r.patient);
  }
  const occupants = new Map(
    [...index.values()]
      .filter((x) => x.summary.bed)
      .map((x) => [x.summary.bed, x]),
  );
  for (const key of [
    "patients",
    "registry",
    "encounters",
    "appointments",
    "admissions",
    "emergencyCases",
    "beds",
  ]) {
    for (const row of model.rows[key] || []) {
      if (row.facility !== state.facility) continue;
      const item =
        key === "beds"
          ? occupants.get(row.id)
          : index.get(row.uhid || ids.get(row.id));
      if (!item) continue;
      const { summary, visit, list } = item;
      if (key === "beds" && !summary.bed) continue;
      const appt =
        key === "appointments" ? list.find((r) => r.id === row.id) : null;
      const provider =
        key === "appointments"
          ? row.doctor
          : key === "encounters"
            ? list.find((r) => r.id === row.id)?.data.Provider
            : null;
      const old = state.settings.providers.find(
        (p) => p.facility === state.facility && p.name === provider,
      );
      Object.assign(row, summary, {
        categoryKey: key,
        doctor: provider || summary.doctor,
        department: old?.department || summary.department,
        speciality: old?.specialization || summary.speciality,
      });
      if (summary.admission === "Discharged" && key !== "appointments") {
        row.previousCondition ||=
          row.urgency === "Critical" || row.acuity === "Critical"
            ? "Critical"
            : undefined;
        row.status = "Discharged";
        delete row.urgency;
        delete row.acuity;
        delete row.priority;
      }
      if (
        ["patients", "registry", "encounters", "beds", "admissions"].includes(
          key,
        )
      ) {
        if (summary.admission === "Discharged") {
          const stay = item.current;
          const ward = stay
            ? state.beds.find((b) => b.id === stay.data.Bed)?.ward ||
              stay.data.Ward
            : item.seed?.ward;
          row.previousTreatmentSummary =
            stay?.data.Summary ||
            (!stay && item.seed?.summary) ||
            [
              ward && "Care in " + ward,
              summary.reason !== "Not recorded" && summary.reason,
              row.previousCondition &&
                "Previous condition: " + row.previousCondition,
            ]
              .filter(Boolean)
              .join(" \u00b7 ") ||
            "Not recorded";
        }
        if (key === "patients" || key === "registry")
          row.careGroup =
            summary.admission === "Discharged"
              ? "Discharged"
              : summary.ward === "ICU"
                ? "ICU"
                : summary.patientType;
      }
      if (key === "appointments") {
        row.checkedInAt = appt?.data["Checked in at"];
        if (
          appt?.status === "Booked" &&
          appt.history[0]?.label === "Reschedule"
        )
          row.status = "Rescheduled";
        row.checkIn = arrival(appt?.status || row.status);
        row.reason = summary.reason;
        if (appt?.status === "In queue") row.status = "Waiting";
      }
      if (key === "encounters" && summary.patientType === "OPD") {
        const slot = list.find(
          (r) =>
            r.module === 4 &&
            r.data.Date === row.date &&
            r.data.Provider === row.doctor &&
            !["Cancelled", "No-show", "Waiting"].includes(r.status),
        );
        row.appointmentTime = slot?.data.Time;
        row.appointmentDate = slot?.data.Date;
        row.appointmentStatus = slot?.status || row.status;
        row.appointmentDoctor = slot?.data.Provider;
      }
      if (key === "patients" || key === "registry") {
        row.name = summary.patientName;
        row.preferredDoctor = summary.doctor;
        row.appointmentDoctor = visit?.data.Provider;
        row.appointmentStatus =
          summary.patientType === "OPD"
            ? visit?.status || "No active appointment"
            : undefined;
        row.appointmentTime = visit?.data.Time;
        row.appointmentDate = visit?.data.Date;
      }
    }
  }
  if (model.urgent)
    model.urgent = model.urgent.filter((r) => r.admission !== "Discharged");
  if (model.arrivals)
    model.arrivals = model.arrivals.filter(
      (r) =>
        r.checkIn === "Not arrived" &&
        (r.admission !== "Discharged" || r.type === "Follow-up"),
    );
}
