import { can } from "../billing/access.js";
export const names = [
  null,
  null,
  null,
  "Patient Management",
  "Booking Management",
  "OPD & EMR",
  "Emergency",
  "Admissions & beds",
  "Nursing",
  "Surgery & OT",
  "Laboratory",
  "Radiology",
  "Pharmacy",
  "Procurement",
  "Billing",
  "Insurance",
  "Finance",
  "Settlement",
  "Patient portal",
  "Reports",
  "AI assistant",
  "Administration",
];
export const roles = {
  A: "HOSPITAL_ADMIN",
  Q: "DOCTOR_PA",
  D: "DOCTOR",
  N: "NURSE",
  R: "RECEPTIONIST",
  C: "CALL_CENTRE",
  P: "PHARMACIST",
  S: "STOREKEEPER",
  L: "LAB_TECHNICIAN",
  V: "LAB_VERIFIER",
  T: "RADIOLOGY_TECHNICIAN",
  X: "RADIOLOGIST",
  F: "ACCOUNTANT",
  B: "CASHIER",
  M: "BED_MANAGER",
  G: "SURGEON",
  H: "ANAESTHESIOLOGIST",
  O: "OT_STAFF",
  U: "AUDITOR",
  Y: "SYSTEM_ADMIN",
  I: "PATIENT",
  K: "CAREGIVER",
};
export const readers = {
  3: "ARCDNGQ",
  4: "ARCDNQ",
  5: "DG",
  6: "RNDM",
  7: "AMNDG",
  8: "ND",
  9: "GHOD",
  10: "LVD",
  11: "TXD",
  12: "PD",
  13: "SAPF",
  14: "BF",
  15: "FB",
  16: "FUA",
  17: "FA",
  18: "IK",
  19: "AFU",
  20: "A",
  21: "AYU",
};
export const match = (u, keys) =>
  [...keys].some((k) => u.roles.includes(roles[k]));
export const allowed = (u, m) =>
  !!u &&
  u.status === "Active" &&
  (m !== 14 || u.accounts === undefined || can(u, "view")) &&
  match(u, readers[m] || "");
export const modulesFor = (u) =>
  Object.keys(readers)
    .map(Number)
    .filter((m) => allowed(u, m));
