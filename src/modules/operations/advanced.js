import {
  directory,
  doctorsFor,
  editProvider,
  restriction,
} from "./providers.js";
import dayjs from "dayjs";
import { activeBedRecord, match } from "./flows.js";

export function configure(s, db) {
  s.settings = { ...structuredClone(db.operations), ...s.settings };
  for (const b of s.beds)
    b.room ??= db.beds.find(
      (x) => x.id === b.id && x.facility === s.facility,
    )?.room;
  const clinicalName = (name) =>
    ({
      "Ward A": "General Medicine",
      Surgery: "General Surgery",
      Outpatient: "Family Medicine",
    })[name] || name;
  s.settings.departments = [
    ...new Set([
      ...s.settings.departments.map(clinicalName),
      ...db.operations.departments,
    ]),
  ];
  for (const p of s.settings.providers) {
    p.department = clinicalName(p.department);
    p.specialization ??= s.settings.specializations[p.department]?.[0];
  }
  for (const r of s.rows)
    if (r.data.Department) r.data.Department = clinicalName(r.data.Department);
  for (const patient of db.registry.filter((x) => x.facility === s.facility)) {
    const row = s.rows.find((r) => r.module === 3 && r.id === patient.patient);
    if (row) {
      row.data.Mobile ??= patient.mobile;
      row.data["Reason for visit"] ??= patient.reason;
    }
  }
  directory(s);
  if (!s.importedVisits) {
    const ids = new Set(s.rows.map((x) => x.id));
    for (const a of db.appointments.filter(
      (a) => a.facility === s.facility && a.date >= s.day && !ids.has(a.id),
    )) {
      s.rows.push({
        id: a.id,
        module: 4,
        patient: a.patient,
        status:
          { Confirmed: "Booked", Waiting: "In queue", Waitlisted: "Waiting" }[
            a.status
          ] || a.status,
        data: {
          Provider: a.doctor,
          Date: a.date,
          Time: a.time,
          Type: a.type,
          Channel: a.channel,
          Complaint: a.reason,
          Department: a.department,
        },
        history: [],
      });
    }
    s.importedVisits = true;
  }
  s.documents ??= s.settings.documents
    .filter((doc) => s.rows.some((r) => r.id === doc.patient))
    .map((doc) => ({ ...doc, record: doc.patient }));
  s.runs ??= [];
  s.messages ??= [];
  s.holds ??= [];
  s.templates ??= [];
  s.rules ??= structuredClone(s.settings.rules);
  s.ledger ??= s.settings.journals.map((data, i) => ({
    id: "J-" + (100 + i),
    module: 16,
    data,
    status: "Reconciled",
    history: [],
  }));
  return s;
}
export const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
export const time = (n) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
export function availability(s, provider, date, slot, ignore, uid) {
  const reason = restriction(
    s.settings.providers.find(
      (p) => p.name === provider && p.facility === s.facility,
    ),
    date,
    slot,
  );
  if (reason) return reason;
  const n = minutes(slot),
    c = s.settings.calendar;
  const block = c.blocked.find(
    (x) =>
      x.provider === provider && x.day === date && n >= x.start && n < x.end,
  );
  if (block) return block.reason;
  const bookings = s.rows.filter(
    (r) => r.data.Provider === provider && r.data.Date === date,
  );
  const sessions = bookings.filter(
    (x) => x.module === 21 && x.status === "Scheduled",
  );
  if (
    date < s.day ||
    (sessions.length && !sessions.some((x) => x.data.Time === slot))
  )
    return "Closed";
  if (
    bookings.some(
      (x) =>
        x.module === 4 &&
        x.id !== ignore &&
        x.data.Time === slot &&
        !["Cancelled", "Waiting", "No-show"].includes(x.status),
    )
  )
    return "Booked";
  if (
    s.holds.some(
      (x) =>
        x.Provider === provider &&
        x.Date === date &&
        x.Time === slot &&
        x.until > Date.now() &&
        x.owner !== uid,
    )
  )
    return "Held";
  return "Available";
}
export function targets(s, id) {
  const rows = s.rows;
  switch (id) {
    case 1:
      return rows
        .filter(
          (x) =>
            x.module === 4 &&
            x.status === "Booked" &&
            !rows.some(
              (patient) =>
                patient.module === 3 &&
                patient.id === x.patient &&
                patient.data["Appointment reminders"] === "No",
            ) &&
            rows.find(
              (v) =>
                v.module === 18 &&
                v.patient === x.patient &&
                v.data.Channel === "In-app",
            )?.data.Preference !== "Opt out" &&
            x.data.Date >= s.day &&
            x.data.Date <= dayjs(s.day).add(1, "day").format("YYYY-MM-DD"),
        )
        .map((x) => x.id);
    case 2:
      return s.settings.batches
        .filter((x) => x.quantity <= x.reorder)
        .map((x) => x.batch);
    case 3:
      return s.settings.batches
        .filter(
          (x) => x.expiry <= dayjs(s.day).add(30, "day").format("YYYY-MM-DD"),
        )
        .map((x) => x.batch);
    case 4:
      return rows
        .filter(
          (x) =>
            [10, 11].includes(x.module) &&
            !["Released", "Acknowledged"].includes(x.status),
        )
        .map((x) => x.id);
    case 5:
      return rows
        .filter(
          (x) =>
            x.module === 15 &&
            ["Pending", "Submitted", "Denied"].includes(x.status),
        )
        .map((x) => x.id);
    case 6:
      return [
        s.beds.filter((b) => b.status === "Occupied").length +
          " occupied beds of " +
          s.beds.length,
      ];
    case 7:
      return rows
        .filter((x) =>
          [
            "Pending close",
            "Merge requested",
            "Refund requested",
            "Requested",
            "Reviewed",
          ].includes(x.status),
        )
        .map((x) => x.id);
    default:
      throw Error("Unknown automation");
  }
}
export function command(source, u, m, label, input) {
  const s = structuredClone(source);
  const requireValue = (ok, msg = "Access denied") => {
    if (!ok) throw Error(msg);
  };
  requireValue(s.facility === u.facility && u.status === "Active");
  const now = new Date().toISOString();
  const event = {
    id: "EV-" + ++s.seq,
    module: m,
    label,
    actor: u.id,
    name: u.name,
    time: now,
  };
  if (m === 3 && ["Assign doctor", "Update condition"].includes(label)) {
    const row = s.rows.find((r) => r.module === 3 && r.id === input.Patient);
    requireValue(row);
    if (label === "Assign doctor") {
      requireValue(match(u, "AR"));
      const p = doctorsFor(s, u).find(
        (p) =>
          p.status === "Active" &&
          p.name === input.Provider &&
          p.department === input.Department,
      );
      requireValue(p, "Choose an active doctor in this department");
      Object.assign(row.data, {
        Department: p.department,
        Speciality: p.specialization,
        "Preferred doctor": p.name,
        "Reason for visit": String(input.Reason || "").trim(),
      });
    } else {
      requireValue(
        match(u, "D") &&
          (u.assigned.includes(row.id) ||
            s.rows.some(
              (r) => r.patient === row.id && r.data.Provider === u.name,
            )),
      );
      requireValue(
        [
          "Critical",
          "Serious",
          "Under Observation",
          "Stable",
          "Recovering",
        ].includes(input.Condition),
      );
      Object.assign(row.data, { Condition: input.Condition, assessedAt: now });
    }
    event.id = row.id;
    row.history.unshift({ ...event, values: { ...input } });
  } else if (m === 7 && label === "Confirm vacancy") {
    requireValue(match(u, "AM"));
    const bed = s.beds.find(
      (b) => b.id === input.Bed && b.facility === s.facility,
    );
    requireValue(
      bed?.status === "Occupied" && !activeBedRecord(s, input.Bed),
      "Complete the admission discharge or transfer first",
    );
    bed.status = "Cleaning";
    bed.housekeeping = "Pending cleaning";
    event.id = "M7-" + (90000 + s.seq);
    event.bed = bed.id;
    event.status = "Cleaning";
    s.rows.unshift({
      id: event.id,
      module: 7,
      status: "Cleaning",
      data: { Bed: bed.id, Ward: bed.ward },
      history: [{ ...event, values: { Bed: bed.id } }],
    });
  } else if (m === 21 && label === "Save doctor") {
    event.eventId = event.id;
    event.facility = s.facility;
    event.role = u.roles.join(", ");
    const previous = s.settings.providers.find((p) => p.id === input.id);
    const snapshot = (p) =>
      p && {
        days: p.days,
        weekly: p.weekly,
        status: p.status,
        leaves: p.leaves,
        paused: p.paused,
        effective: p.effective,
        department: p.department,
        fee: p.fee,
      };
    event.previous = structuredClone(snapshot(previous));
    event.id = editProvider(s, u, input);
    event.next = snapshot(s.settings.providers.find((p) => p.id === event.id));
    event.label = !previous
      ? "Doctor created"
      : JSON.stringify(event.previous.leaves) !==
          JSON.stringify(event.next.leaves)
        ? "Doctor leave updated"
        : JSON.stringify(event.previous) !== JSON.stringify(event.next)
          ? "Doctor schedule or profile updated"
          : "Doctor profile updated";
    const profile = s.settings.providers.find((p) => p.id === event.id);
    for (const row of s.rows.filter(
      (r) =>
        r.module === 4 &&
        r.data.Provider === profile.name &&
        r.data.Date >= s.day &&
        r.data.Time &&
        ["Booked", "Checked in", "In queue", "Ready"].includes(r.status),
    )) {
      const reason = restriction(profile, row.data.Date, row.data.Time);
      if (reason)
        s.events.unshift({
          module: 4,
          id: row.id,
          eventId: event.eventId + "-" + row.id,
          actor: u.id,
          role: event.role,
          name: u.name,
          time: now,
          facility: s.facility,
          label: "Review appointment · " + reason,
        });
    }
  } else if (m === 4 && label === "Hold slot") {
    requireValue(
      match(u, "QR") && doctorsFor(s, u).some((p) => p.name === input.Provider),
    );
    requireValue(match(u, "QR") && s.providers.includes(input.Provider));
    requireValue(
      availability(s, input.Provider, input.Date, input.Time, null, u.id) ===
        "Available",
      "Slot unavailable",
    );
    s.holds = s.holds.filter((h) => h.owner !== u.id && h.until > Date.now());
    s.holds.push({
      ...input,
      owner: u.id,
      until: Date.now() + s.settings.calendar.holdMinutes * 60000,
    });
  } else if (m === 3 || m === 15) {
    requireValue(m === 3 ? match(u, "R") : match(u, "B"));
    const row = s.rows.find((x) => x.id === input.record && x.module === m);
    requireValue(row);
    event.id = row.id;
    const doc = s.documents.find(
      (x) =>
        x.id === input.id && x.patient === row.patient && x.record === row.id,
    );
    if (label === "Archive document") {
      requireValue(doc && !doc.archived);
      doc.archived = true;
    } else {
      requireValue(
        label === "Upload document" &&
          s.settings.documentTypes.includes(input.type) &&
          input.name?.length <= 90,
      );
      requireValue(
        /^data:(application\/pdf|image\/(png|jpeg)|text\/plain);base64,[A-Za-z0-9+/]+=*$/.test(
          input.content,
        ) && input.content.length < 350000,
        "Choose a PDF, JPG, PNG or TXT file up to 250 KB",
      );
      const versions = s.documents.filter(
        (x) => x.record === row.id && x.name === input.name,
      );
      s.documents.unshift({
        id: "DOC-" + s.seq + "-" + Date.now(),
        patient: row.patient,
        record: row.id,
        name: input.name,
        type: input.type,
        date: s.day,
        version: versions.length + 1,
        content: input.content,
        actor: u.id,
      });
    }
  } else if (m === 20) {
    requireValue(match(u, "A"));
    const rule = s.rules.find((r) => r.id === input.rule);
    requireValue(rule);
    if (label === "Toggle automation") rule.enabled = !rule.enabled;
    else if (label === "Cancel run") {
      const run = s.runs.find((x) => x.id === input.id && x.rule === rule.id);
      requireValue(run?.status === "Queued");
      run.status = "Cancelled";
      s.messages = s.messages.filter((x) => x.run !== run.id);
    } else {
      requireValue(
        ["Run automation", "Dry run", "Retry run"].includes(label) &&
          rule.enabled,
      );
      if (label === "Retry run")
        requireValue(
          s.runs.some(
            (x) =>
              x.id === input.id && x.rule === rule.id && x.status === "Failed",
          ),
        );
      const affected = targets(s, rule.id);
      if (rule.id === 6)
        for (const x of s.templates.filter((t) => t.schedule !== "Manual")) {
          const count = (
            x.metric === "Beds"
              ? s.beds
              : s.rows.filter(
                  (r) =>
                    r.module ===
                    {
                      Appointments: 4,
                      Laboratory: 10,
                      Invoices: 14,
                      Journal: 16,
                    }[x.metric],
                )
          ).filter((r) => !x.status || r.status === x.status).length;
          affected.push(x.name + " · " + count + " records");
        }
      const status =
        label === "Dry run" ? "Preview" : input.fail ? "Failed" : "Queued";
      const run = {
        id: event.id,
        rule: rule.id,
        name: rule.name,
        status,
        time: now,
        affected,
        actor: u.id,
      };
      s.runs.unshift(run);
      if (status === "Queued") {
        for (const ref of affected) {
          const module =
            rule.id === 4 && ref.startsWith("M11-") ? 11 : rule.module;
          if (
            !s.messages.some(
              (x) => x.rule === rule.id && x.ref === ref && x.date === s.day,
            )
          )
            s.messages.unshift({
              module,
              run: run.id,
              rule: rule.id,
              ref,
              label: rule.name,
              date: s.day,
            });
        }
        rule.last = now;
        rule.next = dayjs(s.day).add(1, "day").format("YYYY-MM-DD");
      }
    }
  } else if (m === 19 && label === "Save report") {
    requireValue(
      match(u, "AF") && input.name?.trim() && input.name.length <= 64,
    );
    s.templates.unshift({ ...input, owner: u.id, id: event.id });
  } else throw Error("Unsupported operation");
  s.events.unshift(event);
  return s;
}
export function clinical(s, r, label, values, previous) {
  const required = s.settings.checks[label];
  if (required && values["Safety checks"] !== required.join(" · "))
    throw Error("Complete all safety checks");
  if (values.Vitals) {
    const parts = values.Vitals.split("/").map((x) => x.trim());
    if (
      parts.length !== 4 ||
      !parts.every((x) => /^\d{1,3}(\.\d)?$/.test(x) && Number(x) > 0) ||
      Number(parts[0]) <= Number(parts[1]) ||
      Number(parts[3]) > 100
    )
      throw Error(
        "Enter systolic / diastolic / pulse / SpO₂. Check the pressure order and percentage.",
      );
  }
  if (["Administer medication", "Schedule dose"].includes(label)) {
    if (!/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/.test(values["Dose slot"]))
      throw Error("Select a valid dose date and time");
    if (
      label === "Administer medication" &&
      !r.history.some(
        (e) =>
          e.label === "Schedule dose" &&
          e.values.Prescription === values.Prescription &&
          e.values["Dose slot"] === values["Dose slot"],
      )
    )
      throw Error("Schedule this dose before administration");

    const rx = s.rows.find(
      (x) =>
        x.module === 12 &&
        x.patient === r.patient &&
        x.id === values.Prescription,
    );
    if (
      !rx ||
      !["Signed", "Dispensed", "Partial"].includes(rx.status) ||
      !rx.data.Instructions
    )
      throw Error("Active signed order required");
    if (
      r.history.some(
        (e) =>
          e.label === label &&
          e.values.Prescription === rx.id &&
          e.values["Dose slot"] === values["Dose slot"],
      )
    )
      throw Error("Dose already recorded for this slot");
  }
  if (label === "Reserve bed")
    r.data["Reserved until"] = new Date(
      Date.now() + s.settings.policies.reservationMinutes * 60000,
    ).toISOString();
  if (
    label === "Admit" &&
    previous["Reserved until"] &&
    Date.parse(previous["Reserved until"]) <= Date.now()
  )
    throw Error("Reservation expired. Release and reserve another bed.");
  if (label === "Reserve bed" || label === "Transfer") {
    const bed = s.beds.find((b) => b.id === values.Bed);
    if (!bed || bed.status !== "Available") throw Error("Bed unavailable");
    r.data.Ward = bed.ward;
  }
  if (label === "Schedule theatre") {
    const n = Number(values["Minutes"]);
    if (n < 15 || n > 720 || minutes(values.Time) + n > 1440)
      throw Error(
        "Choose a duration between 15 and 720 minutes within one day",
      );
    if (
      s.rows.some(
        (x) =>
          x !== r &&
          x.module === 9 &&
          ["Scheduled", "Ready", "Operating"].includes(x.status) &&
          x.data.Date === values.Date &&
          (x.data.Theatre === values.Theatre || r.owner === x.owner) &&
          minutes(x.data.Time) < minutes(values.Time) + n &&
          minutes(values.Time) <
            minutes(x.data.Time) + Number(x.data.Minutes || 60),
      )
    )
      throw Error("Overlapping theatre or surgeon booking");
  }
  if (label === "Cancel booking" || label === "Reschedule") {
    const wait = s.rows
      .filter(
        (x) =>
          x.module === 4 &&
          x.status === "Waiting" &&
          x.data.Provider === previous.Provider &&
          x.data.Date === previous.Date,
      )
      .at(-1);
    if (
      wait &&
      availability(s, previous.Provider, previous.Date, previous.Time) ===
        "Available"
    ) {
      wait.status = "Booked";
      wait.data.Time = previous.Time;
      wait.history.unshift({
        label: "Waitlist promotion",
        time: new Date().toISOString(),
        name: "Schedule",
        values: { Time: previous.Time },
      });
    }
  }
}
