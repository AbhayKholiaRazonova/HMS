export const charts = {
  patients: [
    ["Patient visits", "area", "trend", "patients"],
    ["New vs returning", "bar", "trend", "patients:New", "patients:Returning"],
    ["Age groups", "donut", "age", "patients"],
    ["Gender", "pie", "gender", "patients"],
    ["Patient load", "horizontal", "department", "patients"],
  ],
  encounters: [
    ["Weekly OPD visits", "bar", "date", "weekly"],
    ["Consultations", "donut", "status", "encounters"],
    ["OPD and admissions", "bar", "trend", "encounters", "admissions:Admitted"],
    ["OPD activity", "area", "trend", "encounters"],
  ],
  admissions: [
    [
      "Admissions and discharges",
      "line",
      "trend",
      "admissions:Admitted",
      "admissions:Discharged",
    ],
    ["Ward load", "bar", "ward", "admissions"],
  ],
  beds: [
    ["Bed occupancy", "donut", "status", "beds"],
    ["Ward occupancy", "stack", "ward", "beds:Occupied", "beds:Available"],
  ],
  appointments: [
    ["Appointment status", "donut", "status", "appointments"],
    ["Booking source", "donut", "channel", "appointments"],
    ["Appointments by doctor", "horizontal", "doctor", "appointments"],
    ["Booking trend", "line", "trend", "appointments"],
    ["Appointments by department", "horizontal", "department", "appointments"],
  ],
  emergencyCases: [
    ["Emergency acuity", "donut", "acuity", "emergencyCases"],
    ["Emergency arrivals", "line", "trend", "emergencyCases"],
  ],
  surgeries: [
    ["Theatre use · minutes", "bar", "theatre", "surgeries:!Cancelled:minutes"],
    ["Surgery status", "donut", "status", "surgeries"],
    ["Procedure mix", "horizontal", "procedure", "surgeries"],
  ],
  theatres: [["Theatre availability", "donut", "status", "theatres"]],
  labOrders: [
    ["Laboratory workflow", "donut", "status", "labOrders"],
    ["Turnaround · min", "line", "trend", "labOrders::~minutes"],
    ["Test volume", "bar", "department", "labOrders"],
    [
      "Released vs pending",
      "stack",
      "trend",
      "labOrders:Released",
      "labOrders:!Released,Rejected",
    ],
  ],
  imagingOrders: [
    ["Modality use", "bar", "modality", "imagingOrders"],
    ["Imaging status", "donut", "status", "imagingOrders"],
  ],
  prescriptions: [
    ["Dispensing trend", "area", "trend", "prescriptions:Dispensed"],
    ["Prescription status", "donut", "status", "prescriptions"],
  ],
  medicines: [["Medicine availability", "donut", "status", "medicines"]],
  inventory: [
    ["Stock categories", "pie", "category", "inventory"],
    ["Stock levels", "bar", "status", "inventory"],
  ],
  purchaseOrders: [["Procurement trend", "line", "trend", "purchaseOrders"]],
  payments: [
    ["Revenue collected", "area", "trend", "payments::amount"],
    ["Payment methods", "donut", "method", "payments::amount"],
    ["Monthly revenue", "bar", "month", "payments::amount"],
    ["Revenue by department", "horizontal", "department", "payments::amount"],
    [
      "Collections vs outstanding",
      "bar",
      "trend",
      "payments::amount",
      "invoices::outstanding",
    ],
  ],
  insuranceClaims: [
    ["Claim decisions", "donut", "status", "insuranceClaims"],
    ["Settlements", "line", "trend", "insuranceClaims:Settled:amount"],
    ["Claim amount by payer", "bar", "payer", "insuranceClaims::amount"],
    ["Claim aging", "bar", "aging", "insuranceClaims:!Settled:amount"],
  ],
  finance: [
    [
      "Revenue vs expenses",
      "bar",
      "trend",
      "payments::amount",
      "finance::expense",
    ],
    ["Cash flow", "line", "trend", "payments::amount", "finance::expense"],
    ["Expense categories", "pie", "category", "finance::expense"],
    ["Payables aging", "bar", "aging", "finance::payable"],
    ["Receivables aging", "bar", "aging", "invoices::outstanding"],
  ],
  nursingTasks: [
    ["Task progress", "donut", "status", "nursingTasks"],
    ["Nursing schedule", "bar", "task", "nursingTasks"],
  ],
  labResults: [
    ["Verification time · min", "line", "trend", "labResults::~minutes"],
    ["Report status", "donut", "status", "labResults"],
  ],
  imagingReports: [
    ["Reporting time · min", "line", "trend", "imagingReports::~minutes"],
    ["Reporting volume", "bar", "modality", "imagingReports"],
  ],
  anaesthesiaAssessments: [
    ["Assessment status", "donut", "status", "anaesthesiaAssessments"],
    ["Risk levels", "bar", "risk", "anaesthesiaAssessments"],
  ],
  auditEvents: [
    ["Access activity", "area", "trend", "auditEvents"],
    ["Review categories", "donut", "category", "auditEvents"],
    [
      "Login outcomes",
      "bar",
      "trend",
      "auditEvents:Success",
      "auditEvents:Failed",
    ],
  ],
  invoices: [
    [
      "Bills and balance",
      "bar",
      "trend",
      "invoices::billed",
      "invoices::outstanding",
    ],
  ],
  doctors: [["Medical staff", "bar", "status", "doctors"]],
};
export const sections = {
  Overview: ["patients", "appointments", "beds"],
  Patients: ["patients", "encounters", "admissions"],
  Capacity: ["beds", "doctors", "appointments"],
  "Emergency & OT": ["emergencyCases", "surgeries", "theatres"],
  Diagnostics: ["labOrders", "imagingOrders"],
  Supplies: ["prescriptions", "medicines", "inventory", "purchaseOrders"],
  Insurance: ["insuranceClaims"],

  Alerts: ["criticalAlerts", "recentActivities", "systemHealth"],
};
export const extra = {
  patients: [["Registered patients", "registry"]],
  encounters: [
    ["Last week", "weekly"],
    ["Last 30 days", "monthly"],
    ["Mean wait · min", "encounters::~wait"],
  ],
  admissions: [["Mean stay · days", "admissions:Discharged:~stay"]],
  emergencyCases: [
    ["Critical", "emergencyCases:acuity=Critical"],
    ["High priority", "emergencyCases:acuity=High"],
    ["Mean wait · min", "emergencyCases::~wait"],
  ],
  surgeries: [
    ["Clearance pending", "surgeries:readiness=Clearance_pending"],
    ["Consent pending", "surgeries:readiness=Consent_pending"],
  ],
  labOrders: [
    ["Pending reports", "labOrders:!Released,Rejected"],
    ["Critical", "labOrders:priority=Critical"],
    ["Mean turnaround · min", "labOrders::~minutes"],
  ],
  imagingOrders: [
    ["Critical findings", "imagingOrders:finding=Critical"],
    ["Mean turnaround · min", "imagingOrders::~minutes"],
  ],
  medicines: [["Expiring", "medicines:expiring=Yes"]],
  inventory: [
    ["Units", "inventory::quantity"],
    ["Stock value", "inventory::valuation"],
    ["Expiring", "inventory:expiring=Yes"],
  ],
  payments: [
    ["Revenue", "payments::amount"],
    ["Cash", "payments:method=Cash:amount"],
    ["Bank receipts", "payments:method=!Cash:amount"],
  ],
  invoices: [
    ["Billed", "invoices::billed"],
    ["Outstanding", "invoices::outstanding"],
    ...["Deposit", "Refund requested", "Refund approved", "Credit note"].map(
      (x) => [x, "invoices:adjustment=" + x + ":value"],
    ),
  ],
  finance: [
    ["Expenses", "finance::expense"],
    ["Cash balance", "balances::cash"],
    ["Bank balance", "balances::bank"],
    ["Payable", "finance::payable"],
  ],
  insuranceClaims: [
    ["Pending claims", "insuranceClaims:!Rejected,Settled"],
    ["Outstanding", "insuranceClaims:!Rejected,Settled:amount"],
  ],
  clinicianSettlements: [["Service fees", "clinicianSettlements::amount"]],
};
export const adminActions = [
  ["Register Patient", "patients.create"],

  ["View Bed Availability", "beds"],
  ["View Emergency Cases", "emergencyCases"],
  ["View OT Schedule", "surgeries"],
  ["View Pending Lab Reports", "labOrders:!Released,Rejected"],
  ["View Inventory Alerts", "inventory:!Available"],

  ["View Insurance Claims", "insuranceClaims"],
  ["Manage Users", "users.read"],
  ["Manage Roles", "roles.manage"],
];
