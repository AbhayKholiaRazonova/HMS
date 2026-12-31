import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { patient } from "./service";
import { list, available, ready, free, methods, find, rupees } from "./engine";
export function Field({ label, options, value, onChange, ...props }) {
  const common = {
    value: value ?? "",
    onChange: (e) => onChange(e.target.value),
    ...props,
  };
  return (
    <label className="ac-field">
      <span>{label}</span>
      {options ? (
        <select {...common}>
          <option value="">Select…</option>
          {options.map((o) =>
            Array.isArray(o) ? (
              <option key={o[0]} value={o[0]}>
                {o[1]}
              </option>
            ) : (
              <option key={o}>{o}</option>
            ),
          )}
        </select>
      ) : (
        <input {...common} />
      )}
    </label>
  );
}
export function Popup({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} className="ac-modal">
      <div className="ac-row">
        <h2>{title}</h2>
        <Button variant="ghost" onClick={close} aria-label="Close">
          ×
        </Button>
      </div>
      {children}
    </dialog>
  );
}
export default function Form({
  action: a,
  r,
  s,
  run,
  busy,
  close,
  error,
  initial,
}) {
  const [p, set] = useState({
    patient: r?.patient || "",
    type: "OPD",
    qty: "1",
    amount: r?.data.Balance > 0 ? r.data.Balance / 100 : "",
    method: "Cash",
    outcome: "Success",
    disposition: "Quarantine",
    source: "External",
    ...initial,
  });
  const field = (k, label, options, extra = {}) => (
    <Field
      key={k}
      label={label}
      value={p[k]}
      options={options}
      required
      onChange={(v) =>
        set({
          ...p,
          [k]: v,
          ...(k === "patient" ? { visit: "" } : {}),
          ...(["type", "patient", "visit", "doctor", "department"].includes(k)
            ? { code: "" }
            : {}),
        })
      }
      {...extra}
    />
  );
  const creating = ["New bill", "New sale"].includes(a),
    pay = ["Apply deposit", "Collect payment", "Record payment", "Verify & pay"].includes(a);
  const orig = find(s, p.visit);
  const spec = creating
    ? {
        ...p,
        type: { 5: "OPD", 6: "Emergency", 7: "IPD" }[orig?.module] || p.type,
        doctor: orig?.data.Provider || p.doctor,
        department:
          orig?.data.Department ||
          p.department ||
          find(s, p.patient)?.data.Department,
      }
    : r;
  const visits = [
    ...new Set(
      s.rows
        .filter(
          (x) =>
            x.patient === p.patient &&
            ([5, 6, 7].includes(x.module) || x.visit),
        )
        .map((x) => x.visit || x.id),
    ),
  ];
  const options = available(s, spec || {}).filter(
    (x) => !["Laboratory", "Pharmacy", "Radiology"].includes(x.category),
  );
  const service = a === "Save service";
  const submit = (e) => {
    e.preventDefault();
    const data = { ...p };
    if (p.second)
      data.split = {
        method: p.second,
        amount: p.secondAmount,
        ref: p.secondRef,
      };
    if (service)
      data.service = {
        ...p,
        active: p.active !== "Inactive",
        price: Math.round(+p.rate * 100),
        limit: +p.limit,
        tax: +p.tax,
      };
    run(a, data);
  };
  return (
    <Popup title={a} close={close}>
      <form className="ac-stack" onSubmit={submit}>
        {r?.id && (
          <p>
            {patient(s, r.patient)} · {r.id}{" "}
            {r.data.Balance != null && " · Balance " + rupees(r.data.Balance)}
          </p>
        )}
        {a === "Close shift" && (
          <>
            {field("declared", "Declared cash (whole ₹)", null, {
              type: "number",
              min: 0,
            })}
            {field("reason", "Reconciliation notes")}
          </>
        )}
        {a === "Edit medicine" && (
          <>
            <strong>
              {p.medicine} · {p.batch}
            </strong>
            {field("generic", "Generic name")}
            {field("category", "Category")}
            {field("manufacturer", "Manufacturer")}
            {field("supplier", "Supplier", s.settings.vendors)}
            {field("purchase", "Purchase price (₹)", null, {
              type: "number",
              step: "0.01",
              min: 0.01,
            })}
            {field("selling", "Selling price (₹)", null, {
              type: "number",
              step: "0.01",
              min: 0.01,
            })}
            {field("reorder", "Reorder level", null, {
              type: "number",
              min: 1,
            })}
            {field("availability", "Status", ["Active", "Inactive"])}
          </>
        )}
        {a === "Verify & pay" && (
          <div className="ac-stack">
            {r.lines.filter(x => !x.cancelled).map(x => (
              <div key={x.id} className="ac-row">
                <span>{x.name} × {x.qty}</span><strong>{rupees(x.net)}</strong>
              </div>
            ))}
            <small>Confirm only after receiving payment. This verifies the charges and saves the invoice and receipt.</small>
          </div>
        )}
        {pay && (
          <p>
            {s.day} · Payable {rupees(r.data.Total)} · Already paid{" "}
            {rupees(r.data.Paid)}
          </p>
        )}
        {creating && (
          <>
            {field(
              "patient",
              "Registered patient",
              s.rows
                .filter((x) => x.module === 3 && x.status === "Registered")
                .map((x) => [x.id, patient(s, x.id) + " · " + x.id]),
            )}
            {field(
              "visit",
              "Existing visit (optional, blank starts a separate visit)",
              visits,
              { required: false },
            )}
            {a === "New bill" && (
              <>
                {field("type", "Service setting", [
                  "OPD",
                  "IPD",
                  "Emergency",
                  "Direct",
                  "Surgery",
                  "ICU",
                ])}
                {field("doctor", "Doctor (optional)", s.providers, {
                  required: false,
                })}
                {field(
                  "department",
                  "Department (optional)",
                  s.settings.departments,
                  { required: false },
                )}
              </>
            )}
          </>
        )}
        {a === "New bill" && (
          <>
            {field(
              "code",
              "Service",
              options
                .filter((x) =>
                  ["S0", "S1", "S2", "S3", "S11", "S12", "S13"].includes(
                    x.base || x.code,
                  ),
                )
                .map((x) => [
                  x.code,
                  x.name + " · " + rupees(x.price) + " / " + x.unit,
                ]),
            )}
            <small>
              For tests and medicines use the department request to avoid
              duplicate charges.
            </small>
          </>
        )}
        {a === "New sale" && (
          <>
            {field(
              "source",
              "Prescription source",
              s.allowDirect ? ["External", "Direct"] : ["External"],
            )}
            {p.source === "External" ? (
              field("ref", "External prescription reference")
            ) : (
              <label>
                <input
                  required
                  type="checkbox"
                  onChange={(e) => set({ ...p, confirmed: e.target.checked })}
                />{" "}
                Verified eligibility for direct sale under demo policy
              </label>
            )}
            {field("medicine", "Medicine", [
              ...new Set(s.settings.batches.map((x) => x.medicine)),
            ])}
          </>
        )}
        {a === "Reserve stock" &&
          field(
            "batch",
            "Available batch",
            ready(s, r.data.Medicine).map((b) => [
              b.batch,
              b.batch +
                " · " +
                free(s, b) +
                " available · " +
                b.expiry +
                " · " +
                rupees(b.price),
            ]),
          )}
        {a === "Collect payment" &&
          field("outcome", "Simulated outcome", ["Success", "Failed"])}
        {a === "Return medicine" &&
          field("disposition", "Inspected stock", ["Quarantine", "Restock"])}
        {a === "Return medicine" &&
          field(
            "sale",
            "Dispensed batch",
            r.sales
              .filter((x) => x.qty > x.returned)
              .map((x) => [
                x.id,
                x.batch +
                  " · " +
                  x.id +
                  " · " +
                  (x.qty - x.returned) +
                  " eligible",
              ]),
          )}
        {[
          "New bill",

          "Reserve stock",
          "New sale",
          "Return medicine",
          "Correct prescription",
        ].includes(a) &&
          field("qty", "Quantity", null, { type: "number", min: 1 })}
        {a === "Request discount" &&
          field(
            "line",
            "Individual service (blank for invoice)",
            r.lines
              .filter((x) => !x.cancelled && x.limit > 0)
              .map((x) => [x.id, x.name + " · " + x.limit + "% limit"]),
            { required: false },
          )}
        {(pay || ["Request discount", "Request refund"].includes(a)) &&
          field("amount", "Amount (₹)", null, {
            type: "number",
            step: "0.01",
            min: 0.01,
          })}
        {pay && (
          <>
            {field(
              "method",
              "Payment method",
              r.lab ? ["Cash", "Card", "UPI", "Transfer"] : methods,
            )}
            {p.method !== "Cash" && field("ref", "Transaction reference")}
            {(a === "Collect payment" || (a === "Verify & pay" && !r.lab)) &&
              field(
                "second",
                "Split with (optional)",
                methods.filter((x) => x !== p.method),
                { required: false },
              )}
            {p.second && (
              <>
                {field("secondAmount", "Second amount (₹)", null, {
                  type: "number",
                  step: "0.01",
                  min: 0.01,
                })}
                {p.second !== "Cash" && field("secondRef", "Second reference")}
              </>
            )}
            {field("notes", "Notes (optional)", null, { required: false })}
          </>
        )}
        {a === "Dispute medicine" &&
          field(
            "line",
            "Dispensed medicine",
            r.lines
              .filter((x) => x.rx && !x.cancelled && x.qty > (x.returned || 0))
              .map((x) => [x.id, x.name + " · " + x.batch]),
          )}
        {a === "Request cancellation" &&
          field(
            "line",
            "Charge",
            r.lines
              .filter((x) => !x.cancelled && !x.rx)
              .map((x) => [x.id, x.name + " · " + rupees(x.net)]),
          )}
        {[
          "Request discount",
          "Dispute medicine",
          "Confirm supply",
          "Request refund",
          "Request cancellation",
          "Request deferral",
          "Approve",
          "Reject",
          "Return for correction",
          "Return medicine",
          "Cancel prescription",
          "Correct prescription",
          "Hold",
          "Reassign",
          "Release reservation",
          "Release assignment",
        ].includes(a) &&
          field(
            "reason",
            a === "Correct prescription" ? "Corrected instructions" : "Reason",
          )}
        {service && (
          <>
            {field("name", "Service name")}
            {field("category", "Category")}
            {field("sub", "Subcategory")}
            {field("unit", "Billing unit")}
            {field("rate", "Price (₹)", null, {
              type: "number",
              min: 0.01,
              step: 0.01,
            })}
            {field("from", "Effective date", null, { type: "date" })}
            {field("tax", "Configured tax (%)", null, {
              type: "number",
              min: 0,
              max: 100,
              step: 0.01,
            })}
            {field("limit", "Discount limit (%)", null, {
              type: "number",
              min: 0,
              max: 100,
            })}
            {field("active", "Availability", ["Active", "Inactive"])}
            {field("policy", "Payment policy", ["Standard", "Prepaid"])}
            {field(
              "base",
              "Override default service (optional)",
              list(s)
                .filter(
                  (x) =>
                    !x.base &&
                    x.code !== p.code &&
                    !["S4", "S5", "S6"].includes(x.code),
                )
                .map((x) => [x.code, x.name]),
              { required: false },
            )}
            {["type", "department", "doctor", "description"].map((k) =>
              field(
                k,
                k + " (optional)",
                k === "type"
                  ? ["OPD", "IPD", "Emergency", "ICU", "Surgery", "Direct"]
                  : k === "doctor"
                    ? s.providers
                    : k === "department"
                      ? s.settings.departments
                      : null,
                { required: false },
              ),
            )}
          </>
        )}
        {a === "Import demo bills" && (
          <p>
            Add 12 labelled demo accounts to this facility, including paid,
            deferred and refund examples. This one-time import affects local
            billing totals. Existing bills and stock stay unchanged. Imported
            historical payments have no general ledger postings.
          </p>
        )}
        {a === "Reassign" && (
          <p>
            Return this bill to the unassigned queue for another authorized
            employee.
          </p>
        )}
        {a === "Confirm handover" && (
          <p>
            Confirm only after checking the UHID and delivering the invoice and
            available receipts.
          </p>
        )}
        {a === "Direct sale policy" && (
          <p>
            {s.allowDirect ? "Disable" : "Enable"} pharmacist-confirmed direct
            sales at this facility?
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="ac-row">
          <Button type="button" variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button disabled={busy}>{a === "Verify & pay" ? "Confirm payment" : "Confirm"}</Button>
        </div>
      </form>
    </Popup>
  );
}
