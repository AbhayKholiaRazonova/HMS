import { clearance } from "../billing/treatment";
import { records } from "../billing/service";
import { read as labState } from "../laboratory/store";
import Supplies from "../Supplies.jsx";
import { ExternalForm, ExternalReports } from "./ExternalReports";
import { labAccess } from "../laboratory/access";
import { arrival } from "./patientIndex";
import BedAvailability from "./BedAvailability";
import ReminderConsent from "./ReminderConsent";
import RegistrationDoctors from "./RegistrationDoctors";
import BookingOverview, { BookingExport } from "./BookingOverview";
import { Timeline, Receipts } from "./Timeline";
import { Automation, Calendar, Safety, Documents, Statements } from "./Tools";
import { PatientContextHeader } from "./Context";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useState, useEffect } from "react";
import { useForm, useWatch, Controller } from "react-hook-form";
import { Link, Navigate, useParams, useOutletContext } from "react-router-dom";
import { toast } from "sonner";
import { Activity, ArrowRight, Plus, RefreshCw, Printer } from "lucide-react";
import { useAuth } from "@/app/store";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  PageHeader,
  Panel,
  Pick,
  Field,
  SearchInput,
  StatusBadge,
  ConfirmDialog,
} from "@/components/common";
import { CardCollection } from "@/components/RecordCards";
import { dataset } from "../dashboard/services/dashboardService";
import { modulesFor, allowed, names, actions, match, mapping } from "./flows";
import {
  canMarkNoShow,
  visible,
  choices,
  numeric,
  cash,
  money,
} from "./engine";
import { can, pharmacy } from "../billing/access";
import { readState, save, inbox } from "./service";
import Insights from "./Insights";
const path = (m) => "/work/" + m;
const display = (k, v) =>
  cash.includes(k) || k.includes(" · M") ? money(v) : String(v);
const pairs = (data) =>
  Object.entries(data).map(([k, v]) => [k, display(k, v)]);
