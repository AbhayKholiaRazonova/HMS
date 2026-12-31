import catalog from "./catalog.json" with { type: "json" };
import { can, pharmacy } from "./access.js";
export function check(ok, msg = "Action unavailable for this role or stage") {
  if (!ok) throw Error(msg);
}
export const sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
export const rupees = (x) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    x / 100,
  );
const text = (v) => {
  check(
    typeof v === "string" && v.trim(),
    "Enter the required reason or reference",
  );
  return v.trim();
};
export const cents = (v) => {
  check(
    /^\d{1,8}(\.\d{1,2})?$/.test(String(v)) && +v > 0,
    "Enter a positive amount with up to two decimals",
  );
  return Math.round(+v * 100);
};
const units = (v) => {
  check(
    Number.isSafeInteger(+v) && v > 0 && v <= 10000,
    "Enter a valid whole quantity",
  );
  return +v;
};
const id = (s, p) => p + "-" + (90000 + ++s.seq);
export const bills = (s) =>
  s.rows.filter(
    (x) => x.module === 14 && x.patient && Number.isFinite(x.data.Total),
  );
export const prescriptions = (s) => s.rows.filter((x) => x.module === 12);
export const find = (s, key) => s.rows.find((r) => r.id === key);
export const list = (s) =>
  s.services ??
  catalog.map((x) => ({
    ...x,
    price:
      s.settings.fees[
        { Laboratory: "Lab", Radiology: "Imaging" }[x.name] || x.name
      ] ?? x.price,
  }));
