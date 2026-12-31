import { Link, Navigate } from "react-router-dom";
import { useState } from "react";
import dayjs from "dayjs";
import { Panel, Pick, SearchInput, EmptyState } from "@/components/common";
import { Button } from "@/components/ui/button";
import { RecordCard, RecordGrid } from "@/components/RecordCards";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Stethoscope,
  UserRound,
  CalendarDays,
  ListFilter,
  Settings2,
  ArrowUp,
  ArrowDown,
  ChevronRight,
  ChevronLeft,
  LayoutGrid,
  X,
} from "lucide-react";
import { human, format } from "../services/calculations";
import "./worklist.css";

const label = (k) => (k === "uhid" ? "UHID" : k === "id" ? "ID" : human(k));
const display = (v, k) =>
  ["date", "appointmentDate"].includes(k) && v
    ? dayjs(v).format("DD MMM YYYY")
    : format(v, k);
const appointmentRow = (r) =>
  r.id.startsWith("APPOINTMENTS-") ||
  r.categoryKey === "appointments" ||
  (!r.categoryKey && !!r.uhid);
const isAppointment = (rows) => rows.some(appointmentRow);
const pageSize = 9;
export function Status({ value }) {
  const tone = /Critical|Rejected|Failed|Out of stock|Cancelled/.test(value)
    ? "text-destructive bg-destructive/10"
    : /Pending|High|Low stock|Waiting/.test(value)
      ? "text-[var(--warning)] bg-amber-500/10"
      : /Available|Released|Success|Completed|Approved|Confirmed/.test(value)
        ? "text-[var(--success)] bg-[var(--positive)]"
        : /Checked in|In consultation/.test(value)
          ? "text-blue-700 bg-blue-500/10 dark:text-blue-300"
          : "bg-muted text-muted-foreground";
  return (
    <Badge
      variant="secondary"
      className={
        "rounded-full border-0 px-2.5 py-1 gap-1.5 text-[11px] font-medium " +
        tone
      }
    >
      <span className="size-1.5 rounded-full bg-current" />
      {value}
    </Badge>
  );
}
function registryColor(row) {
  if (row.admission === "Discharged") return "slate";
  if (row.condition === "Critical" || row.urgency === "Critical") return "rose";
  if (row.ward === "ICU") return "amber";
  if (row.patientType === "IPD") return "violet";
  return row.appointmentTime ? "teal" : "blue";
}