export const mapping = {
  patients: 3,
  appointments: 4,
  queue: 4,
  waitlist: 4,
  communication: 4,
  encounters: 5,
  orders: 5,
  followups: 5,
  operations: 6,
  beds: 7,
  admissions: 7,
  ward: 8,
  vitals: 8,
  nursing: 8,
  medication: 8,
  shift: 8,
  surgery: 9,
  anaesthesia: 9,
  ot: 9,
  lab: 10,
  imaging: 11,
  prescriptions: 12,
  pharmacy: 12,
  inventory: 13,
  procurement: 13,
  billing: 14,
  receipts: 14,
  deposits: 14,
  cash: 14,
  finance: 16,
  ledger: 16,
  payable: 16,
  receivable: 16,
  remuneration: 17,
  patientPortal: 18,
  reports: 19,
  departments: 21,
  staff: 21,
  facilities: 21,
};
export const actions = [];
function step(module, from, label, by, to, fields = "", spawn = 0) {
  actions.push({
    module,
    from,
    label,
    by,
    to,
    fields: fields ? fields.split("|") : [],
    spawn,
  });
}
step(
  3,
  "",
  "Register patient",
  "R",
  "Registered",
  "Full name|Mobile|Age|Gender|Address|Emergency contact|Appointment reminders",
);
step(
  3,
  "Registered",
  "Update contact",
  "R",
  "Registered",
  "Mobile|Address|Reason",
);
step(
  3,
  "Registered",
  "Book appointment",
  "Q",
  "",
  "Provider|Date|Time|Complaint|Duration",
  4,
);
step(
  4,
  "",
  "Book appointment",
  "Q",
  "Booked",
  "Patient|Provider|Date|Time|Complaint|Duration",
);
step(
  4,
  "",
  "Add to waitlist",
  "C",
  "Waiting",
  "Patient|Provider|Date|Complaint",
);
step(4, "Waiting", "Allocate slot", "Q", "Booked", "Date|Time");
step(4, "Booked", "Reschedule", "RC", "Booked", "Date|Time|Reason");
step(4, "Booked", "Cancel booking", "RC", "Cancelled", "Reason");
step(4, "Booked", "Check in", "R", "Checked in");
step(4, "Checked in", "Issue token", "R", "In queue");
step(4, "In queue", "Start consultation", "D", "In consultation", "History");
step(4, "Ready", "Start consultation", "D", "In consultation", "History");
step(
  5,
  "Consulting",
  "Document assessment",
  "D",
  "Assessed",
  "Examination|Diagnosis|Plan",
);
step(5, "Assessed", "Add external report", "D", "Assessed");
for (const [m, from] of [
  [5, "Assessed"],
  [6, "Assessed"],
]) {
  step(
    m,
    from,
    "Order laboratory test",
    "D",
    "",
    "Test|Priority|Indication",
    10,
  );
  step(m, from, "Order imaging", "D", "", "Modality|Region|Indication", 11);
  step(
    m,
    from,
    "Sign prescription",
    "D",
    "",
    "Medicine|Quantity|Instructions|Allergy review",
    12,
  );
  step(m, from, "Request admission", "D", "", "Reason|Ward", 7);
  step(m, from, "Sign encounter", "D", "Signed", "Summary|Follow up");
}
step(5, "Signed", "Add signed addendum", "D", "Signed", "Reason|Addendum");
step(
  6,
  "",
  "Emergency arrival",
  "RN",
  "Awaiting triage",
  "Identity|Complaint|Arrival mode",
);
step(6, "Awaiting triage", "Triage", "N", "Triaged", "Acuity|Vitals|Allergies");
step(
  6,
  "Triaged",
  "Assess emergency",
  "D",
  "Assessed",
  "History|Diagnosis|Intervention",
);
step(7, "Requested", "Reserve bed", "M", "Reserved", "Bed");
step(7, "Reserved", "Cancel reservation", "M", "Cancelled", "Reason");
step(7, "Reserved", "Admit", "M", "Admitted", "Nurse");
step(
  7,
  "Admitted",
  "Record ward service",
  "MN",
  "Admitted",
  "Ward service|Quantity|Service reference",
);
step(
  7,
  "Admitted",
  "Complete hospital visit",
  "D",
  "Admitted",
  "Visit reference|Notes",
);
step(
  7,
  "Admitted",
  "Request ward medicine",
  "MN",
  "Admitted",
  "Medicine|Quantity|Instructions|Prescription reference",
);
step(
  7,
  "Cleared",
  "Authorize discharge exception",
  "A",
  "Cleared",
  "Reason|Approval reference",
);
step(7, "Admitted", "Post occupancy", "M", "Admitted", "Review");
step(7, "Cleared", "Finalize ward charges", "M", "Cleared", "Review");
step(7, "Admitted", "Transfer", "M", "Admitted", "Bed|Reason");
step(7, "Admitted", "Approve discharge", "D", "Cleared", "Summary");
step(
  7,
  "Cleared",
  "Complete discharge",
  "M",
  "Discharged",
  "Checklist|Billing handoff",
);
step(7, "Cleaning", "Complete cleaning", "MA", "Available", "Checklist");
step(
  8,
  "Assigned",
  "Nursing assessment",
  "N",
  "Under care",
  "Vitals|Risk|Care plan",
);
step(8, "Under care", "Record observations", "N", "Under care", "Vitals|Notes");
step(
  8,
  "Under care",
  "Administer medication",
  "N",
  "Under care",
  "Prescription|Dose slot|Verification|Response",
);
step(
  8,
  "Under care",
  "Shift handover",
  "N",
  "Under care",
  "Pending tasks|Notes",
);
step(
  9,
  "",
  "Request surgery",
  "G",
  "Requested",
  "Patient|Procedure|Indication|Priority",
);
step(9, "Requested", "Clinical clearance", "G", "Cleared", "Assessment");
step(9, "Cleared", "Record consent", "G", "Consented", "Consent");
step(
  9,
  "Consented",
  "Pre-anaesthetic assessment",
  "H",
  "Reviewed",
  "Risk|Plan",
);
step(
  9,
  "Reviewed",
  "Schedule theatre",
  "O",
  "Scheduled",
  "Theatre|Date|Time|Minutes",
);
step(9, "Scheduled", "Readiness check", "O", "Ready", "Checklist");
step(9, "Ready", "Time out", "G", "Operating", "Verification");
step(
  9,
  "Operating",
  "Operative record",
  "G",
  "Recovery",
  "Findings|Implants|Notes",
);
step(9, "Recovery", "Recovery assessment", "H", "Stable", "Vitals|Assessment");
step(9, "Stable", "Sign operation", "G", "Signed", "Summary");
step(10, "Ordered", "Collect specimen", "L", "Collected", "Specimen|Barcode");
step(10, "Collected", "Reject specimen", "L", "Ordered", "Reason");
step(10, "Collected", "Accession", "L", "Accessioned", "Accession ID");
step(10, "Accessioned", "Process specimen", "L", "Processed", "Analyzer");
step(
  10,
  "Processed",
  "Enter result",
  "L",
  "Entered",
  "Result|Units|Reference range|Flag",
);
step(10, "Entered", "Verify result", "V", "Verified", "Review");
step(10, "Verified", "Release report", "V", "Released", "Impression");
step(10, "Released", "Request correction", "V", "Processed", "Reason");
step(11, "Ordered", "Schedule scan", "T", "Scheduled", "Date|Time|Room");
step(11, "Scheduled", "Safety screening", "T", "Screened", "Checklist");
step(11, "Screened", "Complete study", "T", "Acquired", "Study ID|Notes");
step(11, "Acquired", "Sign report", "X", "Signed", "Findings|Impression|Flag");
step(11, "Signed", "Release report", "X", "Released", "Review");
for (const m of [10, 11])
  step(m, "Released", "Acknowledge report", "D", "Acknowledged", "Notes");
