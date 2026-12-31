import {
  post as postCharge,
  free,
  list as serviceList,
} from "../billing/engine.js";
import { activeBedRecord } from "./flows.js";
import { doctorsFor } from "./providers.js";
import dayjs from "dayjs";
import { configure, availability, clinical, minutes } from "./advanced.js";
import { actions, allowed, first, match } from "./flows.js";
import { z } from "zod";
const assert = (ok, message = "Access denied") => {
  if (!ok) throw Error(message);
};
export const money = (p) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    p / 100,
  );
export const keyFor = (db, f) => "hms.ops." + db.operations.version + "." + f;
export function initial(db, f) {
  const at = (r) => r.facility === f;
  const rows = db.registry.filter(at).map((r) => ({
    module: 3,
    id: r.patient,
    patient: r.patient,
    status: "Registered",
    data: {
      "Full name": r.name || r.patient,
      Age: r.age,
      Gender: r.gender,
      Department: r.department,
    },
    history: [],
  }));
  const beds = db.beds.filter(at).map((b) => ({ ...b }));
  const settings = structuredClone(db.operations);
  const providers = [...new Set(db.doctors.filter(at).map((r) => r.doctor))];
  const theatres = db.theatres.filter(at).map((r) => r.theatre);
  const day = db.metadata.referenceDate;
  const state = {
    rows,
    beds,
    settings,
    providers,
    theatres,
    day,
    facility: f,
    events: [],
    seq: db.facilities.indexOf(f) * 1000000,
  };
  const patient = rows[0]?.id;
  if (patient)
    for (const { module, status, data } of [...settings.examples].reverse()) {
      const record = add(
        state,
        module,
        data.Type === "Follow-up" ? "Follow-up requested" : status,
        module === 17 ? null : patient,
        { ...data },
      );
      if (module === 4)
        Object.assign(record.data, { Provider: providers[0], Date: day });
      if (module === 17)
        Object.assign(record.data, {
          Provider: settings.contracts[0].provider,
          Version: settings.contracts[0].version,
        });
    }
  return configure(state, db);
}
function add(s, module, status, patient, data = {}, parent) {
  const id =
    (module === 3 ? "UH-" : "M" + module + "-") + String(++s.seq + 90000);
  const r = {
    module,
    id,
    status,
    patient: module === 3 ? id : patient,
    data,
    history: [],
    parent,
  };
  s.rows.unshift(r);
  return r;
}
export function visible(s, u, m, dependent) {
  assert(allowed(u, m) && s.facility === u.facility);
  if (m === 18) {
    const p = u.own || dependent;
    assert(p && (u.own === p || u.dependents.includes(p)));
    return s.rows
      .filter(
        (r) =>
          r.patient === p &&
          ([4, 18].includes(r.module) ||
            ([10, 11].includes(r.module) &&
              ["Released", "Acknowledged"].includes(r.status)) ||
            (r.module === 14 && r.data.Paid) ||
            r.module === 12),
      )
      .map((r) => ({
        ...r,
        history: [],
        data: Object.fromEntries(
          Object.entries(r.data).filter(([k]) =>
            [
              "Date",
              "Time",
              "Payment",
              "Provider",
              "Token",
              "Test",
              "Result",
              "Units",
              "Impression",
              "Findings",
              "Medicine",
              "Quantity",
              "Instructions",
              "Paid",
              "Receipt",
              "Channel",
              "Preference",
              "Message",
              "Response",
            ].includes(k),
          ),
        ),
      }));
  }
  const result = s.rows.filter((r) => {
    if (r.module !== m || (match(u, "Q") && !doctorsFor(s, u).length))
      return false;
    if (
      m === 4 &&
      match(u, "N") &&
      !match(u, "ARCDQ") &&
      ["In queue", "Ready"].includes(r.status)
    )
      return false;
    if ([19, 20].includes(m)) return r.owner === u.id;
    if (
      m === 8 &&
      match(u, "N") &&
      !match(u, "D") &&
      r.data.Nurse !== u.name &&
      !u.assigned.includes(r.patient)
    )
      return false;
    if (m === 5 && !match(u, "D") && !u.assigned.includes(r.patient))
      return false;
    if (m === 4 && match(u, "Q"))
      return doctorsFor(s, u).some((p) => p.name === r.data.Provider);
    if (m === 3 && !match(u, "AR"))
      return (
        match(u, "CQ") ||
        u.assigned.includes(r.patient) ||
        s.rows.some(
          (v) => v.patient === r.patient && v.data.Provider === u.name,
        )
      );
    if (m === 4 && match(u, "D") && !match(u, "ARCN"))
      return r.data.Provider === u.name;
    if ([5, 10, 11, 12].includes(m) && match(u, "D") && !match(u, "GLVTXP"))
      return u.assigned.includes(r.patient) || r.data.Provider === u.name;
    if (m === 9 && match(u, "G"))
      return u.assigned.includes(r.patient) || r.owner === u.id;
    return true;
  });
  if (
    (m === 3 && match(u, "CQ") && !match(u, "AR")) ||
    (m === 4 && !match(u, "DN"))
  )
    return result.map((r) => ({
      ...r,
      history: [],
      data: Object.fromEntries(
        Object.entries(r.data).filter(([k]) =>
          [
            "Full name",
            "DOB",
            "Age",
            "Gender",
            "Mobile",
            "Provider",
            "Date",
            "Time",
            "Token",
            "Channel",
            "Contact",
            "Booking source",
            "Checked in at",
            "Previous",
            "Speciality",
            "Created by",
            "Booked at",
            "Type",
            "Message",
            "Response",
            "Department",
          ].includes(k),
        ),
      ),
    }));
  return result;
}
export const choices = (s, u, r = {}) => {
  const accounts = s.settings.accounts
    .filter((x) => x.active)
    .map((x) => x.name);
  const opts = {
    "Delivery check": ["Verified against PO"],
    "Ward service": serviceList(s)
      .filter(
        (x) =>
          x.active &&
          [
            "S10",
            "S11",
            "S12",
            "S13",
            "S17",
            "W1",
            "W2",
            "W3",
            "W4",
            "W5",
          ].includes(x.code),
      )
      .map((x) => x.name),
    Channel: ["In-app", "SMS", "Email"],
    Preference: ["Opt in", "Opt out"],
    Implants: [
      "None",
      ...s.settings.stock
        .filter((x) => x.category === "Implant" && x.locations.Theatre > 0)
        .map((x) => x.batch),
    ],
    "Item batch": s.settings.stock.map((x) => x.batch),
    "From store": s.settings.locations,
    "To store": s.settings.locations,
    "Debit account": accounts,
    "Credit account": accounts,
    Parent: ["Root", ...accounts],
    Category: ["Asset", "Liability", "Revenue", "Expense", "Equity"],
    "Consent decision": ["Granted", "Withdrawn"],
    "Consent scope": ["Communication", "Sharing", "Caregiver"],
    "Identifier type": ["ABHA", "Government ID", "Hospital ID"],
    Metric: match(u, "A")
      ? ["Beds", "Appointments", "Laboratory"]
      : ["Invoices", "Journal"],
    "Surviving UHID": s.rows
      .filter(
        (x) => x.module === 3 && x.status === "Registered" && x.id !== r.id,
      )
      .map((x) => x.id),
    Service: Object.keys(s.settings.fees),
    "Stock batch": s.settings.batches
      .filter((b) => !b.blocked)
      .map((b) => b.batch),
    Nurse: s.settings.nurses,
    Gender: ["Female", "Male", "Other"],
    Consent: ["Recorded"],
    "Appointment reminders": ["Yes", "No"],
    Priority: ["Routine", "Urgent", "Critical"],
    Acuity: ["Critical", "High", "Moderate", "Low"],
    Flag: ["Normal", "Abnormal", "Critical"],
    Modality: ["X-ray", "CT", "MRI", "Ultrasound"],
    Provider: doctorsFor(s, u)
      .filter((p) => p.status === "Active")
      .map((p) => p.name),
    Patient: s.rows
      .filter(
        (x) =>
          x.module === 3 &&
          x.status === "Registered" &&
          (!match(u, "G") || u.assigned.includes(x.patient)),
      )
      .map((x) => x.patient),
    Bed: s.beds.filter((b) => b.status === "Available").map((b) => b.id),
    Ward: [...new Set(s.beds.map((b) => b.ward))],
    Theatre: s.theatres,
    Vendor: s.settings.vendors,
    Medicine: [...new Set(s.settings.batches.map((b) => b.medicine))],
    Method: ["Cash", "UPI", "Card", "Bank transfer"],
    "Department name": s.settings.departments,
    Invoice: s.rows
      .filter(
        (x) =>
          x.module === 14 &&
          r.patient === x.patient &&
          ["Invoiced", "Part paid"].includes(x.status) &&
          x.data.Balance > 0,
      )
      .map((x) => x.id),
    Prescription: s.rows
      .filter((x) => x.module === 12 && x.patient === r.patient)
      .map((x) => x.id),
    Evidence: s.rows
      .filter(
        (x) =>
          x.module === 5 &&
          x.status === "Signed" &&
          x.data.Provider === r.data?.Provider,
      )
      .map((x) => x.id),
  };
  if (r.module === 12)
    opts.Batch = s.settings.batches
      .filter(
        (b) =>
          b.medicine === r.data.Medicine &&
          !b.blocked &&
          b.quantity > 0 &&
          b.expiry >= s.day,
      )
      .sort((a, b) => a.expiry.localeCompare(b.expiry))
      .map((b) => b.batch);
  return opts;
};
export const numeric = [
  "Weeks",
  "Reservation minutes",
  "Minutes",
  "Debit rupees",
  "Credit rupees",
  "Discount",
  "New price",
  "Return quantity",
  "Quantity",
  "Units supplied",
  "Age",
  "Received units",
  "Unit cost",
  "Amount",
  "Refund",
  "Deposit",
  "Coverage",
  "Estimate",
  "Limit",
  "Approved amount",
];
export const cash = [
  "Expected",
  "Variance",
  "Reduction",
  "Balance",
  "Total",
  "Paid",
  "Net",
  "Credit amount",
  "Debit amount",
  "Deposit paid",
  "Insurance",
  "Fees",
  "Adjustments",
  "Deductions",
];
export function canMarkNoShow(row, day, now = dayjs()) {
  return (
    row?.status === "Booked" &&
    !!row.data.Time &&
    row.data.Date + " " + row.data.Time + ":00" <
      day + " " + now.format("HH:mm:ss")
  );
}

