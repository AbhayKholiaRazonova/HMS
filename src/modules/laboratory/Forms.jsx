import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { catalogue, money, bill, live } from "./model";
import { register } from "./context";
import { eligible } from "./access";
import { reference } from "./workflow";

export function Input({ title, value = "", change, options, ...props }) {
  return (
    <label className="lab-field">
      <span>{title}</span>
      {options ? (
        <select
          value={value}
          onChange={(e) => change(e.target.value)}
          {...props}
        >
          {options.map((x) =>
            Array.isArray(x) ? (
              <option key={x[0]} value={x[0]}>
                {x[1]}
              </option>
            ) : (
              <option key={x}>{x}</option>
            ),
          )}
        </select>
      ) : (
        <input
          value={value}
          onChange={(e) => change(e.target.value)}
          {...props}
        />
      )}
    </label>
  );
}
export function Download({ file }) {
  return (
    file?.data && (
      <a href={file.data} download={file.name}>
        {file.name}
      </a>
    )
  );
}
function FileInput({ title, file, change }) {
  return (
    <div>
      <label className="lab-field">
        {title} · demo PDF or image, max 250 KB
        <input
          type="file"
          accept="application/pdf,image/png,image/jpeg"
          onChange={(e) => {
            const selected = e.target.files[0];
            if (!selected) return;
            if (
              selected.size > 250000 ||
              !["application/pdf", "image/png", "image/jpeg"].includes(
                selected.type,
              )
            ) {
              toast.error("Select a PDF, JPG or PNG under 250 KB");
              e.target.value = "";
              return;
            }
            const reader = new FileReader();
            reader.onload = () =>
              change({ name: selected.name, data: reader.result });
            reader.onerror = () => toast.error("Cannot read this file");
            reader.readAsDataURL(selected);
          }}
        />
      </label>
      {file && (
        <div className="filters">
          <Download file={file} />
          <Button variant="ghost" onClick={() => change(null)}>
            Remove attachment
          </Button>
        </div>
      )}
    </div>
  );
}
export function download(name, content) {
  const url = URL.createObjectURL(
    new Blob(["HMS DEMO · Fictional data only\n", content], {
      type: "text/plain",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name + ".txt";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function Invoice({ r }) {
  const b = bill(r);
  const invoice = [
    r.invoice,
    r.id,
    r.patient.name,
    r.patient.id,
    ...live(r).map((y) => y.name + " " + money(y.price)),
    "Discount " + (r.discount || 0) + "%",
    "Total " + money(b.total),
    "Paid " + money(b.paid),
    "Balance " + money(b.balance),
  ].join("\n");
  return (
    <div className="filters">
      {r.invoice && (
        <Button variant="outline" onClick={() => download(r.invoice, invoice)}>
          Download invoice
        </Button>
      )}
      {r.payments.map((y) => (
        <Button
          key={y.id}
          variant="outline"
          onClick={() =>
            download(
              y.id,
              [
                r.id,
                r.patient.id,
                y.id,
                new Date(y.time).toLocaleString(),
                y.method,
                y.ref,
                money(y.amount),
              ].join("\n"),
            )
          }
        >
          Receipt · {money(y.amount)}
        </Button>
      ))}
    </div>
  );
}
function Registration({ db, onSave }) {
  const [fields, set] = useState({
    "Appointment reminders": "No",
    Gender: "Female",
  });
  return (
    <div className="stack">
      <div className="lab-fields">
        {[
          "Full name",
          "Mobile",
          "Age",
          "Gender",
          "Address",
          "Emergency contact",
          "Appointment reminders",
        ].map((k) => (
          <Input
            key={k}
            title={k}
            value={fields[k]}
            change={(v) => set({ ...fields, [k]: v })}
            options={
              k === "Gender"
                ? ["Female", "Male", "Other"]
                : k === "Appointment reminders"
                  ? ["Yes", "No"]
                  : undefined
            }
          />
        ))}
      </div>
      <Button
        onClick={() => {
          try {
            onSave(register(db, fields));
          } catch (e) {
            toast.error(e.message);
          }
        }}
      >
        Register patient
      </Button>
    </div>
  );
}
export function Intake({ r, task, ctx, db, config, send, encounter, refresh }) {
  const doctor = eligible(ctx.actor, "Doctor") && !eligible(ctx.actor, "Desk");
  const [q, search] = useState(""),
    [create, toggle] = useState(false),
    [category, filter] = useState(""),
    [sub, select] = useState("");
  const [form, set] = useState(() => ({
    patient:
      r?.patient.id ||
      ctx.encounters.find((x) => x.id === encounter)?.patient ||
      "",
    encounter: r?.encounter || encounter || "",
    billingVisit: r?.billingVisit || "",
    source: r?.source || "Direct",
    doctor: r?.doctor || "",
    priority: r?.priority || "Routine",
    notes: r?.notes || "",
    instructions: r?.instructions || "",
    codes: r?.tests.map((t) => t.code) || [],
    attachment: r?.attachment,
  }));
  const update = (k, v) => set((f) => ({ ...f, [k]: v }));
  const people = ctx.patients.filter(
    (p) =>
      [p.name, p.mobile, p.id]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()) || p.id === form.patient,
  );
  const patient = people.find((x) => x.id === form.patient);
  const tests = [
    ...new Map(
      [...catalogue(config), ...(r?.tests || [])].map((x) => [x.code, x]),
    ).values(),
  ].filter((x) => doctor || form.source !== "Direct" || x.direct);
  const shown = tests.filter(
    (x) => (!category || x.category === category) && (!sub || x.sub === sub),
  );
  return (
    <div className="stack">
      <div className="filters">
        <h2>{doctor ? "Prescribe tests" : "Laboratory request"}</h2>
        {!doctor && (
          <Button variant="outline" onClick={() => toggle(!create)}>
            {create ? "Existing patient" : "New patient"}
          </Button>
        )}
      </div>
      {create ? (
        <Registration
          db={db}
          onSave={(id) => {
            refresh();
            set({ ...form, patient: id, billingVisit: "" });
            toggle(false);
            toast.success("Registered " + id);
          }}
        />
      ) : (
        <>
          <div className="lab-fields">
            <Input
              title="Find by name, UHID or mobile"
              value={q}
              change={search}
            />
            <Input
              title="Patient"
              value={form.patient}
              options={[
                ["", "Select patient"],
                ...people.map((x) => [x.id, x.name + " · " + x.id]),
              ]}
              change={(v) =>
                set({ ...form, patient: v, billingVisit: "", encounter: "" })
              }
            />
            {doctor ? (
              <Input
                title="Existing encounter"
                value={form.encounter}
                options={[
                  ["", "Choose encounter"],
                  ...ctx.encounters
                    .filter((x) => x.patient === form.patient)
                    .map((x) => [x.id, x.id + " · " + x.type + " · " + x.date]),
                ]}
                change={(v) => update("encounter", v)}
              />
            ) : (
              <Input
                title="Prescription source"
                value={form.source}
                options={["Direct", "External"]}
                change={(source) =>
                  set({ ...form, source, doctor: "", codes: [] })
                }
              />
            )}
            {!doctor &&
              ctx.billingVisits?.some((v) => v.patient === form.patient) && (
                <Input
                  title="Billing visit (optional)"
                  options={[
                    ["", "Separate service"],
                    ...Array.from(
                      new Set(
                        ctx.billingVisits
                          .filter((v) => v.patient === form.patient)
                          .map((v) => v.id),
                      ),
                    ).map((id) => [id, id]),
                  ]}
                  value={form.billingVisit}
                  change={(v) => update("billingVisit", v)}
                />
              )}
            {form.source === "External" && (
              <Input
                title="External doctor"
                value={form.doctor}
                change={(v) => update("doctor", v)}
              />
            )}
            <Input
              title="Priority"
              value={form.priority}
              change={(v) => update("priority", v)}
              options={["Routine", "Urgent", "Emergency"]}
            />
            <Input
              title="Clinical instructions"
              value={form.instructions}
              change={(v) => update("instructions", v)}
            />
            <Input
              title="Additional notes"
              value={form.notes}
              change={(v) => update("notes", v)}
            />
          </div>
          {patient && (
            <p>
              {[
                patient.id,
                patient.name,
                patient.age,
                patient.gender,
                patient.mobile,
                doctor && ctx.actor.name,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          <FileInput
            title="Prescription attachment"
            file={form.attachment}
            change={(v) => update("attachment", v)}
          />
          <div className="filters">
            <Input
              title="Category"
              value={category}
              change={(v) => {
                filter(v);
                select("");
              }}
              options={[
                ["", "All categories"],
                ...new Set(tests.map((x) => x.category)),
              ]}
            />
            <Input
              title="Subcategory"
              value={sub}
              change={select}
              options={[
                ["", "All subcategories"],
                ...new Set(
                  tests
                    .filter((x) => !category || x.category === category)
                    .map((x) => x.sub),
                ),
              ]}
            />
            <strong>
              {form.codes.length} selected ·{" "}
              {money(
                tests
                  .filter((x) => form.codes.includes(x.code))
                  .reduce((n, x) => n + x.price, 0),
              )}
            </strong>
          </div>
          <div className="lab-fields">
            {shown.map((x) => (
              <label key={x.code} className="lab-choice">
                <input
                  type="checkbox"
                  checked={form.codes.includes(x.code)}
                  onChange={(e) =>
                    update(
                      "codes",
                      e.target.checked
                        ? [...form.codes, x.code]
                        : form.codes.filter((y) => y !== x.code),
                    )
                  }
                />
                <span>
                  {x.name}
                  <small>
                    {x.code} · {x.kind} · {x.minutes} min
                  </small>
                </span>
                <b>{money(x.price)}</b>
              </label>
            ))}
          </div>
          <div className="filters">
            {["Save draft", "Generate", "Submit to billing"].map((a) => (
              <Button
                key={a}
                variant={a === "Submit to billing" ? "default" : "outline"}
                onClick={() => send(a, task, form)}
              >
                {a === "Generate" ? "Generate lab request" : a}
              </Button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
function Sample({ x, r, t, send }) {
  const [notes, set] = useState(""),
    [shared, choose] = useState("");
  const compatible = r.tests.filter(
    (y) =>
      y.sample &&
      y.code !== x.code &&
      y.sampleKind === x.sampleKind &&
      x.compatibility &&
      y.compatibility === x.compatibility &&
      t.codes.includes(y.code),
  );
  return (
    <div className="lab-box">
      <label>
        <input type="checkbox" disabled checked={!!x.sample} />{" "}
        <b>
          {x.code} · {x.name}
        </b>{" "}
        · {x.sampleKind} · {x.status}
      </label>
      <p>{x.instructions}</p>
      {x.sample ? (
        <div className="filters">
          <span>
            {x.sample.id} · {new Date(x.sample.time).toLocaleString()} ·{" "}
            {x.sample.by} · {x.sample.notes}
          </span>
          <Button
            variant="outline"
            onClick={() => {
              const frame = document.createElement("iframe");
              frame.style.cssText = "position:fixed;left:-10000px;top:0";
              document.body.append(frame);
              const doc = frame.contentDocument;
              const pre = doc.createElement("pre");
              pre.textContent = [
                "DEMO SAMPLE",
                r.patient.id,
                x.sample.id,
                x.sampleKind,
                x.code,
                new Date(x.sample.time).toLocaleString(),
              ].join("\n");
              doc.body.append(pre);
              const bars = doc.createElement("div");
              bars.style.cssText = "display:flex;gap:1px;height:34px";
              for (const char of x.sample.id) {
                for (const bit of char
                  .charCodeAt(0)
                  .toString(2)
                  .padStart(7, "0")) {
                  const bar = doc.createElement("span");
                  bar.style.borderLeft =
                    (bit === "1" ? "2px" : "1px") + " solid black";
                  bars.append(bar);
                }
              }
              doc.body.append(bars, "Demo barcode · use printed sample ID");
              frame.contentWindow.print();
              setTimeout(() => frame.remove(), 3000);
            }}
          >
            Print sample label
          </Button>
        </div>
      ) : (
        <div className="filters">
          {sampleSupply(x.sampleKind) && <small>{shared ? "Shared sample · no extra container" : "Stock usage: 1 × " + sampleSupply(x.sampleKind)}</small>}
          <Input title="Collection notes" value={notes} change={set} />
          {!!compatible.length && (
            <Input
              title="Compatible sample"
              value={shared}
              change={choose}
              options={[
                ["", "New sample"],
                ...compatible.map((y) => [y.sample.id, y.sample.id]),
              ]}
            />
          )}
          <Button onClick={() => send("Collect", t, { notes, shared }, x.code)}>
            Mark sample collected
          </Button>
        </div>
      )}
    </div>
  );
}
export function Values({ version }) {
  return (
    <div className="lab-box">
      {version.values.map((v, i) => (
        <p key={i}>
          {v.name} ·{" "}
          <b>
            {v.value || "Attachment"} {v.unit}
          </b>{" "}
          · Reference: {v.reference}
        </p>
      ))}
      <p>{version.observations}</p>
      <p>{version.remarks}</p>
      <Download file={version.file} />
    </div>
  );
}
export function Work({ r, t, ctx, config, send, db, refresh }) {
  const items = live(r).filter((y) => t.codes.includes(y.code)),
    x = items[0],
    v = x?.versions.at(-1);
  const [p, set] = useState({
    discount: 0,
    method: "Cash",
    exception: config.exceptions[0],
    remarks: v?.remarks || "",
    notes: x?.observation || "",
    values: x?.draft?.values.map((a) => a.value) || [],
    machine: x?.draft?.file,
    critical: x?.draft?.critical || false,
    observations: x?.draft?.observations || "",
  });
  const update = (k, val) => set((s) => ({ ...s, [k]: val }));
  const field = (key, title, options) => (
    <Input
      title={title}
      value={p[key]}
      options={options}
      change={(value) => update(key, value)}
    />
  );
  const button = (a, title = a, disabled = false) => (
    <Button disabled={disabled} onClick={() => send(a, t, p)}>
      {title}
    </Button>
  );
  const b = bill(r);
  if (t.intake)
    return <Intake {...{ r, ctx, db, config, send, refresh }} task={t} />;
  if (t.team === "Billing")
    return (
      <div className="stack">
        <p>
          Gross {money(b.gross)} · Payable {money(b.total)} · Paid{" "}
          {money(b.paid)} · Balance {money(b.balance)} · {b.status}
        </p>
        <div className="filters">
          {field("reason", "Reason for return, discount or exception")}
          {!r.invoice ? (
            <>
              {field("discount", "Discount % · max " + config.maxDiscount)}
              {button("Generate invoice")}
            </>
          ) : (
            <>
              {!b.cleared && (
                <>
                  {field("amount", "Payment amount")}
                  {field("method", "Method", [
                    "Cash",
                    "Card",
                    "UPI",
                    "Transfer",
                  ])}
                  {field("ref", "Reference")}
                  {button("Record payment")}
                  {config.exceptions.length > 0 && !r.pendingException && (
                    <>
                      {field(
                        "exception",
                        "Policy exception",
                        config.exceptions,
                      )}
                      {button("Request exception")}
                    </>
                  )}
                </>
              )}
              {r.pendingException && (
                <p>Awaiting admin · {r.pendingException}</p>
              )}
              {r.exception && <p>Approved · {r.exception}</p>}
              {button(
                "Complete billing and forward",
                "Complete billing and forward",
                !b.cleared || b.balance < 0,
              )}
            </>
          )}
          {!b.paid && button("Return for correction")}
        </div>
      </div>
    );
  if (t.team === "Collection")
    return !t.checklist ? (
      button("Generate checklist", "Generate test checklist")
    ) : (
      <div className="stack">
        {items.map((y) => (
          <Sample key={y.code} x={y} {...{ r, t, send }} />
        ))}
        {button(
          "Forward collected",
          "Forward collected samples",
          !items.some((y) => y.sample && !y.sent),
        )}
      </div>
    );
  if (t.team === "Doctor")
    return (
      <div className="filters">
        {field("notes", "Clinical observation")}
        {button("Save observation")}
        {button("Mark reviewed")}
        <Link
          to={
            ctx.encounters.find((a) => a.id === r.encounter)?.local
              ? "/work/" +
                ctx.encounters.find((a) => a.id === r.encounter).local +
                "?record=" +
                r.encounter
              : "/patients/" + r.patient.id
          }
        >
          Continue care
        </Link>
      </div>
    );
  if (["Testing", "Imaging"].includes(t.team))
    return (
      <div className="stack">
        {x.sample && (
          <p>
            {x.sample.id} · {x.sample.type} ·{" "}
            {new Date(x.sample.time).toLocaleString()} · {x.sample.by} ·{" "}
            {x.sample.notes}
          </p>
        )}
        {!t.confirmed ? (
          button(t.team === "Testing" ? "Confirm receipt" : "Confirm screening")
        ) : !t.testing ? (
          button("Start test")
        ) : (
          <>
            <div className="lab-fields">
              {x.params.map((a, i) =>
                a.type === "Attachment" ? null : (
                  <Input
                    key={i}
                    title={
                      a.name +
                      " " +
                      a.unit +
                      " · " +
                      a.type +
                      " · Reference: " +
                      reference(a, r.patient)
                    }
                    value={p.values[i] || ""}
                    change={(value) => {
                      const values = [...p.values];
                      values[i] = value;
                      update("values", values);
                    }}
                  />
                ),
              )}
            </div>
            <FileInput
              title="Machine report"
              file={p.machine}
              change={(v) => update("machine", v)}
            />
            {field("observations", "Observations")}
            <label>
              <input
                type="checkbox"
                checked={p.critical}
                onChange={(e) => update("critical", e.target.checked)}
              />{" "}
              Flag for urgent acknowledgement
            </label>
            <div className="filters">
              {button("Save result draft")}
              {button("Submit for verification")}
            </div>
          </>
        )}
        {t.team === "Testing" && (
          <div className="filters">
            {field("reason", "Recollection reason")}
            {button("Request recollection")}
          </div>
        )}
      </div>
    );
  return (
    <div className="stack">
      <strong>
        Submitted by {v.by} · {v.sample} {v.critical && " · Critical flag"}
      </strong>
      <Values version={v} />
      <div className="filters">
        {!v.approved && field("remarks", "Review remarks and interpretation")}
        {!v.approved
          ? button("Approve")
          : !v.authorized
            ? button("Authorize")
            : button("Release", "Release report")}
        {!v.approved && button("Save remarks")}
        {field("reason", "Correction or retest reason")}
        {button("Return for correction")}
        {button("Request retest")}
      </div>
    </div>
  );
}
import { sampleSupply } from "../supplies";