export function init(s) {
  s.services ??= list(s);
  for (const item of catalog)
    if (!s.services.some((x) => x.code === item.code))
      s.services.push({ ...item });
  s.receipts ??= [];
  for (const b of bills(s)) {
    if (
      b.lines ||
      !["Unbilled", "Invoiced", "Part paid", "Paid"].includes(b.status)
    )
      continue;
    b.visit ??= b.parent || b.id;
    b.stage = b.status === "Paid" ? "Settled" : "Incoming";
    b.type ??= "Hospital";
    const charges = Object.entries(b.data).filter(
      ([name, value]) =>
        name.includes(" · ") && Number.isSafeInteger(value) && value > 0,
    );
    if (sum(charges, (x) => x[1]) !== b.data.Total)
      charges.splice(0, charges.length, ["Historical charges", b.data.Total]);
    b.lines = charges.map(([name, price], i) => ({
      id: b.id + "-" + i,
      source: b.id + "-" + i,
      name,
      price,
      net: price,
      gross: price,
      qty: 1,
      category: "Historical",
      limit: 0,
    }));
    if (b.status !== "Unbilled") {
      b.invoice = b.id;
      b.verified = true;
    }
  }
  s.accountsLog ??= [];
  s.handover ??= [];
}
export function visit(s, r) {
  if (!r) return "";
  if (r.visit) return r.visit;
  if (r.module === 5 && find(s, r.parent)?.billingId) return r.parent;
  if ([4, 5, 6, 7].includes(r.module)) return r.id;
  const parent = find(s, r.parent);
  return parent && parent.module !== 3 && parent.patient === r.patient
    ? visit(s, parent)
    : r.id;
}
function entry(s, u, r, label, before, reason, values = {}) {
  const e = {
    id: r.id,
    module: r.module,
    eventId: id(s, "EV"),
    label,
    actor: u.id,
    name: u.name,
    role: u.roles.join(", "),
    facility: s.facility,
    time: new Date().toISOString(),
    status: r.status,
    before,
    reason,
    values,
  };
  r.history.unshift(e);
  s.events.unshift(e);
}
function record(s, module, patient, status, data, parent) {
  const r = {
    module,
    patient,
    status,
    data,
    parent,
    history: [],
    id: id(s, "M" + module),
    created: new Date().toISOString(),
  };
  s.rows.unshift(r);
  return r;
}
function journal(s, u, r, debit, credit, amount) {
  if (!amount) return;
  check(!s.closed, "Financial period closed");
  record(
    s,
    16,
    r.patient,
    "Posted",
    {
      Date: s.day,
      "Cost centre": u.departments[0],
      Created: u.name,
      Debit: debit,
      Credit: credit,
      "Debit amount": amount,
      "Credit amount": amount,
      Source: r.id,
    },
    r.id,
  );
}
export function available(s, r) {
  return list(s).filter(
    (x) =>
      x.active &&
      x.from <= s.day &&
      (!x.type || x.type === r.type) &&
      (!x.doctor || x.doctor === r.doctor) &&
      (!x.department || x.department === r.department),
  );
}
export function rate(s, r, code) {
  return available(s, r)
    .filter((x) => x.code === code || x.base === code)
    .sort(
      (a, b) =>
        Number(!!b.base) - Number(!!a.base) || b.from.localeCompare(a.from),
    )[0];
}
export function account(s, u, patient, key, type, opts = {}) {
  init(s);
  const who = find(s, patient);
  check(who?.module === 3, "Choose a registered patient");
  const ref = key || id(s, "VIS");
  const existing = bills(s).find(
    (b) =>
      b.patient === patient &&
      b.visit === ref &&
      b.lines &&
      b.status === "Unbilled" &&
      !b.pending &&
      !b.closed,
  );
  if (existing) return existing;
  const origin = find(s, ref);
  check(
    !origin || origin.patient === patient,
    "Visit belongs to another patient",
  );
  const related = bills(s).find(
    (b) => b.patient === patient && b.visit === ref,
  );
  const r = record(
    s,
    14,
    patient,
    "Unbilled",
    { Total: 0, Balance: 0, Paid: 0 },
    origin?.id,
  );
  Object.assign(r, {
    lines: [],
    visit: ref,
    type:
      { 5: "OPD", 6: "Emergency", 7: "IPD" }[origin?.module] ||
      related?.type ||
      type ||
      "OPD",
    department:
      origin?.data.Department || opts.department || who.data.Department,
    doctor: origin?.data.Provider || opts.doctor,
    stage: "Incoming",
    creator: u.id,
  });
  entry(s, u, r, "Billing request created", "");
  return r;
}
export function recalc(r) {
  const d = r.data;
  d.Total =
    sum(r.lines, (x) => (x.cancelled ? 0 : x.net)) -
    (d.Reduction || 0) -
    (r.credit || 0);
  d.Balance = d.Total - d.Paid - (d.Insurance || 0);
  check(
    d.Total >= 0 && Number.isSafeInteger(d.Total),
    "Adjustment exceeds charges",
  );
  if (r.invoice)
    r.status =
      d.Balance < 0
        ? "Refund due"
        : !d.Balance
          ? r.refunded && !d.Total
            ? "Refunded"
            : "Paid"
          : d.Paid
            ? "Part paid"
            : "Invoiced";
}
export function line(s, u, r, x, n, source, reason) {
  check(
    r.status === "Unbilled" && !r.pending && !r.closed && x,
    "Check service eligibility",
  );
  if (source)
    check(
      !bills(s).some((b) =>
        b.lines?.some((l) => l.source === source && !l.cancelled),
      ),
      "Charge already posted",
    );
  const qty = units(n),
    gross = qty * x.price,
    tax = Math.round((gross * (x.tax || 0)) / 100);
  check(Number.isSafeInteger(gross) && gross > 0, "Check service price");
  const key = id(s, "CH");
  const a = {
    ...x,
    id: key,
    source: source || key,
    record: r.parent || r.visit,
    facility: s.facility,
    patient: r.patient,
    account: r.id,
    visit: r.visit,
    qty,
    gross,
    taxAmount: tax,
    net: gross + tax,
    actor: u.id,
    time: new Date().toISOString(),
    reason,
  };
  r.lines.push(a);
  r.verified = false;
  recalc(r);
  entry(s, u, r, "Charge added · " + x.name, r.status, reason, {
    charge: key,
    source: a.source,
    net: a.net,
  });
  return a;
}
export function post(s, u, origin, code, source, quantity = 1, type) {
  init(s);
  if (bills(s).some((b) => b.lines?.some((l) => l.source === source))) return;
  const ref = visit(s, origin);
  if (
    origin.module === 5 &&
    ["S1", "S2"].includes(code) &&
    find(s, ref)?.billingId
  )
    return;
  const existing = find(s, ref);
  const spec = {
    type:
      { 5: "OPD", 6: "Emergency", 7: "IPD" }[existing?.module] || type || "OPD",
    doctor: existing?.data.Provider,
    department:
      existing?.data.Department || find(s, origin.patient)?.data.Department,
  };
  const x = rate(s, spec, code);
  if (!x) return;
  const r = account(s, u, origin.patient, ref, spec.type, spec);
  const fee = Number(origin.data?.Fee);
  line(
    s,
    u,
    r,
    origin.module === 4 && ["S1", "S2"].includes(code) && fee > 0
      ? { ...x, price: Math.round(fee * 100) }
      : x,
    quantity,
    source,
  );
}
export function occupancy(s, u, r) {
  if (r.archivedOccupancy) return;
  if (!["Admitted", "Cleared", "Discharged"].includes(r.status)) return;
  const end =
    r.history.find((e) => e.label === "Complete discharge")?.billingDate ||
    s.day;
  const start = r.history.find((e) => e.label === "Admit")?.billingDate || end;
  for (let t = Date.parse(start); t <= Date.parse(end); t += 86400000) {
    const day = new Date(t).toISOString().slice(0, 10);
    if (
      s.excludeDischargeDay &&
      day === end &&
      ["Cleared", "Discharged"].includes(r.status) &&
      start !== end
    )
      continue;
    const bed =
      r.history.find(
        (e) => ["Transfer", "Admit"].includes(e.label) && e.billingDate <= day,
      )?.bed || r.data.Bed;
    post(
      s,
      u,
      r,
      /icu|intensive care/i.test(
        s.beds.find((x) => x.id === bed)?.ward ||
          String(bed) + " " + r.data.Ward,
      )
        ? "S9"
        : /semi/i.test(s.beds.find((x) => x.id === bed)?.ward || "")
          ? "W7"
          : /general/i.test(s.beds.find((x) => x.id === bed)?.ward || "")
            ? "W8"
            : "S8",
      r.id + "/bed/" + day,
    );
  }
}
export function clinicalEvent(s, u, label) {
  const e = s.events[0],
    r = find(s, e?.id);
  if (!r) return;
  if (
    label === "Check in" &&
    s.forwardPaid !== false &&
    r.billingId &&
    find(s, r.billingId)?.status === "Paid"
  ) {
    r.status = "In queue";
    r.data.Token =
      1 +
      s.rows.filter(
        (x) => x.module === 4 && x.data.Date === r.data.Date && x.data.Token,
      ).length;
    e.status = r.status;
    r.history[0].status = r.status;
  }
  if (label === "Change service price") {
    const x = s.services?.find((x) => x.name === r.data.Service);
    if (x) x.price = s.settings.fees[r.data.Service];
  }
  if (r.module === 4 && label === "Cancel booking" && r.billingId) {
    const bill = find(s, r.billingId);
    if (
      !bill.invoice &&
      !bill.pending &&
      !bill.data.Paid &&
      !bill.data.Reduction
    ) {
      const item = bill.lines.find((x) => x.source === r.id + "/Consultation");
      if (item) {
        item.cancelled = true;
        item.reversal = r.data.Reason;
        bill.verified = false;
        recalc(bill);
        if (!bill.data.Total) {
          bill.closed = true;
          bill.stage = "Closed";
        }
      }
    } else bill.correction = "Cancelled appointment · review credit or refund";
    entry(s, u, bill, "Booking cancelled", bill.status, r.data.Reason);
  }
  if (
    r.module === 4 &&
    ["Book appointment", "Allocate slot", "Schedule follow-up"].includes(label)
  ) {
    const reg = bills(s).find(
      (b) =>
        b.visit === r.patient &&
        b.status === "Unbilled" &&
        !b.ownerBill &&
        !b.pending &&
        b.lines?.length === 1 &&
        b.lines[0].source === r.patient + "/Register patient",
    );
    if (reg) {
      reg.visit = r.id;
      reg.parent = r.id;
      reg.doctor = r.data.Provider;
      reg.department = r.data.Department;
      reg.lines[0].visit = r.id;
      reg.lines[0].record = r.id;
    }
    const service = r.data.Type === "Follow-up" ? "S2" : "S1";
    post(s, u, r, service, r.id + "/Consultation");
    const invoice = bills(s).find(
      (b) =>
        b.visit === r.id &&
        b.lines?.some((l) => l.source === r.id + "/Consultation"),
    );
    check(invoice, "Configure an active consultation tariff");
    r.billingId = invoice.id;
    r.data.Payment = "Pending";
  }
  if (r.module === 7 && label === "Admit") {
    const origin = find(s, r.parent);
    if (origin && origin.patient === r.patient)
      r.previousVisit = visit(s, origin);
  }
  if (label === "Authorize discharge exception") {
    check(!r.exception, "Discharge exception already recorded");
    r.exception = {
      actor: u.name,
      reason: r.data.Reason,
      reference: r.data["Approval reference"],
      time: e.time,
    };
    for (const bill of bills(s).filter((x) => x.visit === r.id))
      entry(s, u, bill, label, bill.status, r.data.Reason);
  }
  if (label === "Post occupancy") occupancy(s, u, r);
  if (label === "Finalize ward charges") {
    occupancy(s, u, r);
    r.wardFinal = true;
    for (const bill of bills(s).filter((x) => x.visit === r.id))
      entry(s, u, bill, "Ward charges finalized", bill.status, r.data.Review);
  }
  if (label === "Record ward service" || label === "Complete hospital visit") {
    const isVisit = label === "Complete hospital visit";
    const ref = r.data[isVisit ? "Visit reference" : "Service reference"];
    const code = isVisit
      ? "W6"
      : list(s).find((x) => x.name === r.data["Ward service"])?.code;
    check(
      rate(
        s,
        {
          type: "IPD",
          doctor: r.data.Provider,
          department: r.data.Department || find(s, r.patient)?.data.Department,
        },
        code,
      ),
      "Check active ward tariff",
    );
    const key = r.id + "/" + code + "/" + ref.trim().toLowerCase();
    check(
      !bills(s).some((b) => b.lines?.some((l) => l.source === key)),
      "Reference already posted",
    );
    post(s, u, r, code, key, isVisit ? 1 : r.data.Quantity);
  }
  const keys = {
    "Register patient": "S0",
    "Emergency arrival": "S3",
    Admit: "S7",
    "Nursing assessment": "S10",
  };
  if (keys[label]) post(s, u, r, keys[label], r.id + "/" + label);
  if (
    r.module === 7 &&
    ["Admit", "Transfer", "Complete discharge"].includes(label)
  ) {
    Object.assign(r.history[0], { billingDate: s.day, bed: r.data.Bed });
    occupancy(s, u, r);
  }
}
export const methods = [
  "Cash",
  "UPI",
  "Debit card",
  "Credit card",
  "Bank transfer",
];
function payment(s, u, r, p, advance = false) {
  const amount = cents(p.amount);
  check(amount <= r.data.Balance, "Payment exceeds balance");
  const method = p.method;
  check(methods.includes(method), "Select a payment method");
  const ref = method === "Cash" ? "" : text(p.ref);
  check(
    !ref || !s.receipts.some((a) => a.ref === ref),
    "Payment reference already recorded",
  );
  r.data.Paid += amount;
  if (advance) r.data["Deposit paid"] = (r.data["Deposit paid"] || 0) + amount;
  recalc(r);
  const receipt = {
    id: id(s, "RC"),
    invoice: r.id,
    patient: r.patient,
    actor: u.id,
    amount,
    method,
    ref,
    date: s.day,
    time: new Date().toISOString(),
    advance,
    remaining: r.data.Balance,
    receivedBy: u.name,
    notes: p.notes,
  };
  s.receipts.unshift(receipt);
  r.data.Receipt = receipt.id;
  journal(s, u, r, method, advance ? "Deposits" : "Patient receivable", amount);
  entry(
    s,
    u,
    r,
    advance ? "Advance received" : "Payment received",
    r.stage,
    p.notes,
    {
      [advance ? "Deposit" : "Amount"]: amount / 100,
      Method: method,
      receipt: receipt.id,
    },
  );
}
export const ready = (s, medicine) =>
  s.settings.batches.filter(
    (x) =>
      x.medicine === medicine &&
      !x.inactive &&
      !x.blocked &&
      x.expiry >= s.day &&
      free(s, x) > 0,
  );