step(
  12,
  "Correction requested",
  "Correct prescription",
  "D",
  "Signed",
  "Quantity|Instructions",
);
for (const status of ["Signed", "Partial"])
  step(12, status, "Dispense", "P", "Dispensed", "Batch|Units supplied");
step(13, "", "Raise requisition", "S", "Requested", "Medicine|Quantity|Reason");
step(13, "Requested", "Approve purchase", "A", "Approved", "Review");
step(
  13,
  "Approved",
  "Issue purchase order",
  "S",
  "Ordered",
  "Vendor|Unit cost|Expected delivery",
);
step(
  13,
  "Ordered",
  "Receive stock",
  "S",
  "Received",
  "Batch|Expiry|GRN|Received units|Supplier invoice|Delivery check",
);
step(14, "Unbilled", "Apply deposit", "B", "Unbilled", "Deposit|Method");
step(14, "Unbilled", "Generate invoice", "B", "Invoiced");
for (const s of ["Invoiced", "Part paid"])
  step(14, s, "Collect payment", "B", "Paid", "Amount|Method");
step(14, "Paid", "Request refund", "B", "Refund requested", "Reason|Refund");
step(14, "Refund requested", "Approve refund", "F", "Refunded", "Review");
step(15, "", "Verify policy", "B", "Verified", "Patient|Insurer|Policy|Expiry");
step(15, "Verified", "Check eligibility", "B", "Eligible", "Coverage");
step(15, "Eligible", "Request authorization", "B", "Pending", "Estimate");
step(15, "Pending", "Authorize", "F", "Authorized", "Limit");
step(15, "Authorized", "Prepare claim", "B", "Draft", "Invoice|Documents");
step(15, "Draft", "Submit claim", "B", "Submitted", "Reference");
step(15, "Submitted", "Deny", "F", "Denied", "Reason");
step(15, "Denied", "Appeal", "B", "Submitted", "Appeal documents");
step(15, "Submitted", "Approve claim", "F", "Approved", "Approved amount");
step(15, "Approved", "Settle claim", "F", "Settled", "Reference");
step(16, "Posted", "Reconcile", "F", "Reconciled", "Bank reference");
step(16, "Payable", "Pay vendor", "F", "Posted", "Reference");
step(17, "Contract", "Approve contract", "A", "Approved", "Period");
step(17, "Approved", "Calculate fees", "F", "Calculated", "Evidence");
step(17, "Calculated", "Compliance check", "F", "Compliant", "Review");
step(17, "Compliant", "Finance approval", "F", "Reviewed", "Review");
step(17, "Reviewed", "Second approval", "A", "Payable", "Review");
step(17, "Payable", "Simulate payout", "F", "Paid", "Reference");
step(18, "", "Request callback", "IK", "Requested", "Message");
step(4, "Callback", "Record callback", "C", "Completed", "Response");
step(21, "", "Add department", "AY", "Active", "Department");
step(
  21,
  "",
  "Add provider schedule",
  "AY",
  "Scheduled",
  "Department name|Provider|Date|Time",
);
export const first = {
  4: "Booked",
  7: "Requested",
  10: "Ordered",
  11: "Ordered",
  12: "Signed",
};