export function transition(source, u, m, id, label, input = {}, dependent) {
  const s = structuredClone(source);
  const scoped = visible(s, u, m, dependent);
  const records = s.rows.filter((r) => scoped.some((x) => x.id === r.id));
  const old = id && records.find((x) => x.id === id);
  assert(!id || old);
  const a = actions.find(
    (x) =>
      x.module === m &&
      x.label === label &&
      x.from === (old?.status || "") &&
      match(u, x.by),
  );
  assert(a);
  if (label === "Mark no-show")
    assert(
      canMarkNoShow(old, s.day),
      "Wait until the appointment time has passed",
    );
  if (
    ["Issue token", "Call patient", "Start consultation"].includes(label) &&
    old?.billingId
  )
    assert(
      s.rows.some((b) => b.id === old.billingId && b.status === "Paid"),
      "Settle appointment charges at Billing before OPD",
    );
  const opts = choices(s, u, old || {});
  const values = {};
  for (const k of a.fields) {
    const v = z.string().trim().min(1).max(500).parse(input[k]);
    if (opts[k]) assert(opts[k].includes(v), "Select a valid " + k);
    if (k === "PIN code") assert(/^[1-9]\d{5}$/.test(v), "Check PIN code");
    if (k === "Last four digits")
      assert(/^\d{4}$/.test(v), "Enter last four digits only");
    if (k === "Mobile" || k === "Guardian mobile")
      assert(/^[6-9]\d{9}$/.test(v), "Enter a valid Indian mobile number");
    if (numeric.includes(k))
      assert(
        /^\d{1,8}$/.test(v) &&
          (+v > 0 || (k === "Age" && +v === 0)) &&
          (k !== "Age" || +v <= 125),
        "Invalid " + k,
      );
    if (["Date", "Expiry", "Follow-up date"].includes(k))
      assert(
        /^\d{4}-\d\d-\d\d$/.test(v) &&
          v >= s.day &&
          new Date(v).toISOString().startsWith(v),
        "Check " + k,
      );
    if (k === "Time")
      assert(/^([01]\d|2[0-3]):[0-5]\d$/.test(v), "Invalid time");
    values[k] = v;
  }
  const { rows, settings } = s;
  if (
    label === "Register patient" &&
    (input.Department || input["Preferred doctor"])
  ) {
    const doctors = doctorsFor(s, u).filter(
      (p) => p.status === "Active" && p.department === input.Department,
    );
    assert(
      doctors.length ||
        (!match(u, "Q") && s.settings.departments.includes(input.Department)),
      "Invalid department",
    );
    values.Department = input.Department;
    if (input["Preferred doctor"]) {
      const doctor = doctors.find((p) => p.name === input["Preferred doctor"]);
      assert(doctor, "Doctor outside the selected department");
      values["Preferred doctor"] = doctor.name;
      values.Speciality = doctor.speciality;
    }
  }
  if (label === "Register patient" && match(u, "Q"))
    assert(
      doctorsFor(s, u).some((p) => p.status === "Active"),
      "Active doctor assignment required",
    );
  if (label === "Register patient" && input.DOB) {
    const dob = dayjs(input.DOB);
    assert(
      dob.isValid() &&
        dob.format("YYYY-MM-DD") === input.DOB &&
        input.DOB <= s.day &&
        dayjs(s.day).diff(dob, "year") === Number(values.Age),
      "Check date of birth and age",
    );
    values.DOB = input.DOB;
    assert(
      !rows.some(
        (x) =>
          x.module === 3 &&
          x.data.DOB === values.DOB &&
          x.data["Full name"]?.toLowerCase() ===
            values["Full name"].toLowerCase(),
      ),
      "Matching name and date of birth. Select the existing patient.",
    );
  }
  if (label === "Register patient" && input["Reason for visit"])
    values["Reason for visit"] = z
      .string()
      .trim()
      .max(500)
      .parse(input["Reason for visit"]);
  if (values.Mobile)
    assert(
      !rows.some((x) => x.id !== id && x.data.Mobile === values.Mobile),
      "Mobile already registered. Search the registry first.",
    );
  let patient = old?.patient || values.Patient;
  if (m === 18) patient = u.own || dependent;
  if (label === "Emergency arrival")
    patient = add(s, 3, "Registered", null, {
      "Full name": values.Identity,
    }).id;
  const r =
    old && !a.spawn
      ? old
      : add(s, a.spawn || m, a.spawn ? first[a.spawn] : a.to, patient, {}, id);
  if (!old || a.spawn) r.owner = u.id;
  const d = r.data;
  const before = r.status;
  const previous = { ...d };
  Object.assign(d, values);
  if (label === "Request surgery") {
    const admission = rows.find(
      (x) =>
        x.module === 7 && x.patient === r.patient && x.status === "Admitted",
    );
    if (admission) r.visit = admission.id;
    d.Surgeon = u.name;
  }
  if (label === "Request admission") {
    d.admissionReason = values.Reason;
    d.Provider = old.data.Provider || u.name;
  }
  if (r.module === 4 && values.Provider) {
    const profile = doctorsFor(s, u).find((x) => x.name === values.Provider);
    assert(profile, "Doctor outside scope");
    Object.assign(d, {
      Department: profile.department,
      Speciality: profile.speciality,
      Channel: match(u, "Q")
        ? "Doctor PA"
        : match(u, "C")
          ? "Phone"
          : input.Channel === "Phone"
            ? "Phone"
            : "Walk-in",
      Type: input.Type === "Follow-up" ? "Follow-up" : "New visit",
      Fee:
        input.Type === "Follow-up" && profile.followFee !== ""
          ? (profile.followFee ?? profile.fee)
          : profile.fee,
    });
  }
  if (
    ["Book appointment", "Schedule follow-up", "Allocate slot"].includes(label)
  ) {
    assert(
      match(u, "QR") &&
        doctorsFor(s, u).some(
          (p) => p.name === d.Provider && p.status === "Active",
        ),
      "Active assigned PA required",
    );
    d.Channel = match(u, "Q") ? "Doctor PA" : "Front Desk";
    d["Booking source"] = match(u, "Q") ? "DOCTOR_PA" : "FRONT_DESK";
    d["Created by"] = u.id;
    d["Created role"] = u.roles.join(", ");
    d["Booked at"] = new Date().toISOString();
    d.Facility = s.facility;
    if (label === "Book appointment")
      d.Contact = ["Phone", "WhatsApp", "In-person", "Other"].includes(
        input.Contact,
      )
        ? input.Contact
        : "Phone";
    if (input.Previous && d.Type === "Follow-up") {
      assert(
        visible(source, u, 4).some(
          (x) => x.id === input.Previous && x.patient === r.patient,
        ),
        "Invalid previous appointment",
      );
      d.Previous = input.Previous;
    }
  }
  if (a.spawn && m !== 3) d.Provider = u.name;
  if (label === "Assess emergency") d.Provider = u.name;
  if (!a.spawn) r.status = a.to;
  const event = {
    id: r.id,
    module: r.module,
    label,
    actor: u.id,
    name: u.name,
    time: new Date().toISOString(),
    status: r.status,
  };
  const child = (mod, status, data) =>
    add(s, mod, status, r.patient, data, r.id);
  if (label === "Add external report") {
    assert(d.Provider === u.name, "Assigned doctor only");
    const field = z.string().trim().min(1).max(160);
    const report = z
      .object({
        kind: z.enum(["Lab test", "X-ray", "Other imaging"]),
        source: field,
        test: field,
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        findings: z.string().trim().max(4000),
        image: z
          .string()
          .max(819240)
          .regex(
            /^data:image\/(?:png;base64,iVBORw0KGgo|jpeg;base64,\/9j\/)[A-Za-z0-9+/]*={0,2}$/,
          )
          .optional(),
      })
      .parse(input);
    assert(
      dayjs(report.date).format("YYYY-MM-DD") === report.date &&
        report.date <= s.day,
      "Check the report date",
    );
    assert(
      report.findings || (report.kind !== "Lab test" && report.image),
      "Enter results or attach an imaging report",
    );
    const reports = (r.externalReports ??= []);
    assert(
      !reports.some((x) =>
        Object.keys({ ...report, image: report.image }).every(
          (k) => x[k] === report[k],
        ),
      ),
      "This report is already saved",
    );
    reports.unshift({ ...report, doctor: u.name, savedAt: event.time });
    values["External report"] = report.test;
  }
  const post = (debit, credit, amount, status = "Posted") => {
    assert(!s.closed, "Financial period closed");
    return child(16, status, {
      Date: s.day,
      "Cost centre": u.departments[0],
      Created: u.name,
      Debit: debit,
      Credit: credit,
      "Debit amount": amount,
      "Credit amount": amount,
      Source: r.id,
    });
  };
  function charge(item, amount) {
    if (s.central && m !== 12) {
      postCharge(
        s,
        u,
        r,
        {
          Consultation: d.Type === "Follow-up" ? "S2" : "S1",
          Surgery: "S14",
          Lab: "S4",
          Imaging: "S5",
        }[item],
        r.id + "/" + item,
      );
      return;
    }
    let bill = rows.find(
      (x) =>
        x.module === 14 && x.patient === r.patient && x.status === "Unbilled",
    );
    if (!bill) bill = child(14, "Unbilled", { Total: 0, Paid: 0, Balance: 0 });
    bill.data[item + " · " + r.id] =
      (bill.data[item + " · " + r.id] || 0) + amount;
    bill.data.Total += amount;
    bill.data.Balance += amount;
  }
  clinical(s, r, label, values, previous);
  if (label === "Transfer stock" || label === "Receive supplies") {
    const item = settings.stock.find((x) => x.batch === d["Item batch"]);
    const from = d["From store"],
      to = d["To store"],
      count = Number(d.Quantity);
    if (from) {
      assert(
        from !== to && item.locations[from] >= count,
        "Select different locations and check available stock",
      );
      item.locations[from] -= count;
    }
    item.locations[to] += count;
  }
  if (label === "Operative record" && d.Implants !== "None") {
    const item = settings.stock.find((x) => x.batch === d.Implants);
    assert(item?.locations.Theatre > 0, "Implant unavailable");
    item.locations.Theatre--;
    child(13, "Consumed", {
      "Item batch": d.Implants,
      Quantity: 1,
      "From store": "Theatre",
      Procedure: r.id,
    }).patient = null;
  }
  if (label === "Import analyzer result") {
    const result = settings.exampleResults.find(
      (x) => x.test.toLowerCase() === d.Test.toLowerCase(),
    );
    assert(
      result,
      "No analyzer fixture for this test. Enter the result manually.",
    );
    Object.assign(d, {
      Result: result.value,
      Units: result.unit,
      "Reference range": result.range,
    });
  }
  if (label === "Update reservation policy") {
    assert(+d["Reservation minutes"] <= 1440, "Maximum hold is one day");
    settings.policies.reservationMinutes = Number(d["Reservation minutes"]);
  }
  if (label === "Close shift") {
    assert(/^\d{1,8}$/.test(d["Declared cash"]), "Enter cash in whole rupees");
    const receipts = (s.receipts || []).filter(
      (x) => x.actor === u.id && x.method === "Cash" && !x.shift,
    );
    d.Expected = receipts.reduce((n, x) => n + x.amount, 0);
    d.Variance = Number(d["Declared cash"]) * 100 - d.Expected;
    for (const x of receipts) x.shift = r.id;
  }
  if (label === "Create follow-up")
    child(4, "Follow-up requested", {
      Type: "Follow-up",
      Provider: d.Provider,
      Date: d["Follow-up date"],
      Complaint: d.Reason,
    });
  if (label === "Confirm identity")
    Object.assign(rows.find((x) => x.id === r.patient).data, values);
  if (label === "Add account") {
    assert(
      !settings.accounts.some(
        (x) => x.code === d["Account code"] || x.name === d["Account name"],
      ),
      "Duplicate account",
    );
    settings.accounts.push({
      code: d["Account code"],
      name: d["Account name"],
      category: d.Category,
      parent: d.Parent,
      active: true,
    });
  }
  if (label === "Create journal")
    assert(
      !s.closed &&
        d["Debit account"] !== d["Credit account"] &&
        +d["Debit rupees"] === +d["Credit rupees"],
      "Choose different accounts and equal amounts in an open period",
    );
  if (label === "Approve journal") {
    assert(
      !s.closed && r.owner !== u.id,
      "Independent approval in open period required",
    );
    Object.assign(d, {
      Debit: d["Debit account"],
      Credit: d["Credit account"],
      "Debit amount": +d["Debit rupees"] * 100,
      "Credit amount": +d["Credit rupees"] * 100,
      Date: s.day,
      Source: r.id,
    });
  }
  if (label === "Request reversal")
    assert(!s.closed, "Financial period closed");
  if (label === "Approve reversal") {
    assert(r.history[0].actor !== u.id, "Independent approval required");
    post(d.Credit, d.Debit, d["Debit amount"]);
  }
  if (label === "Request discount")
    assert(
      d.Discount * 100 <= d.Balance && !d.Reduction,
      "Discount exceeds balance or already applied",
    );
  if (label === "Approve discount") {
    assert(r.history[0].actor !== u.id, "Independent approval required");
    d.Reduction = d.Discount * 100;
    d.Total -= d.Reduction;
    d.Balance -= d.Reduction;
  }
  if (label === "Repeat weekly schedule" || label === "Add provider schedule") {
    const n = Number(d.Weeks || 1);
    assert(n <= 52, "Use at most 52 weeks");
    for (let i = 0; i < n; i++) {
      const date = dayjs(d.Date).add(i, "week").format("YYYY-MM-DD");
      const calendar = settings.calendar;
      assert(
        minutes(d.Time) >= calendar.start &&
          minutes(d.Time) < calendar.end &&
          minutes(d.Time) % calendar.minutes === 0,
        "Choose a valid appointment time",
      );
      assert(
        !calendar.blocked.some(
          (x) =>
            x.provider === d.Provider &&
            x.day === date &&
            minutes(d.Time) >= x.start &&
            minutes(d.Time) < x.end,
        ),
        "Provider unavailable",
      );
      assert(
        !rows.some(
          (x) =>
            x !== r &&
            x.module === 21 &&
            x.status === "Scheduled" &&
            x.data.Provider === d.Provider &&
            x.data.Date === date &&
            x.data.Time === d.Time,
        ),
        "Session already scheduled",
      );
      if (i) child(21, "Scheduled", { ...d, Date: date });
    }
  }
  if (label === "Release expired hold") {
    assert(
      previous["Reserved until"] &&
        Date.parse(previous["Reserved until"]) <= Date.now(),
      "Reservation is still active",
    );
    s.beds.find((x) => x.id === d.Bed).status = "Available";
  }
  if (label === "Block provider time") {
    const start = minutes(d.Time),
      end = start + Number(d.Minutes);
    assert(
      end <= 1440 &&
        !rows.some(
          (x) =>
            x.module === 4 &&
            x.data.Provider === d.Provider &&
            x.data.Date === d.Date &&
            x.data.Time &&
            minutes(x.data.Time) >= start &&
            minutes(x.data.Time) < end &&
            x.status !== "Cancelled",
        ),
      "Invalid block or overlaps booking",
    );
    settings.calendar.blocked.push({
      provider: d.Provider,
      day: d.Date,
      start,
      end,
      reason: "Blocked",
    });
  }
  if (values.Time && r.module === 4) {
    assert(
      availability(s, d.Provider, d.Date, d.Time, r.id, u.id) === "Available",
      "Slot already occupied or unavailable",
    );
    s.holds = s.holds.filter((x) => x.owner !== u.id);

    const schedules = rows.filter(
      (x) =>
        x.module === 21 &&
        x.status === "Scheduled" &&
        x.data.Provider === d.Provider &&
        x.data.Date === d.Date,
    );
    assert(
      !schedules.length || schedules.some((x) => x.data.Time === d.Time),
      "Choose a configured session time",
    );
  }
  if (values.Time && ![4, 9].includes(m) && label !== "Block provider time") {
    const resource = d.Theatre || d.Room || d.Provider;
    assert(
      !rows.some(
        (x) =>
          x !== r &&
          x.module === r.module &&
          x.status !== "Cancelled" &&
          x.data.Date === d.Date &&
          x.data.Time === d.Time &&
          (x.data.Theatre || x.data.Room || x.data.Provider) === resource,
      ),
      "Slot already occupied",
    );
  }
  if (label === "Request ward medicine")
    child(12, "Signed", {
      ...values,
      Provider: d.Provider,
      Department: d.Ward,
    });
  if (label === "Admit") d.admittedOn = s.day + " " + event.time.slice(11, 16);
  if (label === "Complete discharge")
    d.dischargedOn = s.day + " " + event.time.slice(11, 16);
  if (label === "Check in") d["Checked in at"] = event.time;
  if (label === "Triage") d["Triage time"] = event.time;
  if (label === "Release report" && d.Flag === "Critical")
    d["Acknowledge by"] = new Date(
      Date.now() + settings.policies.criticalMinutes * 60000,
    ).toISOString();
  if (label === "Acknowledge report") d["Acknowledged at"] = event.time;
  if (label === "Issue token")
    d.Token =
      rows.filter(
        (x) => x.module === 4 && x.data.Date === d.Date && x.data.Token,
      ).length + 1;
  if (label === "Start consultation")
    assert(d.Provider === u.name, "Assigned provider only");
  if (label === "Start consultation") child(5, "Consulting", { ...d });
  if (label === "Sign encounter") {
    charge("Consultation", settings.fees.Consultation);
    const appt = rows.find((x) => x.id === r.parent && x.module === 4);
    if (appt) appt.status = "Completed";
  }
  if (label === "Sign operation") charge("Surgery", settings.fees.Surgery);
  if (label === "Release report" && !d.Version)
    charge(
      m === 10 ? "Lab" : "Imaging",
      m === 10 ? settings.fees.Lab : settings.fees.Imaging,
    );
  if (label === "Release report") d.Version = (d.Version || 0) + 1;
  if (label === "Verify result")
    assert(
      r.history.findLast((e) =>
        ["Enter result", "Import analyzer result"].includes(e.label),
      )?.actor !== u.id,
      "Independent verifier required",
    );
  if (values.Barcode || values["Accession ID"])
    assert(
      !rows.some(
        (x) =>
          x !== r &&
          (values.Barcode
            ? x.data.Barcode === values.Barcode
            : x.data["Accession ID"] === values["Accession ID"]),
      ),
      "Duplicate specimen identifier",
    );
  if (m === 7) {
    const bed = (key) => s.beds.find((b) => b.id === key);
    if (values.Bed)
      assert(
        !rows.some(
          (x) =>
            x !== r &&
            x.module === 7 &&
            x.patient === r.patient &&
            ["Reserved", "Admitted", "Cleared"].includes(x.status),
        ),
        "Already admitted or reserved",
      );
    if (
      !r.archivedOccupancy &&
      ["Transfer", "Complete discharge"].includes(label)
    ) {
      bed(previous.Bed).status = "Cleaning";
      bed(previous.Bed).housekeeping = "Pending cleaning";
      child(7, "Cleaning", { Bed: previous.Bed });
    }
    if (label === "Reserve bed") bed(d.Bed).status = "Reserved";
    if (["Admit", "Transfer"].includes(label))
      Object.assign(bed(d.Bed), { status: "Occupied", housekeeping: "In use" });
    if (label === "Complete cleaning")
      assert(
        bed(d.Bed)?.status === "Cleaning" && !activeBedRecord(s, d.Bed),
        "Bed is not awaiting cleaning",
      );
    if (["Complete cleaning", "Cancel reservation"].includes(label))
      Object.assign(bed(d.Bed), { status: "Available", housekeeping: "Ready" });
    if (label === "Admit") child(8, "Assigned", { Bed: d.Bed, Nurse: d.Nurse });
    if (["Transfer", "Complete discharge"].includes(label))
      for (const task of rows.filter(
        (x) => x.module === 8 && x.parent === id,
      )) {
        task.data.Bed = d.Bed;
        if (label === "Complete discharge") task.status = "Discharged";
      }
  }
  if (label === "Correct prescription")
    assert(
      r.owner === u.id && +d.Quantity > (d.Supplied || 0),
      "Only the prescribing doctor can correct the outstanding prescription",
    );
  if (label === "Dispense") {
    const batch = settings.batches.find((b) => b.batch === d.Batch);
    const n = +d["Units supplied"];
    assert(
      n <= free(s, batch) && n <= +d.Quantity - (d.Supplied || 0),
      "Exceeds remaining prescription or stock",
    );
    batch.quantity -= n;
    d.Supplied = (d.Supplied || 0) + n;
    if (d.Supplied < +d.Quantity) r.status = "Partial";
    charge(d.Medicine, n * batch.price);
  }
  if (label === "Approve purchase")
    assert(r.owner !== u.id, "Independent approval required");
  if (label === "Issue purchase order") {
    assert(
      /^\d{4}-\d{2}-\d{2}$/.test(d["Expected delivery"]) &&
        d["Expected delivery"] >= s.day &&
        Number.isFinite(Date.parse(d["Expected delivery"])),
      "Use YYYY-MM-DD for expected delivery",
    );
    d.PO = "PO-" + r.id;
    d.Ordered = s.day;
    d.Pending = +d.Quantity;
  }
  if (label === "Receive stock") {
    const received = +d["Received units"];
    assert(
      received <= +(d.Pending ?? d.Quantity),
      "Received units exceed pending quantity",
    );
    assert(
      !rows.some((x) => x.deliveries?.some((y) => y.grn === d.GRN)),
      "GRN already recorded",
    );
    d.Pending = +(d.Pending ?? d.Quantity) - received;
    if (d.Pending) r.status = "Ordered";
    (r.deliveries ??= []).push({
      grn: d.GRN,
      invoice: d["Supplier invoice"],
      quantity: received,
      batch: d.Batch,
      date: s.day,
      verifiedBy: u.name,
      amount: received * d["Unit cost"] * 100,
    });
    d.Received = (d.Received || 0) + received;
    const b = settings.batches.find((x) => x.batch === d.Batch);
    if (b) {
      assert(
        b.expiry === d.Expiry && b.medicine === d.Medicine,
        "Batch mismatch",
      );
      b.quantity += received;
      b.supplier = d.Vendor;
      b.cost = +d["Unit cost"] * 100;
    } else
      settings.batches.push({
        medicine: d.Medicine,
        batch: d.Batch,
        expiry: d.Expiry,
        quantity: received,
        supplier: d.Vendor,
        cost: +d["Unit cost"] * 100,
        price: settings.batches.find((x) => x.medicine === d.Medicine).price,
        reorder: 5,
      });
    post(
      "Inventory",
      "Vendor payable",
      received * d["Unit cost"] * 100,
      "Payable",
    );
  }
  if (label === "Submit close") {
    assert(
      !rows.some(
        (x) =>
          x !== r &&
          x.module === 16 &&
          [
            "Posted",
            "Payable",
            "Draft",
            "Reversal pending",
            "Pending close",
            "Closed",
            "Reopen requested",
          ].includes(x.status),
      ),
      "Reconcile outstanding entries before closing",
    );
    d.Period = s.day.slice(0, 7);
  }
  if (label === "Close period" || label === "Reopen period") {
    assert(r.history[0]?.actor !== u.id, "Independent approval required");
    if (label === "Close period")
      assert(
        !rows.some(
          (x) =>
            x.module === 16 &&
            ["Posted", "Payable", "Draft", "Reversal pending"].includes(
              x.status,
            ),
        ),
        "Pending reconciliation",
      );
    s.closed = label === "Close period";
  }
  if (label === "Pay vendor") post("Vendor payable", "Bank", d["Debit amount"]);
  if (label === "Apply deposit" || label === "Collect payment") {
    const amount = 100 * Number(values.Amount || values.Deposit);
    assert(amount <= d.Balance, "Amount exceeds balance");
    d.Balance -= amount;
    d.Paid += amount;
    if (values.Deposit) d["Deposit paid"] = (d["Deposit paid"] || 0) + amount;
    else if (d.Balance) r.status = "Part paid";
    d.Receipt = "RC-" + ++s.seq;
    s.receipts ??= [];
    s.receipts.unshift({
      id: d.Receipt,
      invoice: r.id,
      patient: r.patient,
      actor: u.id,
      amount,
      method: d.Method,
      date: s.day,
    });
    post(d.Method, values.Deposit ? "Deposits" : "Patient receivable", amount);
  }
  if (label === "Generate invoice") {
    post("Patient receivable", "Services", d.Total);
    if (d["Deposit paid"])
      post("Deposits", "Patient receivable", d["Deposit paid"]);
    if (!d.Balance) r.status = "Paid";
  }
  if (label === "Request refund")
    assert(d.Refund * 100 <= d.Paid, "Refund exceeds collection");
  if (label === "Approve refund") {
    d.Paid -= d.Refund * 100;
    post("Refunds", d.Method, d.Refund * 100);
  }
  if (label === "Approve claim")
    assert(
      +d["Approved amount"] <= Math.min(+d.Limit, +d.Coverage, +d.Estimate),
      "Exceeds authorized cover",
    );
  if (label === "Settle claim") {
    const bill = rows.find((x) => x.id === d.Invoice);
    const amount = d["Approved amount"] * 100;
    assert(amount <= bill.data.Balance, "Exceeds invoice balance");
    bill.data.Balance -= amount;
    bill.data.Insurance = (bill.data.Insurance || 0) + amount;
    if (!bill.data.Balance) bill.status = "Paid";
    post("Bank", "Patient receivable", amount);
  }
  if (label === "Calculate fees") {
    const c = settings.contracts[0];
    Object.assign(d, {
      Fees: c.fees,
      Adjustments: c.adjustments,
      Deductions: c.deductions,
      Net: c.fees + c.adjustments - c.deductions,
    });
  }
  if (label === "Second approval") {
    assert(
      r.history.find((x) => x.label === "Finance approval").actor !== u.id,
      "Independent second approval required",
    );
    post("Professional fees", "Clinician payable", d.Net);
  }
  if (label === "Simulate payout") post("Clinician payable", "Bank", d.Net);
  if (label === "Request callback")
    child(4, "Callback", { Message: d.Message });
  if (label === "Record callback") {
    const request = rows.find((x) => x.id === r.parent);
    request.status = "Completed";
    request.data.Response = d.Response;
  }
  if (label === "Quarantine batch" || label === "Release batch")
    settings.batches.find((b) => b.batch === d["Stock batch"]).blocked =
      label === "Quarantine batch";
  if (label === "Add vendor") {
    assert(
      !settings.vendors.includes(d["Vendor name"]),
      "Vendor already exists",
    );
    settings.vendors.push(d["Vendor name"]);
  }
  if (label === "Change service price")
    settings.fees[d.Service] = Number(d["New price"]) * 100;
  if (label === "Return unused units") {
    const n = Number(d["Return quantity"]);
    assert(
      n <= +d["Units supplied"],
      "Only units from the final batch may be returned",
    );
    const b = settings.batches.find((x) => x.batch === d.Batch);
    const bill = rows.find(
      (x) =>
        x.module === 14 &&
        x.status === "Unbilled" &&
        x.patient === r.patient &&
        x.data[d.Medicine + " · " + id],
    );
    assert(
      bill && bill.data.Balance >= n * b.price,
      "Issued or prepaid invoice requires a separate refund review",
    );
    b.quarantined = (b.quarantined || 0) + n;
    bill.data[d.Medicine + " · " + id] -= n * b.price;
    bill.data.Balance -= n * b.price;
    bill.data.Total -= n * b.price;
  }
  if (label === "Approve merge") {
    assert(r.history[0].actor !== u.id, "Independent reviewer required");
    assert(
      rows.some(
        (x) => x.id === d["Surviving UHID"] && x.status === "Registered",
      ),
      "Select an active survivor",
    );
    assert(
      r.owner && !rows.some((x) => x !== r && x.patient === r.id),
      "Only unlinked registrations can be merged here. Linked records require manual review.",
    );
  }
  if (label === "Add department") {
    assert(
      !settings.departments.some(
        (x) => x.toLowerCase() === d.Department.toLowerCase(),
      ),
      "Department exists",
    );
    settings.departments.push(d.Department);
  }
  event.eventId =
    "EV-" + s.facility + "-" + event.time + "-" + r.id + "-" + s.events.length;
  event.role = u.roles.join(", ");
  event.facility = s.facility;
  event.reason = values.Reason;
  event.status = r.status;
  r.history.unshift({ ...event, values, previous, before });
  s.events.unshift(event);
  for (const linked of rows.filter(
    (x) => x.parent === r.id && !source.rows.some((prev) => prev.id === x.id),
  ))
    s.events.splice(1, 0, {
      ...event,
      label: "New " + linked.status.toLowerCase() + " record",
      id: linked.id,
      module: linked.module,
    });

  return s;
}