export function free(s, b) {
  return (
    b.quantity -
    sum(prescriptions(s), (x) =>
      x.reservation?.batch === b.batch ? x.reservation.qty : 0,
    )
  );
}

function pharmacyAction(s, u, r, a, p) {
  check(pharmacy(u) && r.module === 12);
  const d = r.data,
    before = r.status,
    res = r.reservation;
  const batch = s.settings.batches.find(
    (x) => x.batch === (res?.batch || p.batch) && x.medicine === d.Medicine,
  );
  if (a === "Accept prescription") {
    check(!r.ownerRx && ["Signed", "Partial", "Reserved"].includes(before));
    r.ownerRx = u.id;
    r.pharmacist = u.name;
  } else if (a === "Return medicine") {
    check(u.permissions.includes("pharmacy.returns"));
    const sale = r.sales?.find((x) => x.id === p.sale),
      qty = units(p.qty);
    check(sale && qty <= sale.qty - sale.returned, "Check return quantity");
    const b = find(s, sale.bill),
      l = b.lines.find((x) => x.id === sale.id);
    check(!b.pending && !l.cancelled, "Resolve outstanding adjustments first");
    const stock = s.settings.batches.find((x) => x.batch === sale.batch);
    check(stock, "Batch missing");
    if (p.disposition === "Restock" && stock.expiry >= s.day && !stock.blocked)
      stock.quantity += qty;
    else stock.quarantined = (stock.quarantined || 0) + qty;
    if (r.dispute?.line === sale.id) {
      delete r.dispute;
      delete b.dispute;
    }
    sale.returned += qty;
    (sale.returns ??= []).push({
      qty,
      reason: text(p.reason),
      actor: u.id,
      time: new Date().toISOString(),
      disposition: p.disposition || "Quarantine",
    });
    if (r.sales.every((x) => x.returned === x.qty) && r.status === "Dispensed")
      r.status = "Returned";
    const value = qty * l.price;
    b.credit = (b.credit || 0) + value;
    l.returned = (l.returned || 0) + qty;
    if (b.invoice) journal(s, u, b, "Returns", "Patient receivable", value);
    b.closed = false;
    if (b.stage === "Closed") b.stage = "Processing";
    delete b.reconciled;
    recalc(b);
    entry(s, u, b, "Medicine return · " + qty, before, text(p.reason));
  } else {
    check(r.ownerRx === u.id);
    if (a === "Verify prescription") {
      check(!res && ["Signed", "Partial"].includes(before));
      r.checked = true;
    } else if (a === "Reserve stock") {
      const qty = units(p.qty);
      check(
        !res &&
          r.checked &&
          batch &&
          !batch.inactive &&
          !batch.blocked &&
          batch.expiry >= s.day &&
          free(s, batch) >= qty &&
          qty <= +d.Quantity - (d.Supplied || 0),
        "Check prescription, expiry and available stock",
      );
      r.reservation = { batch: batch.batch, qty, price: batch.price };
      r.status = "Reserved";
    } else if (a === "Dispense") {
      check(
        res &&
          batch &&
          !batch.inactive &&
          !batch.blocked &&
          batch.expiry >= s.day &&
          free(s, batch) >= 0,
        "Check reservation and expiry",
      );
      if (!res.bill) {
        const bill = account(s, u, r.patient, visit(s, r), "Pharmacy");
        const item = line(
          s,
          u,
          bill,
          {
            name: d.Medicine,
            category: "Pharmacy",
            unit: "unit",
            price: res.price,
            limit: 0,
            batch: batch.batch,
            rx: r.id,
          },
          res.qty,
          r.id + "/dispensed/" + (d.Supplied || 0),
        );
        Object.assign(res, { bill: bill.id, line: item.id });
      }
      const original = find(s, res.bill)?.lines?.find((l) => l.id === res.line);
      check(original && !original.cancelled, "Review original reservation");
      res.saleInvoice = id(s, "SALE");
      res.price = original.price;
      res.date = s.day;
      res.actor = u.name;
      batch.quantity -= res.qty;
      d.Supplied = (d.Supplied || 0) + res.qty;
      d.Batch = batch.batch;
      d["Units supplied"] = res.qty;
      (r.sales ??= []).push({ ...res, id: res.line, returned: 0 });
      delete r.reservation;
      r.status = d.Supplied === +d.Quantity ? "Dispensed" : "Partial";
      r.checked = false;
    } else if (a === "Release reservation") {
      check(res);
      const b = find(s, res.bill);
      if (res.bill) {
        check(!b.pending, "Resolve adjustments first");
        const l = b.lines.find((x) => x.id === res.line);
        l.cancelled = true;
        l.reversal = text(p.reason);
        if (b.invoice) journal(s, u, b, "Returns", "Patient receivable", l.net);
        b.closed = false;
        if (b.stage === "Closed") b.stage = "Processing";
        delete b.reconciled;
        recalc(b);
        entry(s, u, b, a, b.status, p.reason);
      } else text(p.reason);
      delete r.reservation;
      r.status = d.Supplied ? "Partial" : "Signed";
      r.checked = false;
    } else if (a === "Cancel prescription" || a === "Return for correction") {
      check(!res && ["Signed", "Partial"].includes(before));
      text(p.reason);
      r.status =
        a === "Cancel prescription" ? "Cancelled" : "Correction requested";
      delete r.ownerRx;
      r.checked = false;
    } else check(false);
  }
  entry(s, u, r, a, before, p.reason);
}
export const rights = {
  "Dispute medicine": "accept",
  "Accept request": "accept",
  "Start processing": "accept",
  "Verify charges": "accept",

  "Generate invoice": "invoice",
  "Collect payment": "pay",
  "Apply deposit": "advance",
  "Request discount": "discount",
  "Request refund": "refund",
  "Request cancellation": "cancel",
  "Request deferral": "accept",
  Reassign: "manage",
  Hold: "accept",
  Resume: "accept",
  "Return for correction": "accept",
  "Confirm handover": "handover",
  Reconcile: "reconcile",
  "Close account": "accept",
};
export const approvals = {
  discount: "approveDiscount",
  refund: "approveRefund",
  cancellation: "approveCancel",
  deferral: "approveCancel",
};
function decide(s, u, r, a, p) {
  const q = r.pending,
    d = r.data;
  check(
    q && q.by !== u.id && can(u, approvals[q.kind]),
    "Independent approval required",
  );
  text(p.reason);
  if (a === "Approve") {
    if (q.kind === "discount") {
      check(!r.invoice && !d.Reduction && q.value <= d.Balance);
      d.Reduction = q.value;
      if (q.line) r.lines.find((l) => l.id === q.line).discount = q.value;
    } else if (q.kind === "deferral") r.deferred = true;
    else if (q.kind === "cancellation") {
      const l = r.lines.find((x) => x.id === q.line);
      check(l && !l.cancelled && !l.rx && !d.Reduction);
      l.cancelled = true;
      l.reversal = q.reason;
      if (r.invoice) journal(s, u, r, "Returns", "Patient receivable", l.net);
    } else {
      check(q.value <= d.Paid);
      const excess = Math.max(0, -d.Balance);
      check(
        !excess || q.value <= excess,
        "Refund the outstanding credit first",
      );
      const credit = Math.max(0, q.value - excess);
      r.credit = (r.credit || 0) + credit;
      d.Paid -= q.value;
      r.refunded = (r.refunded || 0) + q.value;
      if (credit) journal(s, u, r, "Returns", "Patient receivable", credit);
      journal(s, u, r, "Patient receivable", "Refunds", q.value);
      s.receipts.unshift({
        invoice: r.id,
        id: id(s, "RF"),
        actor: u.id,
        patient: r.patient,
        amount: -q.value,
        method: "Refund",
        date: s.day,
        time: new Date().toISOString(),
      });
    }
    r.closed = false;
    delete r.reconciled;
    if (r.stage === "Closed") r.stage = "Processing";
    recalc(r);
  }
  delete r.pending;
}
export function execute(source, u, { action: a, key, data: p = {} }) {
  check(source.facility === u.facility && (can(u, "view") || pharmacy(u)));
  if (a === "Verify & pay") {
    const bill = find(source, key);
    check(bill?.module === 14 && bill.lines && bill.data.Balance > 0 &&
      !bill.closed && !bill.pending && !bill.dispute && !bill.correction &&
      ["Incoming", "Accepted", "Processing"].includes(bill.stage));
    check(p.outcome !== "Failed", "Payment failed. No payment recorded.");
    let next = source;
    const step = (action, data) => {
      next = execute(next, u, { action, key, data });
    };
    if (!bill.ownerBill) step("Accept request");
    if (find(next, key).stage === "Accepted") step("Start processing");
    if (!bill.invoice) {
      if (!bill.verified) step("Verify charges");
      step("Generate invoice");
    }
    step("Collect payment", p);
    return next;
  }
  const s = structuredClone(source);
  init(s);
  let r = find(s, key);
  if (a === "Close shift") {
    check(
      can(u, "pay") && /^\d{1,8}$/.test(p.declared),
      "Enter a valid cash total",
    );
    const cash = s.receipts.filter(
      (x) => x.actor === u.id && x.method === "Cash" && !x.shift,
    );
    check(cash.length, "No open cash receipts");
    const expected = sum(cash, (x) => x.amount);
    const shift = record(s, 14, null, "Shift closed", {
      Expected: expected,
      Variance: Number(p.declared) * 100 - expected,
      "Reconciliation notes": text(p.reason),
    });
    shift.owner = u.id;
    for (const receipt of cash) receipt.shift = shift.id;
    entry(s, u, shift, a, "", p.reason);
    return s;
  }
  if (a === "Edit medicine") {
    check(can(u, "catalog"));
    const batch = s.settings.batches.find((x) => x.batch === p.batch);
    check(batch, "Select an existing batch");
    const price = cents(p.selling),
      cost = cents(p.purchase),
      reorder = units(p.reorder);
    check(["Active", "Inactive"].includes(p.availability));
    const values = {
      price,
      cost,
      reorder,
      inactive: p.availability === "Inactive",
      supplier: text(p.supplier),
      manufacturer: text(p.manufacturer),
      generic: text(p.generic),
      category: text(p.category),
    };
    s.accountsLog.unshift({
      actor: u.id,
      time: new Date().toISOString(),
      batch: p.batch,
      previous: { ...batch },
      values,
    });
    Object.assign(batch, values);
    return s;
  }
  if (a === "Dispute medicine") {
    check(
      can(u, "accept") &&
        r?.ownerBill === u.id &&
        r.stage === "Processing" &&
        !r.pending &&
        !r.invoice &&
        !r.dispute,
    );
    const item = r.lines.find(
      (x) =>
        x.id === p.line && x.rx && !x.cancelled && x.qty > (x.returned || 0),
    );
    const rx = find(s, item?.rx);
    check(rx && !rx.dispute, "Select a dispensed item");
    r.dispute = rx.dispute = {
      bill: r.id,
      line: item.id,
      reason: text(p.reason),
    };
    r.verified = false;
    entry(s, u, rx, "Review disputed medicine", rx.status, p.reason);
    entry(s, u, r, a, r.status, p.reason);
    return s;
  }
  if (a === "Confirm supply") {
    check(pharmacy(u) && r?.module === 12 && r.dispute);
    const bill = find(s, r.dispute.bill);
    check(bill.dispute?.line === r.dispute.line);
    delete bill.dispute;
    delete r.dispute;
    entry(s, u, bill, "Pharmacy confirmed supply", bill.status, text(p.reason));
    entry(s, u, r, a, r.status, p.reason);
    return s;
  }
  if (a === "Toggle discharge day") {
    check(can(u, "catalog"));
    s.excludeDischargeDay = !s.excludeDischargeDay;
    return s;
  }
  if (a === "Toggle queue forwarding") {
    check(can(u, "catalog"));
    s.forwardPaid = s.forwardPaid === false;
    return s;
  }
  if (a === "Save service") {
    check(can(u, "catalog"));
    const x = p.service;
    check(
      x &&
        text(x.name) &&
        text(x.category) &&
        text(x.unit) &&
        text(x.sub) &&
        Number.isInteger(x.price) &&
        x.price > 0 &&
        x.tax >= 0 &&
        x.tax <= 100 &&
        x.limit >= 0 &&
        x.limit <= 100 &&
        /^\d{4}-\d\d-\d\d$/.test(x.from) &&
        Number.isFinite(Date.parse(x.from)),
      "Check catalogue fields",
    );
    const old = s.services.find((y) => y.code === x.code);
    check(!x.base || s.services.some((y) => !y.base && y.code === x.base));
    const next = Object.fromEntries(
      [
        "name",
        "category",
        "sub",
        "unit",
        "price",
        "tax",
        "limit",
        "active",
        "from",
        "policy",
        "base",
        "department",
        "type",
        "doctor",
        "description",
      ].map((k) => [k, x[k]]),
    );
    next.code = old?.code || id(s, "S");
    check(
      !["S4", "S5", "S6"].includes(next.code) &&
        !["S4", "S5", "S6"].includes(x.base),
      "Use the existing department catalogue",
    );
    const fee = { S1: "Consultation", S14: "Surgery" }[next.code];
    if (fee && next.active && next.from <= s.day)
      s.settings.fees[fee] = next.price;
    s.accountsLog.unshift({
      time: new Date().toISOString(),
      actor: u.id,
      old,
      next,
    });
    s.services = [next, ...s.services.filter((y) => y.code !== next.code)];
    return s;
  }
  if (a === "New sale") {
    check(
      pharmacy(u) &&
        find(s, p.patient)?.module === 3 &&
        s.settings.batches.some((b) => b.medicine === p.medicine),
    );
    check(["External", "Direct"].includes(p.source));
    if (p.source === "External") {
      text(p.ref);
      check(
        !prescriptions(s).some(
          (row) =>
            row.status !== "Cancelled" &&
            row.patient === p.patient &&
            row.data.Reference === p.ref.trim() &&
            row.data.Medicine === p.medicine,
        ),
        "This prescription line already exists. Open the original sale.",
      );
    } else
      check(
        s.allowDirect && p.confirmed,
        "Direct sale policy or eligibility confirmation missing",
      );
    r = record(s, 12, p.patient, "Signed", {
      Medicine: p.medicine,
      Quantity: units(p.qty),
      Source: p.source,
      Reference: p.source === "External" ? p.ref.trim() : undefined,
    });
    r.visit = p.visit || r.id;
    check(
      !p.visit ||
        s.rows.some(
          (x) =>
            x.patient === p.patient &&
            (x.visit === p.visit || x.id === p.visit) &&
            x !== r,
        ),
    );
    entry(s, u, r, a, "");
    return s;
  }
  if (a === "Direct sale policy") {
    check(can(u, "catalog"));
    s.allowDirect = !s.allowDirect;
    s.accountsLog.unshift({
      time: new Date().toISOString(),
      actor: u.id,
      direct: s.allowDirect,
    });
    return s;
  }
  if (a === "New bill") {
    // Kept for existing demo/import fixtures and migration compatibility only.
    // The billing UI no longer exposes this command; live department charges
    // must use `post()` with a source reference from the providing department.
    check(can(u, "receive") && u.roles.includes("RECEPTIONIST"));
    const allowedVisit =
      !p.visit ||
      s.rows.some(
        (x) =>
          x.patient === p.patient &&
          (([5, 6, 7].includes(x.module) && x.id === p.visit) ||
            x.visit === p.visit),
      );
    check(allowedVisit, "Select a visit belonging to this patient");
    r = account(s, u, p.patient, p.visit, p.type, p);
    check(
      !r.ownerBill || r.ownerBill === u.id,
      "This account is already assigned",
    );
    const x = available(s, r).find((y) => y.code === p.code);
    check(
      x &&
        ["S0", "S1", "S2", "S3", "S11", "S12", "S13"].includes(
          x.base || x.code,
        ),
      "Use the department request for this service",
    );
    if (["S0", "S1", "S2"].includes(x.base || x.code)) {
      const codes = (x.base || x.code) === "S0" ? ["S0"] : ["S1", "S2"];
      check(
        +p.qty === 1 &&
          !bills(s).some(
            (b) =>
              b.patient === r.patient &&
              (codes.includes("S0") || b.visit === r.visit) &&
              b.lines?.some(
                (y) => !y.cancelled && codes.includes(y.base || y.code),
              ),
          ),
        "Registration or consultation already recorded",
      );
    }
    line(s, u, r, x, p.qty);
    return s;
  }
  check(r, "Select a record");
  if (r.module === 12) {
    if (a === "Correct prescription") {
      check(
        r.data.Source && pharmacy(u) && r.status === "Correction requested",
      );
      r.data.Quantity = units(p.qty);
      check(r.data.Quantity > (r.data.Supplied || 0));
      r.data.Instructions = text(p.reason);
      r.status = "Signed";
      entry(s, u, r, a, "Correction requested", p.reason);
    } else if (a === "Release assignment") {
      check(can(u, "manage"));
      delete r.ownerRx;
      delete r.pharmacist;
      entry(s, u, r, a, r.status, text(p.reason));
    } else pharmacyAction(s, u, r, a, p);
    return s;
  }
  check(r.module === 14 && r.lines && can(u, "view"));
  const d = r.data,
    before = r.status,
    prior = r.stage;
  const owned = r.ownerBill === u.id,
    working = owned && r.stage === "Processing";
  if (["Approve", "Reject"].includes(a)) {
    const kind = r.pending?.kind;
    decide(s, u, r, a, p);
    entry(s, u, r, a + " " + kind, before, p.reason);
    return s;
  }
  check(
    can(u, rights[a]) && !r.pending && !r.dispute,
    "Check permission and outstanding disputes",
  );
  if (a === "Confirm handover") {
    check(r.invoice && d.Balance === 0);
    const documents = [
      r.id,
      ...s.receipts.filter((x) => x.invoice === r.id).map((x) => x.id),
    ];
    const fresh = documents.filter(
      (x) => !s.handover.some((h) => h.document === x),
    );
    check(fresh.length, "Already delivered");
    for (const document of fresh)
      s.handover.push({
        document,
        patient: r.patient,
        actor: u.id,
        invoice: r.id,
        time: new Date().toISOString(),
      });
  } else if (a === "Reconcile") {
    check(r.invoice && d.Balance === 0 && !r.reconciled);
    r.reconciled = u.id;
  } else if (a === "Reassign") {
    text(p.reason);
    delete r.ownerBill;
    delete r.cashier;
    r.stage = "Incoming";
  } else if (a === "Accept request") {
    check(!r.closed && !r.ownerBill && can(u, "receive"));
    r.ownerBill = u.id;
    r.cashier = u.name;
    r.stage = "Accepted";
  } else if (a === "Start processing") {
    check(owned && r.stage === "Accepted");
    r.stage = "Processing";
  } else if (a === "Hold") {
    check(working);
    text(p.reason);
    r.stage = "On hold";
    r.hold = p.reason;
  } else if (a === "Resume") {
    check(owned && r.stage === "On hold");
    delete r.hold;
    r.stage = "Processing";
  } else if (a === "Return for correction") {
    check(working && !r.invoice);
    text(p.reason);
    delete r.ownerBill;
    r.stage = "Returned";
    r.correction = p.reason;
    r.verified = false;
  } else if (a === "Request refund") {
    const value = cents(p.amount);
    check(
      value <= d.Paid &&
        (d.Balance >= 0 || value <= -d.Balance) &&
        (r.invoice || d.Balance < 0) &&
        !r.lines.some(
          (l) =>
            l.rx && !l.cancelled && find(s, l.rx)?.reservation?.line === l.id,
        ),
      "Resolve the reservation or check paid amount",
    );
    r.pending = { kind: "refund", value, reason: text(p.reason), by: u.id };
  } else {
    check(working && !r.closed, "Accept and start this bill first");
    if (a === "Close account") {
      check(d.Balance === 0 && (r.invoice || d.Total === 0));
      r.closed = true;
      r.stage = "Closed";
    } else if (a === "Request cancellation") {
      check(
        !d.Reduction &&
          r.lines.some((x) => x.id === p.line && !x.cancelled && !x.rx),
      );
      r.pending = {
        kind: "cancellation",
        line: p.line,
        reason: text(p.reason),
        by: u.id,
      };
    } else if (a === "Collect payment") {
      check(r.invoice);
      if (p.outcome === "Failed") {
        check(cents(p.amount) <= d.Balance && methods.includes(p.method));
        entry(s, u, r, "Payment failed", before, p.notes, {
          amount: p.amount,
          method: p.method,
        });
        return s;
      }
      payment(s, u, r, p);
      if (p.split) payment(s, u, r, p.split);
    } else {
      check(!r.invoice);
      if (a === "Apply deposit") payment(s, u, r, p, true);
      else if (a === "Verify charges") {
        check(d.Total > 0);
        r.verified = true;
        delete r.correction;
      } else if (a === "Request discount") {
        const value = cents(p.amount);
        check(
          !d.Reduction &&
            value <= d.Balance &&
            value <=
              sum(r.lines, (l) =>
                l.cancelled || (p.line && p.line !== l.id)
                  ? 0
                  : Math.floor((l.net * l.limit) / 100),
              ),
          "Discount exceeds permitted limit",
        );
        r.pending = {
          kind: "discount",
          line: p.line,
          value,
          reason: text(p.reason),
          by: u.id,
        };
      } else if (a === "Request deferral") {
        check(
          !r.lines.some((l) => !l.cancelled && l.policy === "Prepaid"),
          "Prepaid services require payment",
        );
        r.pending = { kind: "deferral", reason: text(p.reason), by: u.id };
      } else if (a === "Generate invoice") {
        check(r.verified && d.Total > 0 && d.Balance >= 0);
        r.invoice = r.id;
        r.original = {
          lines: structuredClone(r.lines),
          data: { ...r.data },
          credit: r.credit || 0,
        };
        r.issued = new Date().toISOString();
        journal(s, u, r, "Patient receivable", "Services", d.Total);
        journal(s, u, r, "Deposits", "Patient receivable", d["Deposit paid"]);
        recalc(r);
      } else check(false);
    }
  }
  const appointment = find(s, r.visit);
  if (appointment?.billingId === r.id) {
    appointment.data.Payment = r.status;
    if (
      r.status === "Paid" &&
      s.forwardPaid !== false &&
      appointment.status === "Checked in"
    ) {
      appointment.status = "In queue";
      appointment.data.Token =
        1 +
        s.rows.filter(
          (x) =>
            x.module === 4 &&
            x.data.Date === appointment.data.Date &&
            x.data.Token,
        ).length;
    }
  }
  entry(s, u, r, a, before, p.reason, {
    beforeStage: prior,
    stage: r.stage,
    balance: d.Balance,
  });
  return s;
}