step(16, "", "Submit close", "F", "Pending close", "Checklist");
step(16, "Pending close", "Close period", "A", "Closed", "Review");
step(16, "Closed", "Request reopening", "F", "Reopen requested", "Reason");
step(16, "Reopen requested", "Reopen period", "A", "Reopened", "Review");

step(4, "Booked", "Mark no-show", "R", "No-show", "Reason");
step(6, "Assessed", "Transfer out", "D", "Transferred", "Destination|Summary");
step(8, "Under care", "Complete task", "N", "Under care", "Task|Outcome");
step(9, "Scheduled", "Postpone surgery", "O", "Reviewed", "Reason");
step(10, "Acknowledged", "Request correction", "V", "Processed", "Reason");
step(11, "Released", "Add report addendum", "X", "Released", "Reason|Addendum");
step(
  12,
  "Dispensed",
  "Return unused units",
  "P",
  "Returned",
  "Return quantity|Reason",
);
step(13, "Requested", "Reject purchase", "A", "Rejected", "Reason");
step(13, "", "Quarantine batch", "S", "Quarantined", "Stock batch|Reason");
step(13, "Quarantined", "Release batch", "A", "Available", "Review");
step(14, "Refund requested", "Reject refund", "F", "Paid", "Reason");
step(15, "Pending", "Deny authorization", "F", "Rejected", "Reason");
step(21, "", "Add vendor", "A", "Active", "Vendor name");
step(21, "", "Change service price", "A", "Active", "Service|New price|Reason");

step(
  3,
  "Registered",
  "Correct demographics",
  "R",
  "Registered",
  "Full name|Age|Gender|Reason",
);
step(
  3,
  "Registered",
  "Record document",
  "R",
  "Registered",
  "Document type|Reference|Consent",
);
step(
  3,
  "Registered",
  "Request merge",
  "R",
  "Merge requested",
  "Surviving UHID|Reason",
);
step(3, "Merge requested", "Reject merge", "A", "Registered", "Review");
step(3, "Merge requested", "Approve merge", "A", "Merged", "Review");
step(19, "", "Review report", "AF", "Reviewed", "Metric|Scope|Notes");
step(20, "", "Review summary", "A", "Reviewed", "Metric|Question|Notes");

for (const a of actions)
  if (
    [
      "Safety screening",
      "Readiness check",
      "Time out",
      "Complete discharge",
      "Administer medication",
      "Sign prescription",
    ].includes(a.label)
  )
    a.fields.push("Safety checks");
step(
  3,
  "Registered",
  "Guardian details",
  "R",
  "Registered",
  "Guardian|Relationship|Guardian mobile|Authorization",
);
step(
  3,
  "Registered",
  "Update consent",
  "R",
  "Registered",
  "Consent scope|Consent decision|Reason",
);
step(
  3,
  "Registered",
  "Add identification",
  "R",
  "Registered",
  "Identifier type|Last four digits|City|State|PIN code|Language",
);
step(4, "In queue", "Call patient", "Q", "Ready");
step(
  6,
  "Triaged",
  "Confirm identity",
  "R",
  "Triaged",
  "Full name|Mobile|Age|Gender",
);
step(9, "Reviewed", "Cancel operation", "G", "Cancelled", "Reason");
step(
  16,
  "",
  "Create journal",
  "F",
  "Draft",
  "Debit account|Credit account|Debit rupees|Credit rupees|Cost centre|Description",
);
step(16, "Draft", "Approve journal", "A", "Posted", "Review");
step(16, "Reconciled", "Request reversal", "F", "Reversal pending", "Reason");
step(16, "Reversal pending", "Approve reversal", "A", "Reversed", "Review");
step(
  16,
  "",
  "Add account",
  "F",
  "Active",
  "Account name|Account code|Category|Parent",
);
step(
  14,
  "Unbilled",
  "Request discount",
  "B",
  "Discount pending",
  "Discount|Reason",
);
step(14, "Discount pending", "Approve discount", "F", "Unbilled", "Review");
step(14, "Discount pending", "Reject discount", "F", "Unbilled", "Review");
step(
  21,
  "",
  "Block provider time",
  "AY",
  "Blocked",
  "Provider|Date|Time|Minutes|Reason",
);