function DashboardRecord({ row, fields, view }) {
  if (row.categoryKey && row.uhid) {
    const kind = row.categoryKey,
      appt = kind === "appointments",
      opd = row.patientType === "OPD",
      discharged = row.admission === "Discharged",
      total = kind === "patients",
      patientCard = [
        "registry",
        "patients",
        "beds",
        "encounters",
        "admissions",
      ].includes(kind);
    const keys =
      discharged && !appt
        ? [
            "contact",
            "age",
            "admittedOn",
            "reason",
            "previousCondition",
            "dischargedOn",
            "previousTreatmentSummary",
            "location",
          ]
        : kind === "emergencyCases"
          ? ["acuity", "status", "date", "time", "wait", "contact"]
          : appt
            ? ["date", "time", "checkIn", "checkedInAt", "contact", "reason"]
            : opd
              ? [
                  "contact",
                  "age",
                  "condition",
                  "reason",
                  "appointmentDate",
                  "appointmentTime",
                  "appointmentStatus",
                  "appointmentDoctor",
                  "location",
                  "wait",
                ]
              : [
                  "contact",
                  "age",
                  "gender",
                  "admission",
                  "condition",
                  "ward",
                  "room",
                  "bed",
                  "admittedOn",
                  "reason",
                ];
    return (
      <RecordCard
        to={"/patients/" + encodeURIComponent(row.uhid)}
        className={
          patientCard ? "registry-card registry-" + registryColor(row) : ""
        }
        title={row.patientName || row.uhid}
        person={row.patientName}
        subtitle={[
          "UHID · " + row.uhid,
          row.department,
          appt ? row.type : opd ? "OPD" : row.patientType,
        ]
          .filter(Boolean)
          .join(" · ")}
        status={
          discharged && !appt
            ? "Discharged"
            : kind === "emergencyCases"
              ? row.acuity
              : !opd && !appt
                ? row.admission
                : total || kind === "registry"
                  ? row.urgency || row.appointmentStatus
                  : row.status || row.admission
        }
        meta={appt ? row.id : row.speciality}
        fields={keys
          .filter(
            (k) =>
              fields.includes(k) &&
              row[k] != null &&
              (k !== "appointmentDoctor" ||
                !fields.includes("doctor") ||
                (!total && row.doctor !== row.appointmentDoctor)),
          )
          .map((k) => [
            k === "dischargedOn"
              ? "Discharge date/time"
              : k === "admittedOn"
                ? "Admission date"
                : k === "condition" && row.ward === "ICU"
                  ? "Current condition"
                  : k === "location" && discharged
                    ? "Last care location"
                    : k === "reason" && !opd && !appt
                      ? "Admission reason"
                      : label(k),
            k === "contact" &&
            appt &&
            row.checkIn === "Not arrived" &&
            /\d/.test(row.contact) ? (
              <a
                className="relative z-10 text-primary underline"
                href={"tel:" + row.contact}
              >
                Call {row.contact}
              </a>
            ) : (
              row[k]
            ),
          ])}
        action={
          appt && row.checkIn === "Not arrived" ? (
            <Link
              className="record-link"
              to={"/work/4?record=" + encodeURIComponent(row.id)}
            >
              Manage booking
            </Link>
          ) : undefined
        }
      >
        {fields.includes("doctor") && (
          <div className="assigned-provider rounded-lg bg-background/70 p-3 text-sm">
            {patientCard && <Stethoscope size={19} aria-hidden="true" />}
            <small>Assigned doctor</small>
            <div className="font-semibold">{row.doctor}</div>
            {total &&
              fields.includes("appointmentDoctor") &&
              row.appointmentTime &&
              row.appointmentDoctor !== row.doctor && (
                <p>Appointment · {row.appointmentDoctor}</p>
              )}
          </div>
        )}
      </RecordCard>
    );
  }
  if (row.appointmentDoctor && (row.urgency || row.appointmentStatus)) {
    const show = (k) => fields.includes(k) && row[k];
    const slot = [
      show("appointmentDate") && display(row.appointmentDate, "date"),
      show("appointmentTime"),
    ]
      .filter(Boolean)
      .join(" · ");
    return (
      <RecordCard
        className="patient-visit"
        icon={UserRound}
        title={show("name") || show("id") || "Patient"}
        subtitle={[
          show("department"),
          show("speciality"),
          show("facility"),
          show("status"),
        ]
          .filter(Boolean)
          .join(" · ")}
        status={show("urgency") || show("appointmentStatus") || undefined}
        meta={[show("age") && "Age " + row.age, show("gender")]
          .filter(Boolean)
          .join(" · ")}
        onView={() => view(row)}
      >
        {(show("appointmentDoctor") || slot) && (
          <div className="patient-doctor">
            <Stethoscope size={18} aria-hidden="true" />
            <div>
              <small>
                {show("appointmentDoctor")
                  ? "Appointment doctor"
                  : "Appointment"}
              </small>
              {show("appointmentDoctor") && (
                <strong>{row.appointmentDoctor}</strong>
              )}
              {slot && <span>{slot}</span>}
            </div>
          </div>
        )}
        {(show("date") || show("time")) && (
          <small>
            Registration ·{" "}
            {[show("date") && display(row.date, "date"), show("time")]
              .filter(Boolean)
              .join(" · ")}
          </small>
        )}
      </RecordCard>
    );
  }
  const appointment = appointmentRow(row);
  if (appointment && row.uhid) {
    const show = (k) => fields.includes(k) && row[k];
    const title =
      show("patientName") || show("uhid") || show("id") || "Appointment";
    return (
      <RecordCard
        title={title}
        person={show("patientName") || null}
        icon={UserRound}
        subtitle={[
          show("uhid") && title !== row.uhid && "UHID · " + row.uhid,
          show("type"),
        ]
          .filter(Boolean)
          .join(" · ")}
        status={show("status")}
        meta={show("id") && row.id.replace("APPOINTMENTS-", "APT-")}
        fields={fields
          .filter(
            (k) =>
              ![
                "id",
                "patient",
                "patientName",
                "uhid",
                "type",
                "status",
                "doctor",
              ].includes(k) && row[k] != null,
          )
          .map((k) => [label(k), display(row[k], k)])}
        onView={() => view(row)}
      >
        {show("doctor") && (
          <div className="flex items-center gap-2 text-sm font-medium">
            <Stethoscope size={16} className="shrink-0 text-muted-foreground" />
            {row.doctor}
          </div>
        )}
      </RecordCard>
    );
  }
  const doctor = !!row.weeklySchedule || row.id.startsWith("DOCTORS-");
  const heading = [
    "name",
    "doctor",
    "title",
    "procedure",
    "medicine",
    "test",
    "task",
    "integration",
    "payer",
    "item",
    "category",
    "ward",
    "modality",
    "patient",
  ].find((k) => fields.includes(k) && row[k]);
  const title = heading ? row[heading] : row.id;
  const sub = doctor
    ? ["department", "speciality"]
    : appointment
      ? ["type", "patient"]
      : ["department", "speciality"];
  const subtitle = sub
    .filter((k) => fields.includes(k) && k !== heading)
    .map((k) => row[k])
    .filter(Boolean)
    .join(" · ");
  const critical = ["priority", "acuity", "finding", "severity"].find(
    (k) =>
      fields.includes(k) && ["High", "Urgent", "Critical"].includes(row[k]),
  );
  const badge =
    critical ||
    ["availability", "status", "severity", "priority", "acuity"].find(
      (k) => fields.includes(k) && row[k],
    );
  const details = fields
    .filter((k) => k !== "weeklySchedule")
    .filter(
      (k) => ![heading, badge, "id", ...sub].includes(k) && row[k] != null,
    )
    .map((k) => [
      k === "shift" && doctor
        ? "Consultation hours"
        : k === "next"
          ? "Next slot"
          : label(k),
      display(row[k], k),
    ]);
  return (
    <RecordCard
      title={title}
      person={heading === "doctor" ? title : null}
      status={row[badge]}
      subtitle={subtitle}
      fields={details}
      meta={
        fields.includes("id") && title !== row.id
          ? row.id.replace("APPOINTMENTS-", "APT-")
          : "Record details"
      }
      onView={() => view(row)}
    >
      {row.weeklySchedule && <ScheduleLink row={row} />}
      {doctor && fields.includes("weeklySchedule") && (
        <div className="rounded-lg bg-background/70 p-3 text-sm">
          <strong>Weekly consultation hours</strong>
          <p className="whitespace-pre-line mt-1">{row.weeklySchedule}</p>
        </div>
      )}
    </RecordCard>
  );
}
export function Worklist({ rows, title, open }) {
  const appointment = isAppointment(rows);
  const fields = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter(
    (k) => k !== "categoryKey",
  );
  const grouped =
    ["encounters", "beds"].includes(rows[0]?.categoryKey) &&
    rows.every((r) => r.doctor);
  const defaults =
    appointment && !rows[0]?.categoryKey
      ? [
          "id",
          "patientName",
          "uhid",
          "doctor",
          "patient",
          "date",
          "time",
          "type",
          "status",
        ]
      : fields.filter(
          (k) =>
            ![
              "facility",
              ...(rows[0]?.shift ? [] : ["speciality"]),
              "actor",
              "role",
              "description",
              "assignedRole",
            ].includes(k),
        );
  const [visible, change] = useState(null),
    [q, search] = useState(""),
    [filters, set] = useState({}),
    [sort, order] = useState([grouped ? "doctor" : "", 1]),
    [page, go] = useState(0),
    [selected, view] = useState(null);
  const fieldsShown = (visible || defaults).filter((k) => fields.includes(k));
  const name = (k) =>
    appointment
      ? {
          id: "Appointment",
          date: "Schedule",
          doctor: "Doctor",
          type: "Visit type",
        }[k] || label(k)
      : label(k);
  const options = [
    "doctor",
    "checkIn",
    "admission",
    "patientType",
    "urgency",
    "availability",
    "appointmentDoctor",
    "status",
    "department",
    "speciality",
    "severity",
    "category",
    "date",
  ].filter((k) => fields.includes(k));
  const active = Object.entries(filters).filter(([, v]) => v);
  const doctorGroups = grouped ? Object.groupBy(rows, (r) => r.doctor) : null;
  const matches = rows.filter(
    (r) =>
      (!q ||
        Object.values(r)
          .join(" ")
          .toLowerCase()
          .replace("appointments-", "apt-")
          .includes(q.toLowerCase().replace("appointments-", "apt-"))) &&
      active.every(([k, v]) => r[k] === v),
  );
  if (sort[0])
    matches.sort(
      (a, b) =>
        sort[1] *
        String(a[sort[0]]).localeCompare(String(b[sort[0]]), "en", {
          numeric: true,
        }),
    );
  const last = Math.ceil(matches.length / pageSize) - 1,
    current = Math.max(0, Math.min(page, last)),
    start = current * pageSize;
  const update = (k, v) => {
    go(0);
    set({ ...filters, [k]: v });
  };
  function sortBy(k) {
    go(0);
    order([k, sort[0] === k ? -sort[1] : 1]);
  }
  return (
    <div className="records">
      <div className="record-toolbar">
        <SearchInput
          value={q}
          onChange={(v) => {
            go(0);
            search(v);
          }}
          placeholder={
            appointment
              ? "Search patient, UHID, doctor or appointment"
              : "Search records"
          }
        />
        <div className="record-sort">
          <Pick
            options={fields.map(name)}
            label="Sort by"
            value={sort[0] ? name(sort[0]) : ""}
            onChange={(v) => sortBy(fields.find((k) => name(k) === v) || "")}
          />
          {sort[0] && (
            <Button
              variant="ghost"
              aria-label="Reverse order"
              onClick={() => sortBy(sort[0])}
            >
              {sort[1] === 1 ? <ArrowUp /> : <ArrowDown />}
            </Button>
          )}
        </div>
        {options.length > 0 && (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" aria-label="Filters">
                <ListFilter />
                <span>Filters</span>
                {active.length || ""}
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="grid gap-3 max-h-[70vh] overflow-auto"
            >
              <div className="flex items-center justify-between">
                <b>Filters</b>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    set({});
                    go(0);
                  }}
                >
                  Clear all
                </Button>
              </div>
              {options.map((k) =>
                doctorGroups && k === "doctor" ? (
                  <div
                    key={k}
                    className="grid gap-1.5 text-xs [&_button]:w-full"
                  >
                    Doctors
                    <Pick
                      label="All doctors"
                      options={Object.keys(doctorGroups).sort((a, b) =>
                        a.localeCompare(b),
                      )}
                      formatOption={(doctor) =>
                        doctor + " · " + doctorGroups[doctor].length
                      }
                      value={filters.doctor}
                      onChange={(v) => update(k, v)}
                    />
                  </div>
                ) : (
                  <div
                    key={k}
                    className="grid gap-1.5 text-xs [&_button]:w-full"
                  >
                    {label(k)}
                    <Pick
                      label={"All " + label(k).toLowerCase()}
                      options={[
                        ...new Set(rows.map((r) => r[k]).filter(Boolean)),
                      ]}
                      value={filters[k]}
                      onChange={(v) => update(k, v)}
                    />
                  </div>
                ),
              )}
            </PopoverContent>
          </Popover>
        )}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" aria-label="Card fields">
              <Settings2 />
              <span>Card fields</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="grid gap-3 max-h-80 overflow-auto w-56"
          >
            <b>Card fields</b>
            {fields.map((k) => (
              <label className="flex gap-2 items-center" key={k}>
                <Checkbox
                  disabled={fieldsShown.length === 1 && fieldsShown.includes(k)}
                  checked={fieldsShown.includes(k)}
                  onCheckedChange={(v) =>
                    change(
                      v
                        ? [...fieldsShown, k]
                        : fieldsShown.filter((x) => x !== k),
                    )
                  }
                />
                {name(k)}
              </label>
            ))}
            <Button variant="secondary" onClick={() => change(null)}>
              Reset fields
            </Button>
          </PopoverContent>
        </Popover>
        {open && (
          <Button variant="ghost" onClick={() => open(title, matches)}>
            View all ({matches.length})
          </Button>
        )}
      </div>
      {fields.includes("careGroup") && (
        <div
          role="group"
          aria-label="Patient groups"
          className="flex flex-wrap gap-2"
        >
          {["", "OPD", "IPD", "ICU", "Discharged"].map((group) => {
            const selected = (filters.careGroup || "") === group;
            return (
              <Button
                key={group}
                size="sm"
                variant={selected ? "default" : "outline"}
                aria-pressed={selected}
                onClick={() => update("careGroup", group)}
              >
                {group || "All Patients"}
                <span className="text-xs tabular-nums opacity-80">
                  {group
                    ? rows.filter((r) => r.careGroup === group).length
                    : rows.length}
                </span>
              </Button>
            );
          })}
        </div>
      )}
      {active.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {active.map(([k, v]) => (
            <Button
              key={k}
              size="sm"
              variant="secondary"
              onClick={() => update(k, "")}
            >
              {label(k)} · {display(v, k)}
              <X />
            </Button>
          ))}
        </div>
      )}
      {!matches.length ? (
        <EmptyState />
      ) : (
        <>
          <RecordGrid>
            {matches.slice(start, start + pageSize).map((r) => (
              <DashboardRecord
                key={r.id}
                row={r}
                fields={fieldsShown}
                view={view}
              />
            ))}
          </RecordGrid>
          <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
            <span className="mr-auto">
              {start + 1}–{Math.min(start + pageSize, matches.length)} of{" "}
              {matches.length} records
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Previous page"
              disabled={!current}
              onClick={() => go(current - 1)}
            >
              <ChevronLeft />
            </Button>
            {current + 1} / {last + 1}
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Next page"
              disabled={current === last}
              onClick={() => go(current + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        </>
      )}
      {selected && (
        <RecordDialog
          title={title}
          selected={selected}
          close={() => view(null)}
        />
      )}
    </div>
  );
}
function RecordDialog({ title, selected, close }) {
  return (
    <Dialog open onOpenChange={close}>
      <DialogContent>
        <DialogTitle>{selected.doctor || selected.id}</DialogTitle>
        {selected.weeklySchedule && <ScheduleLink row={selected} />}
        <DialogDescription>{title} · Read-only detail</DialogDescription>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto">
          {Object.entries(selected).map(([k, v]) => (
            <div
              key={k}
              className="rounded-xl bg-muted/60 p-3 text-sm break-words"
            >
              <dt className="text-muted-foreground">{label(k)}</dt>
              <dd className="font-medium mt-1 whitespace-pre-line">
                {display(v, k)}
              </dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
export function Details({ detail, close }) {
  if (!detail) return null;
  const { title, rows } = detail,
    Icon = isAppointment(rows) ? CalendarDays : LayoutGrid;
  if (rows.length === 1 && rows[0].uhid)
    return <Navigate to={"/patients/" + encodeURIComponent(rows[0].uhid)} />;
  if (rows.length === 1)
    return <RecordDialog title={title} selected={rows[0]} close={close} />;
  return (
    <Sheet open onOpenChange={close}>
      <SheetContent
        className="w-full sm:max-w-[min(96vw,1120px)] gap-0"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          e.target.focus();
        }}
      >
        <SheetHeader className="flex-row items-center gap-3 border-b px-5 sm:px-7 py-5 pr-12">
          <span className="grid place-items-center rounded-xl bg-primary/10 text-primary size-10 shrink-0">
            <Icon size={20} />
          </span>
          <div>
            <SheetTitle className="text-xl tracking-tight">
              {title.charAt(0).toUpperCase() + title.slice(1)}
            </SheetTitle>
            <SheetDescription className="text-xs mt-0.5">
              {rows.length} {rows.length === 1 ? "record" : "records"} · Read
              only
            </SheetDescription>
          </div>
        </SheetHeader>
        <div className="overflow-y-auto p-4 sm:p-7">
          <Worklist {...detail} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
export function Widget({ title, rows, open, children }) {
  return (
    <Panel>
      <h2>{title}</h2>
      {children}
      <Worklist title={title} rows={rows} open={open} />
    </Panel>
  );
}

function ScheduleLink({ row }) {
  return (
    <Button asChild variant="outline" className="relative z-10">
      <Link to={"/work/4?view=today&doctor=" + encodeURIComponent(row.doctor)}>
        View Appointments
      </Link>
    </Button>
  );
}
