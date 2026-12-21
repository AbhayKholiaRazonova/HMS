// Keep the historical dataset immutable. Project only operational changes.
export function project(db, s) {
  const out = { ...db, assignments: { ...db.assignments } };
  const beds = new Map(s.beds.map((b) => [b.id, b]));
  out.beds = db.beds.map((b) => beds.get(b.id) || b);
  out.operations = s.settings;
  out.doctors = [
    ...db.doctors.filter((x) => x.facility !== s.facility),
    ...s.settings.providers
      .filter((x) => x.facility === s.facility)
      .map((p) => ({
        ...db.doctors.find((x) => x.id === p.id),
        id: p.id,
        doctor: p.name,
        facility: p.facility,
        department: p.department,
        speciality: p.speciality,
        shift: p.start + " - " + p.end,
        status:
          p.status === "Active"
            ? db.doctors.find((x) => x.id === p.id)?.status || "Available"
            : p.status,
      })),
  ];
  const additions = {};
  const patients = new Map(db.registry.map((p) => [p.patient, p]));
  const put = (k, v) => (additions[k] ??= []).push(v);
  for (const r of s.rows.filter((x) => x.module === 3 && !patients.has(x.id))) {
    const appointment = s.rows.find(
      (x) => x.patient === r.id && x.module === 4,
    );
    const provider = db.doctors.find(
      (x) =>
        x.facility === s.facility && x.doctor === appointment?.data.Provider,
    );
    const p = {
      id: r.id,
      facility: s.facility,
      department:
        provider?.department || r.data.Department || "Family Medicine",
      speciality:
        provider?.speciality ||
        r.data.Speciality ||
        (r.data.Department ? "Unspecified" : "Family medicine"),
      patient: r.id,
      name: r.data["Full name"],
      age: r.data.Age,
      gender: r.data.Gender,
    };
    patients.set(r.id, p);
    put("registry", p);
    put("patients", {
      ...p,
      date: s.day,
      time: r.history?.[0]?.time?.slice(11, 16) || "00:00",
      status: "New",
    });
  }
  for (const r of s.rows) {
    if (
      !r.patient ||
      r.module === 3 ||
      (!r.parent && !r.owner && !r.history.length)
    )
      continue;
    const p = patients.get(r.patient);
    if (!p) continue;
    const { module: m, id, status, data: d } = r;
    const base = {
      id,
      facility: s.facility,
      department: p.department,
      speciality: p.speciality,
      date: s.day,
      time: r.history?.[0]?.time?.slice(11, 16) || "00:00",
      patient: r.patient,
      status,
    };
    const send = (key, data) => put(key, { ...base, ...data });
    if (m === 4 && d.Provider) {
      const doctorId = db.staff.find((x) => x.name === d.Provider)?.id;
      if (doctorId && status !== "Cancelled")
        out.assignments[doctorId] = [
          ...new Set([...(out.assignments[doctorId] || []), r.patient]),
        ];
      send("appointments", {
        date: d.Date,
        time: d.Time,
        doctor: d.Provider,
        doctorId,
        type: d.Type || "OPD",
        checkIn: d["Checked in at"],
        channel: d.Channel || "Walk-in",
        status: status === "Booked" ? "Confirmed" : status,
      });
    }
    if (m === 5)
      send("encounters", {
        type: "OPD",
        status: status === "Signed" ? "Completed" : "Active",
        wait: 0,
      });
    if (m === 6)
      send("emergencyCases", {
        acuity: d.Acuity,
        priority: d.Acuity,
        status: status === "Signed" ? "Discharged" : "Awaiting assessment",
      });
    if (m === 7 && d.Ward && status !== "Cancelled")
      send("admissions", {
        ward: d.Ward,
        stay: 0,
        status:
          status === "Cleared"
            ? "Pending discharge"
            : ["Reserved", "Requested"].includes(status)
              ? "Pending admission"
              : status,
      });
    if (m === 8)
      send("nursingTasks", {
        task: "Nursing assessment",
        status: status === "Assigned" ? "Pending" : "Done",
      });
    if (m === 9)
      send("surgeries", {
        theatre: d.Theatre,
        procedure: d.Procedure,
        status:
          status === "Signed"
            ? "Completed"
            : status === "Operating"
              ? "In progress"
              : "Upcoming",
      });
    const released = ["Released", "Acknowledged"].includes(status);
    if (m === 10) {
      const fields = {
        test: d.Test,
        priority: d.Priority,
        minutes: 0,
        corrected: d.Version > 1 ? "Yes" : "No",
        status: released
          ? "Released"
          : {
              Ordered: "Collection pending",
              Entered: "Verification pending",
              Processed: "Entry pending",
            }[status] || status,
      };
      send("labOrders", fields);
      if (released) send("labResults", { ...fields, id: "R-" + id, order: id });
    }
    if (m === 11) {
      const fields = {
        modality: d.Modality,
        priority: d.Flag || "Routine",
        minutes: 0,
        status: released
          ? "Signed"
          : status === "Acquired"
            ? "Pending report"
            : "Pending acquisition",
      };
      send("imagingOrders", fields);
      if (released)
        send("imagingReports", {
          ...fields,
          id: "R-" + id,
          order: id,
          finding: d.Flag,
        });
    }
    if (m === 12)
      send("prescriptions", {
        status: status === "Signed" ? "Pending" : status,
        active: status !== "Dispensed",
      });
    if (m === 14) {
      if (status !== "Unbilled")
        send("invoices", {
          billed: d.Total / 100,
          outstanding: d.Balance / 100,
          status: d.Balance ? "Pending" : "Paid",
          aging: "0-30 days",
          value: (d["Deposit paid"] || 0) / 100,
        });
      r.history
        .filter((e) => e.values.Deposit || e.values.Amount)
        .forEach((e) =>
          send("payments", {
            id: id + e.time,
            invoice: id,
            amount: Number(e.values.Deposit || e.values.Amount),
            method: e.values.Method,
            status: "Pending",
          }),
        );
    }
  }
  for (const [key, items] of Object.entries(additions))
    out[key] = [
      ...items,
      ...db[key].filter((r) => !items.some((x) => x.id === r.id)),
    ];
  return out;
}