function Details({ data }) {
  return (
    <dl className="detail-facts grid gap-4 sm:grid-cols-2">
      {pairs(data).map(([k, v]) => (
        <div
          key={k}
          className="min-w-0 break-words rounded-xl bg-muted/50 px-4 py-3"
        >
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd className="font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
function Entry({ a, s, user, row, submit, close }) {
  const registering = a.label === "Register patient";
  const [selection, choose] = useState({
    department: "",
    doctor: "",
    date: s.day,
  });
  const { control, handleSubmit } = useForm();
  const opts = choices(s, user, row);
  const provider =
    useWatch({ control, name: "Provider" }) || row?.data.Provider;
  const day = useWatch({ control, name: "Date" }) || row?.data.Date;
  const [error, setError] = useState("");
  const [review, confirm] = useState(null);
  const slots = s.rows.filter(
    (r) =>
      [4, 21].includes(r.module) &&
      r.data.Provider === provider &&
      r.data.Date === day &&
      r.status !== "Cancelled" &&
      r.id !== row?.id,
  );
  const inline =
    user.roles.includes("DOCTOR") && [4, 5, 6, 7, 9].includes(row?.module);
  const simple =
    inline &&
    [
      "Start consultation",
      "Document assessment",
      "Complete hospital visit",
    ].includes(a.label);
  const content = (
    <>
      {" "}
      {registering && (
        <p className="text-sm text-muted-foreground">
          Patient number (UHID) is generated automatically after confirmation.
        </p>
      )}
      <form
        className="grid gap-4"
        onSubmit={handleSubmit((values) => {
          if (!review && !simple) {
            if (registering && !selection.department) {
              setError("Select a department");
              return;
            }
            setError("");
            confirm(
              registering
                ? {
                    Department: selection.department,
                    ...(selection.doctor
                      ? { "Preferred doctor": selection.doctor }
                      : {}),
                    ...values,
                  }
                : values,
            );
            return;
          }
          try {
            submit(review || values);
          } catch (e) {
            setError(
              e.name === "ZodError"
                ? "Complete all fields using 1–500 characters."
                : e.message,
            );
            confirm(null);
          }
        })}
      >
        {review ? (
          <>
            <p>Review before confirming. This action will be logged.</p>
            <Details data={review} />
          </>
        ) : (
          <>
            {" "}
            {registering && (
              <RegistrationDoctors
                s={s}
                user={user}
                selection={selection}
                onChange={(v) => {
                  choose(v);
                  setError("");
                }}
              />
            )}
            <div
              className={
                registering ? "grid gap-4 sm:grid-cols-2" : "grid gap-4"
              }
            >
              {registering && (
                <Controller
                  name="Reason for visit"
                  control={control}
                  defaultValue=""
                  render={({ field }) => (
                    <Field
                      {...field}
                      label="Reason for visit / symptoms"
                      maxLength={500}
                    />
                  )}
                />
              )}
              {a.fields.map((k) => (
                <Controller
                  key={k}
                  name={k}
                  control={control}
                  defaultValue={a.prefill?.[k] ?? (k === "Date" ? s.day : "")}
                  rules={{ required: true }}
                  render={({ field, fieldState }) => (
                    <div
                      className={
                        k === "Appointment reminders"
                          ? "grid gap-1.5 sm:col-span-2"
                          : "grid gap-1.5"
                      }
                    >
                      {k === "Appointment reminders" ? (
                        <ReminderConsent
                          value={field.value}
                          onChange={field.onChange}
                        />
                      ) : k === "Safety checks" ? (
                        <Safety
                          items={s.settings.checks[a.label]}
                          field={field}
                        />
                      ) : opts[k] ? (
                        <>
                          <p className="text-sm font-medium">{k}</p>
                          <Pick
                            label={"Select " + k}
                            value={field.value}
                            onChange={field.onChange}
                            options={opts[k]}
                          />
                          {!opts[k].length && (
                            <small>
                              No eligible {k.toLowerCase()} available.
                            </small>
                          )}
                        </>
                      ) : (
                        <Field
                          {...field}
                          required
                          placeholder={
                            k === "Vitals"
                              ? "Systolic / diastolic / pulse / SpO₂"
                              : inline
                                ? {
                                    History:
                                      "Reason for visit and relevant history",
                                    Examination: "Record examination findings",
                                    Diagnosis: "Enter your assessment",
                                    Plan: "Treatment and next steps",
                                    Summary: "Summarise this consultation",
                                    "Follow up":
                                      "When should the patient return?",
                                    Reason: "Why is admission needed?",
                                  }[k]
                                : undefined
                          }
                          label={k}
                          type={
                            k === "Dose slot"
                              ? "datetime-local"
                              : numeric.includes(k)
                                ? "number"
                                : [
                                      "Date",
                                      "Expected delivery",
                                      "Expiry",
                                      "Follow-up date",
                                    ].includes(k)
                                  ? "date"
                                  : k === "Time"
                                    ? "time"
                                    : k === "Mobile"
                                      ? "tel"
                                      : "text"
                          }
                        />
                      )}
                      {k === "Time" &&
                        provider &&
                        slots.map((x) => (
                          <small key={x.id}>
                            {x.module === 21 ? "Scheduled session" : "Booked"} ·{" "}
                            {x.data.Time} {x.data["Department name"]}
                          </small>
                        ))}
                      {fieldState.error && (
                        <small className="text-destructive">Required</small>
                      )}
                    </div>
                  )}
                />
              ))}
            </div>
          </>
        )}
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <div className="filters">
          <Button
            disabled={registering && !selection.department}
            key={review ? "confirm" : "review"}
            type="submit"
          >
            {review
              ? "Confirm"
              : simple
                ? a.label === "Document assessment"
                  ? "Save assessment"
                  : a.label
                : "Review"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => (review ? confirm(null) : close())}
          >
            {review ? "Back" : "Cancel"}
          </Button>
        </div>
      </form>
    </>
  );
  if (inline)
    return (
      <Panel>
        <h2 className="mb-4 text-xl font-semibold">{doctorLabel(a.label)}</h2>
        {content}
      </Panel>
    );
  return (
    <Dialog open onOpenChange={(v) => !v && close()}>
      <DialogContent
        className={
          registering
            ? "max-h-[90dvh] overflow-auto sm:max-w-2xl"
            : "max-h-[90dvh] overflow-auto"
        }
      >
        <DialogTitle>{a.label}</DialogTitle>
        <DialogDescription>
          {row?.patient || s.facility} · Synthetic data only
        </DialogDescription>
        {content}{" "}
      </DialogContent>
    </Dialog>
  );
}
function ExistingPatient({ rows, close }) {
  const [query, search] = useState("");
  const matches = rows.filter(
    (r) =>
      r.status === "Registered" &&
      [r.id, r.data["Full name"], r.data.Mobile]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent>
        <DialogTitle>Existing Patient</DialogTitle>
        <DialogDescription>
          Select a registered patient to book an appointment with their existing
          UHID.
        </DialogDescription>
        <SearchInput
          value={query}
          onChange={search}
          placeholder="Search name, UHID or phone"
        />
        <div className="grid max-h-[50vh] overflow-y-auto divide-y">
          {matches.map((r) => (
            <Link
              key={r.id}
              className="flex items-center justify-between gap-3 p-3 hover:bg-muted"
              to={"/booking?patient=" + encodeURIComponent(r.id)}
            >
              <span>
                <strong>{r.data["Full name"]}</strong>
                <br />
                <small>
                  {r.id} · {r.data.Mobile}
                </small>
              </span>
              <span className="text-sm font-medium text-primary">
                Book appointment →
              </span>
            </Link>
          ))}
          {!matches.length && (
            <p role="status">No matching registered patient.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Operations({ item }) {
  const { user } = useAuth(),
    { module } = useParams(),
    dependent = useOutletContext();
  const [db, setDb] = useState(null),
    [fail, setFail] = useState(false);
  const list = modulesFor(user);
  const [params] = useSearchParams();
  const record = params.get("record");
  const preferred = mapping[item?.permission.split(".")[0]];
  const m = module
    ? Number(module)
    : item && list.includes(preferred)
      ? preferred
      : 0;
  useEffect(() => {
    dataset()
      .then(setDb)
      .catch(() => setFail(true));
  }, []);
  if (m === 14)
    return (
      <Navigate
        replace
        to={
          can(user, "view")
            ? "/accounts" + (record ? "?id=" + encodeURIComponent(record) : "")
            : "/403"
        }
      />
    );
  if (module && !allowed(user, m)) return <Navigate to="/403" replace />;
  if (fail) return <Panel>Unable to load records. Refresh to retry.</Panel>;
  if (!db) return <Panel>Loading workspace…</Panel>;
  return (
    <Board
      key={[m, user.id, user.facility, dependent, record].join("-")}
      {...{ db, m, user, list, dependent, record }}
    />
  );
}
function BookingActions({ booking, day, user, open }) {
  const [, refresh] = useState(0);
  useEffect(() => {
    if (booking.data.Date !== day || canMarkNoShow(booking, day)) return;
    const timer = setInterval(() => refresh((n) => n + 1), 15000);
    return () => clearInterval(timer);
  }, [booking, day]);
  return (
    <div className="relative z-10 flex flex-wrap gap-2">
      {actions
        .filter(
          (a) => a.module === 4 && a.from === "Booked" && match(user, a.by),
        )
        .map((a) => {
          const early =
            a.label === "Mark no-show" && !canMarkNoShow(booking, day);
          return (
            <Button
              key={a.label}
              size="sm"
              variant={a.label === "Check in" ? "default" : "outline"}
              disabled={early}
              title={early ? "Available after the appointment time" : undefined}
              onClick={() => open(a)}
            >
              {a.label === "Mark no-show" ? "Mark as No-show" : a.label}
            </Button>
          );
        })}
    </div>
  );
}
function doctorLabel(label) {
  return (
    {
      "Document assessment": "Add examination & diagnosis",
      "Sign encounter": "Finish consultation",
    }[label] || label
  );
}
function Board({ db, m, user, list, dependent, record }) {
  const navigate = useNavigate();
  const clinical = user.roles.includes("DOCTOR") && [4, 5, 6, 7, 9].includes(m);
  const [query] = useSearchParams();
  const view = query.get("view");
  const [criteria, setCriteria] = useState({});
  const refine = (k, v) => setCriteria({ ...criteria, [k]: v });
  const [sort, order] = useState("Recent");
  const load = () => readState(db, user.facility);
  const [s, set] = useState(load),
    [id, select] = useState(record),
    [q, search] = useState(""),
    [status, filter] = useState(""),
    [action, start] = useState(null),
    [reset, ask] = useState(false);
  const [notice, notify] = useState("");
  const [lookup, setLookup] = useState(m === 3 && view === "existing");
  const reload = () => {
    set(load());
    select(null);
    start(null);
  };
  useEffect(() => {
    function sync(event) {
      if (event.key && !event.key.startsWith("hms.ops.")) return;
      set(readState(db, user.facility));
      start(null);
      select(null);
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [db, user.facility]);
  if (!m)
    return (
      <div className="stack">
        <PageHeader title="Workspaces" subtitle={s.facility} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((n) => (
            <Link to={path(n)} key={n}>
              <Card className="p-5 gap-3 hover:border-primary">
                <div className="flex items-center gap-3">
                  <Activity className="text-primary" size={18} />
                  <strong>{names[n]}</strong>
                  <ArrowRight className="ml-auto" size={18} />
                </div>
                <p className="text-sm text-muted-foreground">
                  {actions
                    .filter((x) => x.module === n && match(user, x.by))
                    .slice(0, 2)
                    .map((x) => x.label)
                    .join(" · ") || "View workspace"}
                </p>
              </Card>
            </Link>
          ))}
        </div>
        {!list.length && (
          <Panel>
            Use your assigned sidebar links to access authorized services.
          </Panel>
        )}
        {!list.includes(18) && (
          <Panel>
            <h2>Recent updates</h2>
            {inbox(s, user, dependent)
              .slice(0, 8)
              .map((e, i) => (
                <Link
                  className="flex justify-between border-b py-2"
                  key={i}
                  to={path(e.module)}
                >
                  {e.label} · {e.id}
                  <span>{names[e.module]}</span>
                </Link>
              ))}
            {!s.events.length && <p>Workflow updates will appear here.</p>}
          </Panel>
        )}
      </div>
    );
  if (m === 18 && !user.own && !user.dependents.includes(dependent))
    return <Panel>No authorized dependent selected.</Panel>;
  const rows = visible(s, user, m, dependent).filter(
    (r) =>
      m !== 4 ||
      ((!query.get("doctor") || r.data.Provider === query.get("doctor")) &&
        (view === "today"
          ? r.data.Date === s.day
          : view === "upcoming"
            ? r.data.Date > s.day
            : view === "followup"
              ? r.data.Type === "Follow-up"
              : true)),
  );
  const pending =
    m === 4
      ? rows
          .filter(
            (r) =>
              r.data.Date === s.day && r.data.Time && r.status === "Booked",
          )
          .sort((a, b) => a.data.Time.localeCompare(b.data.Time))
      : [];
  const scheduled =
    m === 4 && query.get("doctor")
      ? rows.filter(
          (r) =>
            r.data.Time &&
            !["Cancelled", "Waiting", "Follow-up requested"].includes(r.status),
        )
      : null;
  const arrived = scheduled?.filter(
    (r) => arrival(r.status) === "Arrived",
  ).length;
  const row = rows.find((r) => r.id === id);
  const phoneFor = (r) => s.rows.find((x) => x.id === r.patient)?.data.Mobile;
  const patientName = (r) =>
    s.rows.find((x) => x.id === r.patient)?.data["Full name"];
  const title = (r) =>
    r.module === 3
      ? r.data["Full name"]
      : r.module === 7
        ? r.data.Bed || r.patient
        : r.data.Test ||
          r.data.Medicine ||
          r.data.Procedure ||
          r.data.Modality ||
          r.data.Provider ||
          r.data.Source ||
          r.data.Department ||
          names[r.module];
  const attributes = (r) => {
    const doctor = s.directory.find((x) => x.doctor === r.data.Provider);
    return {
      Doctor: r.data.Provider,
      Department: doctor?.department,
      Speciality: doctor?.speciality,
      Source: r.data.Channel,
      Type: r.data.Type,
    };
  };
  const filtered = rows.filter(
    (r) =>
      (!status || r.status === status) &&
      (m !== 4 ||
        Object.entries(criteria).every(
          ([key, v]) =>
            !v ||
            (key === "Timed"
              ? !!r.data.Time
              : key === "From"
                ? r.data.Date >= v
                : key === "Until"
                  ? r.data.Date <= v
                  : attributes(r)[key] === v),
        )) &&
      [r.id, r.patient, patientName(r), ...Object.values(r.data)]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  if (sort !== "Recent")
    filtered.sort((a, b) =>
      String(
        sort === "Name" ? patientName(a) : a.data.Date + " " + a.data.Time,
      ).localeCompare(
        String(
          sort === "Name" ? patientName(b) : b.data.Date + " " + b.data.Time,
        ),
      ),
    );
  const linked =
    clinical &&
    m === 4 &&
    row &&
    s.rows.find((v) => v.module === 5 && v.parent === row.id);
  const available = actions.filter(
    (a) =>
      ![19, 20].includes(m) &&
      !(m === 4 && a.label === "Book appointment") &&
      !(row?.exception && a.label === "Authorize discharge exception") &&
      !(row?.wardFinal && a.label === "Finalize ward charges") &&
      a.module === m &&
      a.from === (row?.status || "") &&
      match(user, a.by),
  );
  function execute(label, input) {
    try {
      const next = save(db, s, m, null, "tool/" + label, input, dependent);
      set(next);
      toast.success(label + " · Saved");
      return true;
    } catch (e) {
      toast.error(e.message);
      return false;
    }
  }
  function submit(values, label = action?.label) {
    const next = save(
      db,
      s,
      m,
      row?.id,
      reset ? "Reset Demo Data" : label,
      values,
      dependent,
    );
    set(next);
    start(null);
    ask(false);
    search("");
    filter("");
    const e = next.events[0];
    if (action?.label === "Start consultation") {
      const visit = next.rows.find(
        (v) => v.module === 5 && v.parent === row.id,
      );
      if (visit) {
        navigate("/work/5?record=" + visit.id);
        return;
      }
    }
    if (e.module === m && !reset) select(e.id);
    notify(e.label + " · " + e.id + " · " + names[e.module]);
    toast.success(
      e.label === "Register patient"
        ? "Patient registered · UHID " + e.id
        : "Saved",
    );
  }
  if (clinical && row && action)
    return (
      <div className="stack">
        <PageHeader
          title={patientName(row) || row.patient}
          subtitle={[row.patient, row.id, row.status].join(" · ")}
        />
        {action.label === "Add external report" ? (
          <ExternalForm day={s.day} submit={submit} close={() => start(null)} />
        ) : (
          <Entry
            {...{ s, user, row, submit }}
            a={action}
            close={() => start(null)}
          />
        )}
      </div>
    );
  return (
    <div className="stack">
      <div className="filters">
        <Button variant="outline" asChild>
          <Link to="/work">All workspaces</Link>
        </Button>
        <Button variant="ghost" onClick={reload}>
          <RefreshCw />
          Refresh
        </Button>
      </div>
      <PageHeader
        title={
          clinical && row
            ? patientName(row) || row.patient
            : row
              ? title(row)
              : names[m]
        }
        subtitle={
          row
            ? m === 3
              ? "Patient number (UHID) · " + row.id
              : [row.id, patientName(row), row.patient]
                  .filter(Boolean)
                  .join(" · ")
            : s.facility + " · " + s.day
        }
      >
        {linked && (
          <Button asChild>
            <Link to={"/work/5?record=" + linked.id}>Open consultation</Link>
          </Button>
        )}
        {row && (
          <Button variant="outline" onClick={() => select(null)}>
            Back to list
          </Button>
        )}
        {!row && m === 4 && match(user, "QR") && (
          <Button asChild>
            <Link to="/booking">New booking</Link>
          </Button>
        )}
        {m === 4 && row?.status === "Booked" ? (
          <BookingActions booking={row} day={s.day} user={user} open={start} />
        ) : (
          available
            .filter(
              () =>
                !(m === 14 && row?.lines) &&
                !(
                  m === 12 &&
                  pharmacy(user) &&
                  !(row?.status === "Dispensed" && !row.sales)
                ),
            )
            .map((a, i) =>
              a.label === "Order laboratory test" ? (
                <Button key={a.label} asChild>
                  <Link
                    to={"/laboratory?encounter=" + encodeURIComponent(row.id)}
                  >
                    {a.label}
                  </Link>
                </Button>
              ) : (
                <Button
                  key={a.label}
                  variant={
                    clinical && row?.status === "Assessed"
                      ? a.label === "Sign encounter"
                        ? "default"
                        : "outline"
                      : i
                        ? "outline"
                        : "default"
                  }
                  onClick={() => {
                    if (a.label !== "Call patient") return start(a);
                    try {
                      submit({}, a.label);
                    } catch (error) {
                      toast.error(error.message);
                    }
                  }}
                >
                  {!row && <Plus />}
                  {clinical ? doctorLabel(a.label) : a.label}
                </Button>
              ),
            )
        )}
        {!row && m === 3 && match(user, "QR") && allowed(user, 4) && (
          <>
            <Button variant="outline" onClick={() => setLookup(true)}>
              Existing Patient
            </Button>
            {lookup && (
              <ExistingPatient rows={rows} close={() => setLookup(false)} />
            )}
          </>
        )}
        {row?.patient &&
          m === 7 &&
          match(user, "D") &&
          ["Admitted", "Cleared"].includes(row.status) && (
            <Button asChild>
              <Link to={"/laboratory?encounter=" + encodeURIComponent(row.id)}>
                Order laboratory test
              </Link>
            </Button>
          )}
        {row?.patient &&
          allowed(user, 3) &&
          visible(s, user, 3).some((x) => x.id === row.patient) && (
            <Button asChild variant="outline">
              <Link to={"/patients/" + row.patient}>Patient details</Link>
            </Button>
          )}
        {can(user, "view") && [3, 4, 5, 6, 7, 9, 12, 14, 16].includes(m) && (
          <Button asChild>
            <Link
              to={
                m === 14 && row
                  ? "/accounts?id=" + row.id
                  : "/accounts" +
                    (row?.patient ? "?patient=" + row.patient : "")
              }
            >
              Central billing
            </Link>
          </Button>
        )}
        {m === 12 && pharmacy(user) && (
          <Button asChild>
            <Link to={"/dispensary" + (row ? "?id=" + row.id : "")}>
              Manage dispensing
            </Link>
          </Button>
        )}
      </PageHeader>
      {clinical && row && [4, 5].includes(m) && (
        <p className="rounded-xl border bg-muted/50 px-4 py-3 text-sm">
          <strong>{row.status}</strong>
          {" · "}
          {linked
            ? "Open consultation to view the clinical record."
            : {
                Booked: "Waiting for Front Desk check-in.",
                "Checked in": "Waiting for payment or Front Desk confirmation.",
                "In queue": "Start consultation when the patient arrives.",
                Ready: "Start consultation and enter the patient’s history.",
                Consulting: "Record examination findings, diagnosis and plan.",
                Assessed:
                  "Order tests, prescribe or request admission if needed. Then finish consultation.",
                Signed: "Consultation complete.",
              }[row.status] || "No clinical action required."}
        </p>
      )}
      {clinical && m === 5 && row?.externalReports?.length > 0 && (
        <ExternalReports reports={row.externalReports} />
      )}
      {!clinical && [4, 5, 6, 7, 8, 9, 11, 13].includes(m) && (
        <Supplies
          key={m}
          user={user}
          area={
            {
              4: "OPD",
              5: "OPD",
              6: "Emergency",
              7: "Ward",
              8: "Ward",
              9: "Surgery",
              11: "Radiology",
              13: "Stores",
            }[m]
          }
        />
      )}
      {[10, 11, 14, 18].includes(m) && labAccess(user) && (
        <div className="filters">
          <Button asChild variant="outline">
            <Link to="/laboratory">
              {user.own ? "My lab reports" : "Open laboratory workflow"}
            </Link>
          </Button>
        </div>
      )}
      {scheduled && !row && (
        <Panel>
          <h2 className="text-lg font-semibold">
            {query.get("doctor")} · {s.day}
          </h2>
          <p>
            Scheduled {scheduled.length} · Arrived {arrived} · Not arrived{" "}
            {
              scheduled.filter((r) => arrival(r.status) === "Not arrived")
                .length
            }
          </p>
        </Panel>
      )}
      {m === 7 && row && ["Cleared", "Discharged"].includes(row.status) && (
        <Panel>
          <strong>
            {
              clearance(
                s,
                records({
                  s: { ...s, receipts: s.receipts || [] },
                  lab: labState(s.facility),
                }),
                row,
              ).status
            }
          </strong>
          <p>
            Clinical approval is separate. Document any outstanding items in the
            billing handoff.
          </p>
        </Panel>
      )}
      {m === 7 && row?.exception && (
        <p>
          Discharge exception · {row.exception.reference} ·{" "}
          {row.exception.actor} · {row.exception.reason}
        </p>
      )}
      {m === 13 && row && row.data.PO && (
        <Panel>
          <h3>
            {row.data.PO} · {row.data.Vendor}
          </h3>
          <p>
            Expected {row.data["Expected delivery"]} · Ordered{" "}
            {row.data.Quantity} · Received {row.data.Received || 0} · Pending{" "}
            {row.data.Pending}
          </p>
          {row.deliveries?.map((x) => (
            <p key={x.grn}>
              Purchase invoice {x.invoice} · {x.date} · {x.grn} · {x.batch} ×{" "}
              {x.quantity} · ₹{x.amount / 100} · {x.verifiedBy}
            </p>
          ))}
          <Button onClick={() => window.print()}>Print purchase records</Button>
        </Panel>
      )}
      {s.messages
        .filter((x) => x.module === m)
        .slice(0, 5)
        .map((x) => (
          <p className="rounded-lg bg-accent p-3" key={x.run + x.ref}>
            {x.label} · {x.ref} · {x.date}
          </p>
        ))}
      {notice && (
        <div
          role="status"
          className="rounded-xl bg-primary/10 text-primary p-3"
        >
          {notice}
        </div>
      )}
      {row ? (
        <>
          {row.patient && <PatientContextHeader s={s} row={row} user={user} />}
          <Panel>
            <div className="filters">
              <StatusBadge>{row.status}</StatusBadge>
              {m === 4 &&
                row.status === "Booked" &&
                match(user, "AR") &&
                phoneFor(row) && (
                  <a
                    className="text-primary underline"
                    href={"tel:" + phoneFor(row)}
                  >
                    Call {phoneFor(row)}
                  </a>
                )}
              {[10, 11, 14, 17, 18].includes(m) && (
                <Button variant="outline" onClick={() => window.print()}>
                  <Printer />
                  Print
                </Button>
              )}
            </div>
            <h2 className="text-lg font-semibold">
              {clinical && m === 4 ? "Appointment" : names[m]} details
            </h2>
            <Details
              data={
                clinical
                  ? Object.fromEntries(
                      Object.entries(row.data).filter(
                        ([key, value]) =>
                          value != null &&
                          value !== "undefined" &&
                          !/payment|fee|receipt|billing/i.test(key),
                      ),
                    )
                  : row.data
              }
            />
          </Panel>
          {(m === 15 || (m === 3 && match(user, "AR"))) && (
            <Documents {...{ s, user, row, execute }} />
          )}
          {m === 3 &&
            row.owner &&
            row.status === "Registered" &&
            match(user, "A") && (
              <Button asChild variant="outline">
                <Link
                  to={
                    "/administration/users/new?role=PATIENT&patient=" + row.id
                  }
                >
                  Create linked patient login
                </Link>
              </Button>
            )}
          {clinical && (
            <Supplies
              key={m}
              user={user}
              area={
                m === 9
                  ? "Surgery"
                  : m === 7
                    ? "Ward"
                    : m === 6
                      ? "Emergency"
                      : "OPD"
              }
            />
          )}
          {row.patient &&
            m < 16 &&
            (clinical ? (
              <details>
                <summary className="cursor-pointer font-medium">
                  Related visits & records
                </summary>
                <Timeline {...{ s, row, user }} />
              </details>
            ) : (
              <Timeline {...{ s, row, user }} />
            ))}
          {row.module === 14 && <Receipts s={s} row={row} />}
          {row.history.length > 0 && (
            <Panel>
              <h2 className="text-lg font-semibold">Activity history</h2>
              {row.history.map((e) => (
                <details className="border-t py-3" key={e.time}>
                  <summary className="cursor-pointer">
                    {e.label} · {e.name} ·{" "}
                    {new Date(e.time).toLocaleString("en-IN")}
                  </summary>
                  <Details data={e.values} />
                </details>
              ))}
            </Panel>
          )}
        </>
      ) : (
        <>
          {m === 4 && (
            <>
              <details
                className="rounded-xl border bg-card p-4"
                open={!match(user, "R") || view === "schedule"}
              >
                <summary className="cursor-pointer font-medium">
                  Booking overview & charts
                </summary>
                <BookingOverview
                  {...{ s, user, rows }}
                  apply={(status, criteria) => {
                    filter(status);
                    search("");
                    setCriteria(criteria);
                    document
                      .getElementById("appointment-list")
                      ?.scrollIntoView({ block: "start" });
                  }}
                />
              </details>
              {match(user, "AR") &&
                !["upcoming", "schedule"].includes(view) && (
                  <details
                    className="rounded-xl border bg-card p-4"
                    open={!match(user, "R")}
                  >
                    <summary className="cursor-pointer font-medium">
                      Awaiting arrival ({pending.length})
                    </summary>
                    <Panel>
                      <h2 className="text-lg font-semibold">
                        Not Arrived ({pending.length})
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        Today / {s.day} / No-show is available after the
                        appointment time.
                      </p>
                      {pending.length ? (
                        <CardCollection
                          rows={pending}
                          render={(r) => {
                            const phone = phoneFor(r);
                            return {
                              title: patientName(r) || r.patient,
                              subtitle: r.patient,
                              status: "Not Arrived",
                              fields: [
                                ["Appointment time", r.data.Time],
                                ["Assigned doctor", r.data.Provider],
                                [
                                  "Phone",
                                  phone ? (
                                    <a
                                      className="relative z-10 font-semibold text-primary underline"
                                      href={"tel:" + phone}
                                    >
                                      Call {phone}
                                    </a>
                                  ) : (
                                    "Not recorded"
                                  ),
                                ],
                                ["Booking status", r.status],
                              ],
                              children: (
                                <BookingActions
                                  booking={r}
                                  day={s.day}
                                  user={user}
                                  open={(a) => {
                                    select(r.id);
                                    start(a);
                                  }}
                                />
                              ),
                              onView: () => select(r.id),
                            };
                          }}
                        />
                      ) : (
                        <p>No patients awaiting arrival.</p>
                      )}
                    </Panel>
                  </details>
                )}
              <details
                className="rounded-xl border bg-card p-4"
                open={!match(user, "R") || view === "schedule"}
              >
                <summary className="cursor-pointer font-medium">
                  Doctor calendar & available slots
                </summary>
                <Calendar
                  move={(origin, prefill) => {
                    select(origin.id);
                    start({
                      ...actions.find(
                        (x) => x.module === 4 && x.label === "Reschedule",
                      ),
                      prefill,
                    });
                  }}
                  {...{ s, user, rows, select, execute }}
                  book={(prefill) =>
                    start({
                      ...actions.find(
                        (x) => x.module === 4 && x.label === "Book appointment",
                      ),
                      prefill,
                    })
                  }
                />
              </details>
            </>
          )}
          {m === 20 && <Automation {...{ s, execute }} />}
          {m === 7 && (
            <BedAvailability
              key={s.seq}
              {...{ s, user, select, execute }}
              clean={(id) => {
                try {
                  set(
                    save(db, s, 7, id, "Complete cleaning", {
                      Checklist:
                        "Cleaning completed and confirmed on bed board",
                    }),
                  );
                  toast.success("Bed cleaned and available");
                } catch (e) {
                  toast.error(e.message);
                }
              }}
            />
          )}
          {[12, 13].includes(m) && (
            <Panel>
              <h2>Medicine batches</h2>
              {s.settings.batches.map((b) => (
                <div key={b.batch} className="filters">
                  {b.medicine} · {b.batch} · Exp. {b.expiry}
                  <StatusBadge>
                    {b.blocked
                      ? "Quarantined"
                      : b.quantity <= b.reorder
                        ? "Low stock"
                        : "Available"}
                  </StatusBadge>
                  {b.quantity} units · {money(b.price)}
                </div>
              ))}
            </Panel>
          )}
          {m === 13 && (
            <Panel>
              <h2>Stock by location</h2>
              <div className="grid gap-3 md:grid-cols-2">
                {s.settings.stock.map((item) => (
                  <Card className="p-4 gap-3" key={item.batch}>
                    <strong>
                      {item.item} · {item.batch}
                    </strong>
                    <Details data={item.locations} />
                  </Card>
                ))}
              </div>
            </Panel>
          )}
          {m === 16 && <Statements s={s} user={user} />}
          {m === 21 && (
            <Panel>
              <h2>Departments & access</h2>
              <p>{s.settings.departments.join(" · ")}</p>
              <div className="filters">
                {match(user, "AY") && (
                  <>
                    <Button asChild variant="outline">
                      <Link to="/administration/users">Manage users</Link>
                    </Button>
                    <Button variant="destructive" onClick={() => ask(true)}>
                      Reset Demo Data
                    </Button>
                  </>
                )}
              </div>
              <h2>Workflow audit</h2>
              {s.events.slice(0, 30).map((e, i) => (
                <p key={i}>
                  {new Date(e.time).toLocaleString("en-IN")} · {e.name} ·{" "}
                  {e.label} · {e.id}
                </p>
              ))}
            </Panel>
          )}
          {[19, 20].includes(m) ? (
            <Insights
              execute={execute}
              state={s}
              user={user}
              assistant={m === 20}
              history={rows}
              onReview={(input) => {
                try {
                  const next = save(
                    db,
                    s,
                    m,
                    null,
                    m === 20 ? "Review summary" : "Review report",
                    input,
                  );
                  set(next);
                  return next.events[0].time;
                } catch (e) {
                  toast.error(e.message);
                  return false;
                }
              }}
            />
          ) : (
            <Panel>
              <div className="filters">
                <Pick
                  options={["Recent", "Name", "Date"]}
                  value={sort}
                  onChange={order}
                />
                <SearchInput
                  value={q}
                  onChange={search}
                  placeholder="Search by name, ID or keyword"
                />
                <Pick
                  label="All statuses"
                  options={[...new Set(rows.map((r) => r.status))]}
                  value={status}
                  onChange={filter}
                />
              </div>
              {m === 4 && (
                <div id="appointment-list" className="filters">
                  <BookingExport rows={filtered} user={user} />
                  {["Doctor", "Department", "Speciality", "Source", "Type"].map(
                    (k) => (
                      <Pick
                        key={k}
                        label={"All · " + k}
                        options={[
                          ...new Set(
                            rows.map((r) => attributes(r)[k]).filter(Boolean),
                          ),
                        ].sort()}
                        value={criteria[k] || ""}
                        onChange={(v) => refine(k, v)}
                      />
                    ),
                  )}
                  {["From", "Until"].map((k) => (
                    <Field
                      key={k}
                      type="date"
                      label={k}
                      value={criteria[k] || ""}
                      onChange={(e) => refine(k, e.target.value)}
                    />
                  ))}
                  <Button
                    variant="outline"
                    onClick={() => {
                      setCriteria({});
                      filter("");
                      search("");
                    }}
                  >
                    Clear filters
                  </Button>
                </div>
              )}
              <p className="text-sm text-muted-foreground">
                {filtered.length} records
              </p>
              <CardCollection
                key={q + status + JSON.stringify(criteria)}
                rows={filtered}
                render={(r) => ({
                  title: m === 4 ? patientName(r) || r.patient : title(r),
                  person: m === 3 ? title(r) : null,
                  subtitle: [patientName(r), r.patient]
                    .filter(Boolean)
                    .join(" · "),
                  meta: r.id,
                  status:
                    r.data.Acuity === "Critical" || r.data.Flag === "Critical"
                      ? "Critical"
                      : r.status,
                  fields:
                    m === 4
                      ? [
                          ["Doctor", r.data.Provider],
                          ["Date", r.data.Date],
                          ["Time", r.data.Time],
                          ["Arrival", arrival(r.status)],
                          [
                            "Contact",
                            s.rows.find((x) => x.id === r.patient)?.data.Mobile,
                          ],
                          [
                            "Reason",
                            r.data.Complaint ||
                              (match(user, "AR") &&
                                s.rows.find((x) => x.id === r.patient)?.data[
                                  "Reason for visit"
                                ]) ||
                              r.data.Type ||
                              "Not recorded",
                          ],
                        ]
                      : pairs(r.data)
                          .filter(
                            ([k]) => !["Full name", "Patient"].includes(k),
                          )
                          .slice(0, 4),
                  to:
                    m === 3
                      ? "/patients/" + r.id
                      : scheduled && allowed(user, 3)
                        ? "/patients/" + r.patient
                        : undefined,
                  onView: () => select(r.id),
                })}
              />
            </Panel>
          )}
        </>
      )}
      {action && (
        <Entry
          {...{ s, user, row, submit }}
          a={action}
          close={() => start(null)}
        />
      )}
      {reset && (
        <ConfirmDialog
          title="Reset Demo Data?"
          onClose={() => ask(false)}
          onConfirm={() => {
            try {
              submit({});
            } catch (e) {
              toast.error(e.message);
            }
          }}
        >
          Remove all workspace changes and workflow history for this facility.
          Login accounts and security logs are retained.
        </ConfirmDialog>
      )}
    </div>
  );
}
