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
          !["Cancelled", "No-show"].includes(r.status),
      )
      .sort((a, b) =>
        (a.data.Date + a.data.Time).localeCompare(b.data.Date + b.data.Time),
      );
    const visit = bookings.find(
      (r) => r.data.Date >= s.day && r.status !== "Completed",
    );
    const stays = list.filter(
      (r) =>
        r.module === 7 &&
        ["Admitted", "Cleared", "Discharged"].includes(r.status),
    );
    const current = stays.find((r) => r.status !== "Discharged") || stays[0];
    const seed = admissions.get(id);
    const bed = current
      ? s.beds.find(
          (b) => b.id === current.data.Bed && current.status !== "Discharged",
        )
      : s.beds.find(
          (b) =>
            seed?.bed === b.id &&
            b.status === "Occupied" &&
            !activeBedRecord(s, b.id) &&
            !s.rows.some(
              (r) => r.module === 7 && r.data.Bed === b.id && r.history.length,
            ),
        );
    const discharged =
      current?.status === "Discharged" ||
      (!current && (seed?.status === "Discharged" || (!!seed?.bed && !bed)));
    const providerName =
      current?.data.Provider ||
      info["Preferred doctor"] ||
      visit?.data.Provider ||
      bookings.at(-1)?.data.Provider;
    const provider =
      providers.find((p) => p.name === providerName) ||
      providers.find((p) => p.id === original?.providerId);
    const doctor = provider?.name || providerName || "Unassigned";
    const admission = bed
      ? current?.status === "Cleared"
        ? "Discharge approved"
        : "Admitted"
      : discharged
        ? "Discharged"
        : list.some(
              (r) =>
                r.module === 7 && ["Requested", "Reserved"].includes(r.status),
            )
          ? "Admission pending"
          : "Not admitted";
    const condition = list
      .filter((r) => r.data.Condition)
      .sort((a, b) =>
        (b.data.assessedAt || "").localeCompare(a.data.assessedAt || ""),
      )[0]?.data.Condition;
    const summary = {
      uhid: id,
      patientName: info["Full name"],
      contact: info.Mobile || "Not recorded",
      department: provider?.department || info.Department || "Unassigned",
      doctor,
      speciality: provider?.specialization || provider?.speciality,
      patientType: bed ? "IPD" : "OPD",
      admission,
      condition: condition || "Not assessed",
      ward: bed?.ward,
      bed: bed?.id,
      room: bed?.room,
      admittedOn:
        current?.data.admittedOn ||
        (!current && seed?.bed ? seed.date + " " + seed.time : undefined),
      reason:
        visit?.data.Complaint || info["Reason for visit"] || "Not recorded",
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
      if (key === "encounters")
        row.appointmentTime =
          list.find(
            (r) =>
              r.module === 4 &&
              r.data.Date === row.date &&
              r.data.Provider === row.doctor,
          )?.data.Time || "Walk-in / unrecorded";
      if (key === "patients" || key === "registry") {
        row.name = summary.patientName;
        row.preferredDoctor = summary.doctor;
        row.appointmentDoctor = visit?.data.Provider || "No active appointment";
        row.appointmentTime = visit?.data.Time;
        row.appointmentDate = visit?.data.Date;
      }
    }
  }
}