step(
  13,
  "",
  "Transfer stock",
  "S",
  "Transferred",
  "Item batch|From store|To store|Quantity|Reason",
);
step(
  13,
  "",
  "Receive supplies",
  "S",
  "Received",
  "Item batch|To store|Quantity|Delivery note",
);
step(
  8,
  "Under care",
  "Schedule dose",
  "N",
  "Under care",
  "Prescription|Dose slot|Instructions",
);
step(
  5,
  "Consulting",
  "Clinical history",
  "D",
  "Consulting",
  "Presenting complaint|Medical history|Family history|Allergies|Current medication",
);
step(
  5,
  "Assessed",
  "Create follow-up",
  "D",
  "Assessed",
  "Follow-up date|Reason",
);
step(
  10,
  "Processed",
  "Import analyzer result",
  "L",
  "Entered",
  "Sample reference|Flag",
);
step(
  11,
  "Acknowledged",
  "Add report addendum",
  "X",
  "Acknowledged",
  "Reason|Addendum",
);
step(
  14,
  "",
  "Close shift",
  "B",
  "Shift closed",
  "Declared cash|Reconciliation notes",
);
step(
  15,
  "Submitted",
  "Record TPA query",
  "B",
  "Query received",
  "Reference|Message",
);
step(
  15,
  "Query received",
  "Respond to query",
  "B",
  "Submitted",
  "Response|Documents",
);
step(17, "Paid", "Issue statement", "F", "Statement issued", "Reference");
step(
  21,
  "",
  "Review access",
  "AYU",
  "Reviewed",
  "Review period|Findings|Follow-up owner",
);
step(
  21,
  "",
  "Update reservation policy",
  "AY",
  "Active",
  "Reservation minutes|Reason",
);
step(
  21,
  "",
  "Log backup evidence",
  "Y",
  "Recorded",
  "Reference|Checksum|Storage location",
);
step(
  21,
  "Recorded",
  "Verify recovery",
  "Y",
  "Verified",
  "Recovery result|Review",
);
step(21, "", "Open downtime", "AY", "Downtime", "Affected service|Reason");
step(21, "Downtime", "Restore service", "AY", "Restored", "Resolution|Review");

step(
  21,
  "",
  "Repeat weekly schedule",
  "AY",
  "Scheduled",
  "Department name|Provider|Date|Time|Weeks",
);
step(
  7,
  "Cleaning",
  "Assign housekeeping",
  "M",
  "Cleaning",
  "Attendant|Priority",
);
step(7, "Reserved", "Release expired hold", "M", "Cancelled", "Reason");
step(
  17,
  "Contract",
  "Record compliance exception",
  "AF",
  "Exception",
  "Reason|Evidence reference",
);
step(17, "Exception", "Resolve exception", "A", "Contract", "Review");
step(
  18,
  "",
  "Change communication preference",
  "I",
  "Updated",
  "Channel|Preference",
);

for (const a of actions) {
  if (a.label === "Book appointment") a.by = "QR";
  if (a.module === 3 && a.label === "Register patient") a.by = "RAQC";
  if (
    [3, 4].includes(a.module) &&
    ["Reschedule", "Cancel booking", "Add to waitlist"].includes(a.label)
  )
    a.by = "RCAQ";
  if (
    a.module === 4 &&
    ["Check in", "Issue token", "Mark no-show"].includes(a.label)
  )
    a.by = "RA";
}

step(
  4,
  "Follow-up requested",
  "Schedule follow-up",
  "Q",
  "Booked",
  "Date|Time",
);

export const activeBedRecord = (s, id) =>
  s.rows.find(
    (r) =>
      r.module === 7 &&
      r.data.Bed === id &&
      ["Reserved", "Admitted", "Cleared"].includes(r.status),
  );
