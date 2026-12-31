import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  ClipboardList,
  MapPin,
  Stethoscope,
} from "lucide-react";
import { useState, lazy, Suspense } from "react";
import { can } from "../billing/access";
import { showProgress } from "./inpatientCare";
const InpatientProgress = lazy(() => import("./InpatientProgress"));
const LabShortcut = lazy(() => import("../laboratory/Shortcut"));
import { Link, Navigate, useParams } from "react-router-dom";
import {
  LineChart,
  Line,
  Tooltip,
  XAxis,
  YAxis,
  ResponsiveContainer,
} from "recharts";
import dayjs from "dayjs";
import { toast } from "sonner";
import { useAuth } from "@/app/store";
import { Button } from "@/components/ui/button";
import {
  Panel as Container,
  Pick,
  Field,
  StatusBadge,
} from "@/components/common";
import db from "@/mocks/dashboardSeed.js";
import { allowed, match, names } from "./flows";
import { visible } from "./engine";
import { readState, save } from "./service";
import RegistrationDoctors from "./RegistrationDoctors";
import { dischargeReports } from "./dischargeReports";
import { patientIndex, arrival } from "./patientIndex";
function Panel({ title, children }) {
  return (
    <Container>
      <div className="grid gap-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        {children}
      </div>
    </Container>
  );
}
function Facts({ data }) {
  return (
    <dl className="detail-facts grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
      {Object.entries(data)
        .filter(([, v]) => v != null && v !== "" && typeof v !== "object")
        .map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="break-words font-medium">
              {typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)
                ? dayjs(v).format("DD MMM YYYY · HH:mm")
                : String(v)}
            </dd>
          </div>
        ))}
    </dl>
  );
}
function ReportHistory({ reports, summary }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <Panel title="Patient reports">
      {summary && <Facts data={{ "Discharge summary": summary }} />}
      {!reports.length && (
        <p className="text-sm text-muted-foreground">
          No lab or imaging reports available.
        </p>
      )}
      {(expanded ? reports : reports.slice(0, 5)).map((r) => (
        <article
          key={r.id}
          className="grid gap-3 rounded-xl border bg-muted/30 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold">
                {[r.type, r.name].filter(Boolean).join(" / ")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {r.id}
                {r.date && " / " + dayjs(r.date).format("D MMM YYYY, HH:mm")}
              </p>
            </div>
            <StatusBadge>{r.status}</StatusBadge>
          </div>
          {Object.values(r.details).some((v) => v != null) && (
            <Facts data={r.details} />
          )}
        </article>
      ))}
      {reports.length > 5 && (
        <Button variant="outline" onClick={() => setExpanded(!expanded)}>
          {expanded
            ? "Show fewer reports"
            : "Show all reports (" + reports.length + ")"}
        </Button>
      )}
    </Panel>
  );
}
export default function PatientDetails() {
  const { user } = useAuth(),
    { uhid } = useParams();
  if (!allowed(user, 3)) return <Navigate to="/403" replace />;
  return (
    <Profile
      key={[user.id, user.facility, uhid].join("/")}
      user={user}
      id={uhid}
    />
  );
}
function Profile({ user, id }) {
  const [s, set] = useState(() => readState(db, user.facility));
  const [choice, choose] = useState({
    date: s.day,
    doctor: "",
    department: "",
  });
  const [reason, change] = useState(null),
    [condition, assess] = useState("");
  const patient = visible(s, user, 3).find((r) => r.id === id);
  if (!patient) return <Navigate to="/403" replace />;
  const {
    summary: p,
    registration,
    current,
    seed,
  } = patientIndex(db, s).get(id);
  const info = patient.data,
    limited = match(user, "CQ") && !match(user, "AR");
  const clinical = match(user, "DNG") && !limited;
  const records = [4, 5, 6, 7, 8, 9, 10, 11, 12]
    .filter(
      (m) => allowed(user, m) && (m === 4 || clinical || (m === 7 && !limited)),
    )
    .flatMap((m) => visible(s, user, m).filter((r) => r.patient === id));
  const progress = !limited && showProgress(user, s, p, current);
  const bookings = records.filter((r) => r.module === 4);
  const care = records.filter((r) => r.module > 4);
  const history = [patient, ...records]
    .flatMap((r) => r.history.map((h) => ({ ...h, area: names[r.module] })))
    .sort((a, b) => b.time.localeCompare(a.time));
  const sample =
    clinical &&
    db.sampleCharts?.find((x) => x.facility === s.facility && x.patient === id);
  const readings = [
    ...(sample?.readings || []),
    ...history
      .slice()
      .reverse()
      .filter((h) => h.values?.Vitals)
      .map((h) => {
        const [systolic, diastolic, pulse, oxygen] = String(h.values.Vitals)
          .split("/")
          .map(Number);
        return {
          time: dayjs(h.time).format("DD MMM HH:mm"),
          systolic,
          diastolic,
          pulse,
          oxygen,
        };
      }),
  ];
  const last = (key) => care.find((r) => r.data[key])?.data[key];
  const surgery = care.find((r) => r.module === 9);
  const discharge = p.dischargedOn;
  const canAssign = p.admission !== "Discharged" && match(user, "AR");
  const opd = p.patientType === "OPD";
  const days =
    p.admittedOn && dayjs(discharge || s.day).isValid()
      ? Math.max(
          1,
          dayjs(discharge || s.day).diff(dayjs(p.admittedOn), "day") + 1,
        )
      : null;
  function update(label, input) {
    try {
      set(save(db, s, 3, id, "tool/" + label, { Patient: id, ...input }));
      toast.success("Patient updated");
    } catch (e) {
      toast.error(e.message);
    }
  }
  const upcoming =
    bookings.find((r) =>
      ["Checked in", "In queue", "Ready", "In consultation"].includes(r.status),
    ) ||
    bookings
      .filter((r) => r.data.Date >= s.day && r.status === "Booked")
      .sort((a, b) =>
        (a.data.Date + a.data.Time).localeCompare(b.data.Date + b.data.Time),
      )[0];
  const tabs = [
    ["overview", "Overview"],
    ...(clinical
      ? [
          ["clinical", "Clinical notes"],
          ["results", "Tests & medicines"],
        ]
      : []),
    ...(opd ? [["visits", "Appointments"]] : []),
    ...(!limited ? [["journey", "Care history"]] : []),
    ...(canAssign ? [["assign", "Assign doctor"]] : []),
  ];
  return (
    <main className="patient-profile grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <Link
          className="flex items-center gap-2 hover:text-primary"
          to="/work/3"
        >
          <ArrowLeft size={16} /> Patient Management
        </Link>
        {s.facility}
      </div>
      <Container>
        <div className="flex flex-wrap items-center gap-4">
          <div className="patient-initials grid size-12 place-items-center rounded-2xl bg-teal-500/10 text-lg font-semibold text-teal-700 dark:text-teal-300">
            {p.patientName
              ?.split(" ")
              .slice(0, 2)
              .map((x) => x[0])
              .join("")}
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight">
              {p.patientName}
            </h1>
            <p className="text-sm text-muted-foreground">
              {[id, info.Age && "Age " + info.Age, info.Gender]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          {!limited && (
            <div className="flex flex-wrap gap-2">
              <StatusBadge>{p.patientType}</StatusBadge>
              {p.admission !== "Not admitted" && (
                <StatusBadge>{p.admission}</StatusBadge>
              )}
              {p.condition && (
                <span
                  className={
                    "rounded-full px-3 py-1 text-xs font-medium " +
                    (["Critical", "Serious"].includes(p.condition)
                      ? "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                      : "bg-muted")
                  }
                >
                  {p.condition}
                </span>
              )}
            </div>
          )}
          {can(user, "view") && (
            <Button asChild variant="outline">
              <Link to={"/accounts?patient=" + id}>Billing history</Link>
            </Button>
          )}
          {match(user, "AD") && (
            <Suspense fallback={null}>
              <LabShortcut user={user} patient={id} />
            </Suspense>
          )}
          <Button asChild variant="outline" className="sm:ml-auto">
            <Link to={"/work/3?record=" + id}>Manage registration</Link>
          </Button>
        </div>
        {!limited && (
          <div className="care-overview grid gap-4 rounded-xl bg-teal-500/5 p-4 text-sm sm:grid-cols-3">
            {[
              [
                ClipboardList,
                opd ? "Reason for visit" : "Admission reason",
                p.reason,
              ],
              [Stethoscope, "Assigned doctor", p.doctor],
              [
                MapPin,
                discharge ? "Last care location" : "Location",
                p.location,
              ],
            ].map(([Icon, title, value]) => (
              <div key={title} className="flex gap-3">
                <Icon size={18} className="mt-1 shrink-0 text-teal-600" />
                <div>
                  <p className="text-xs text-muted-foreground">{title}</p>
                  <p className="mt-1 font-medium break-words">{value}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Container>
      <Tabs defaultValue="overview" className="min-w-0 gap-4">
        <TabsList className="h-auto! w-full flex-wrap justify-start gap-1 rounded-xl p-1">
          {tabs.map(([value, title]) => (
            <TabsTrigger
              key={value}
              value={value}
              className="h-9 flex-none px-4"
            >
              {title}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="overview" className="grid gap-4">
          {progress && (
            <Suspense fallback={<p>Loading chart…</p>}>
              <InpatientProgress {...{ s, p, current, seed }} />
            </Suspense>
          )}
          {opd && upcoming && (
            <Container>
              <div className="flex flex-wrap items-center gap-4">
                <CalendarDays className="text-primary" />
                <div>
                  <h2 className="font-semibold">
                    {upcoming.status} · {upcoming.data.Provider}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {dayjs(upcoming.data.Date).format("D MMM YYYY")} ·{" "}
                    {upcoming.data.Time}
                  </p>
                </div>
                <Button asChild className="sm:ml-auto">
                  <Link to={"/work/4?record=" + upcoming.id}>
                    Open appointment <ArrowRight />
                  </Link>
                </Button>
              </div>
            </Container>
          )}
          {clinical && (
            <Panel title="Clinical summary">
              <Facts
                data={{
                  Allergies:
                    last("Allergies") || info.Allergies || "Not recorded",
                  Diagnosis:
                    last("Diagnosis") ||
                    sample?.notes.Diagnosis ||
                    "Not recorded",
                  "Care plan": last("Care plan") || "Not recorded",
                }}
              />
            </Panel>
          )}
          <Panel title="Patient details">
            <Facts
              data={{
                UHID: id,
                Age: discharge ? p.age || "Not recorded" : info.Age,
                Gender: info.Gender,
                [discharge ? "Contact number" : "Mobile"]: discharge
                  ? p.contact
                  : info.Mobile,
                ...(!limited && {
                  Address: info.Address,
                  "Emergency contact": info["Emergency contact"],
                  "Blood group": info["Blood group"],
                  Registered:
                    registration?.date || patient.history.at(-1)?.time,
                  Department: p.department,
                  Specialization: p.speciality,
                  [discharge ? "Assigned doctor" : "Doctor"]: p.doctor,
                  [opd ? "Reason for visit" : "Admission reason"]: p.reason,
                  ...(!opd && {
                    Status: p.admission,
                    Ward: p.ward,
                    Room: p.room,
                    Bed: p.bed,
                    "Admission date": p.admittedOn,
                    "Discharge date/time": discharge,
                    "Previous condition": p.previousCondition,
                  }),
                }),
              }}
            />
          </Panel>
        </TabsContent>
        {!limited && (
          <TabsContent value="journey" className="grid gap-4">
            <Panel title="Treatment journey">
              <div className="flex flex-wrap gap-2">
                <StatusBadge>{p.patientType}</StatusBadge>
                <StatusBadge>{p.admission}</StatusBadge>
                {p.condition && <StatusBadge>{p.condition}</StatusBadge>}
              </div>
              <Facts
                data={{
                  "Current stage":
                    (discharge
                      ? "Discharged"
                      : current?.status === "Cleared"
                        ? "Ready for discharge"
                        : surgery && surgery.status !== "Signed"
                          ? "Surgery · " + surgery.status
                          : null) ||
                    current?.status ||
                    care.find(
                      (r) => !["Completed", "Released"].includes(r.status),
                    )?.status ||
                    bookings[0]?.status ||
                    p.admission,
                  [discharge
                    ? "Previous treating doctor"
                    : "Supervising doctor"]: current?.data.Provider || p.doctor,
                  Arrival: bookings.find((r) => r.data["Checked in at"])?.data[
                    "Checked in at"
                  ],
                  [discharge ? "Last care location" : "Current location"]:
                    p.location,
                  Ward: p.ward,
                  Room: p.room,
                  Bed: p.bed,
                  Nurse: care.find((r) => r.data.Nurse)?.data.Nurse,
                  Admission: p.admittedOn,
                  "Stay (days)": days,
                  "Expected discharge": current?.data["Expected discharge"],
                  "Discharge approval": current?.history.find((h) =>
                    /clear|approve discharge/i.test(h.label),
                  )?.time,
                  Discharged: discharge,
                }}
              />
              <ol className="grid gap-2 border-l pl-4 text-sm">
                <li>Registration · {registration?.date || id}</li>
                {seed?.bed && (
                  <li>
                    Admission · {seed.date} · {seed.ward}
                  </li>
                )}
                {history
                  .slice()
                  .reverse()
                  .map((h, i) => (
                    <li key={i}>
                      {dayjs(h.time).format("DD MMM YYYY HH:mm")} · {h.area} ·{" "}
                      {h.label} · {h.name}
                    </li>
                  ))}
              </ol>
              {!discharge && match(user, "D") && (
                <div className="flex flex-wrap gap-2">
                  <Pick
                    label="Patient condition"
                    options={[
                      "Critical",
                      "Serious",
                      "Under Observation",
                      "Stable",
                      "Recovering",
                    ]}
                    value={condition}
                    onChange={assess}
                  />
                  <Button
                    disabled={!condition}
                    onClick={() =>
                      update("Update condition", { Condition: condition })
                    }
                  >
                    Update condition
                  </Button>
                </div>
              )}
            </Panel>
            {discharge && match(user, "AD") && (
              <ReportHistory
                reports={dischargeReports(db, s, user, id)}
                summary={
                  clinical
                    ? care.find((r) => r.id === current?.id)?.data.Summary
                    : undefined
                }
              />
            )}
          </TabsContent>
        )}
        {canAssign && (
          <TabsContent value="assign">
            <Panel title="Doctor assignment">
              <RegistrationDoctors
                s={s}
                user={user}
                selection={choice}
                onChange={choose}
              />
              <Field
                label="Reason for visit"
                value={reason ?? info["Reason for visit"] ?? ""}
                onChange={(e) => change(e.target.value)}
              />
              <Button
                disabled={!choice.doctor}
                onClick={() =>
                  update("Assign doctor", {
                    Department: choice.department,
                    Provider: choice.doctor,
                    Reason: reason ?? info["Reason for visit"],
                  })
                }
              >
                Assign doctor
              </Button>
              <small>
                Preferred doctor · {info["Preferred doctor"] || "None"} ·
                Existing appointments and admissions stay unchanged.
              </small>
            </Panel>
          </TabsContent>
        )}
        {opd && (
          <TabsContent value="visits">
            <Panel title="Appointments">
              {!bookings.length && "No visible appointments"}
              {bookings.map((r) => (
                <Link
                  key={r.id}
                  className="block rounded-xl border p-4 hover:bg-muted"
                  to={"/work/4?record=" + r.id}
                >
                  <Facts
                    data={{
                      Doctor: r.data.Provider,
                      Date: r.data.Date,
                      Time: r.data.Time,
                      Status: r.status,
                      Arrival: arrival(r.status),
                      Type: r.data.Type,
                    }}
                  />
                </Link>
              ))}
            </Panel>
          </TabsContent>
        )}
        {clinical && (
          <TabsContent value="clinical" className="grid gap-4">
            <Panel title="Medical history & observations">
              <Facts
                data={{
                  Complications: info.Complications,
                  ...sample?.notes,
                  Allergies: last("Allergies") || info.Allergies,
                  History:
                    last("History") || sample?.notes.History || info.History,
                  Symptoms:
                    last("Symptoms") ||
                    last("Complaint") ||
                    sample?.notes.Symptoms ||
                    info.Symptoms,
                  Diagnosis:
                    last("Diagnosis") ||
                    sample?.notes.Diagnosis ||
                    info.Diagnosis,
                  "Care plan": last("Care plan"),
                  Medication: last("Medicine"),
                  "Nursing observations": care.find((r) => r.module === 8)?.data
                    .Notes,
                  "Follow-up": last("Follow-up"),
                  Temperature: last("Temperature"),
                  "Blood sugar": last("Blood sugar"),
                }}
              />
            </Panel>
            <Panel title="Vital signs">
              {!readings.length ? (
                "No measurements recorded"
              ) : (
                <>
                  <Facts data={readings.at(-1)} />
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={readings}>
                      <XAxis dataKey="time" />
                      <YAxis />
                      <Tooltip />
                      {["systolic", "diastolic", "pulse", "oxygen"].map(
                        (key, i) => (
                          <Line
                            key={key}
                            dataKey={key}
                            stroke={
                              ["#2563eb", "#059669", "#be123c", "#9333ea"][i]
                            }
                          />
                        ),
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </>
              )}
            </Panel>
            {surgery && (
              <Panel title={"Surgery · " + surgery.data.Procedure}>
                <Facts
                  data={{
                    Surgeon:
                      surgery.data.Surgeon || surgery.history.at(-1)?.name,
                    Assistants: surgery.data.Assistants,
                    Indication: surgery.data.Indication,
                    Theatre: surgery.data.Theatre,
                    "Scheduled date": surgery.data.Date,
                    Time: surgery.data.Time,
                    Clearance: surgery.history.find(
                      (h) => h.label === "Clinical clearance",
                    )?.time,
                    Consent: surgery.data.Consent,
                    Preparation: surgery.data.Checklist,
                    Stage: surgery.status,
                    Completion: surgery.history.find(
                      (h) => h.label === "Operative record",
                    )?.time,
                    "Post-operative notes": surgery.data.Notes,
                    Recovery: surgery.history.find(
                      (h) => h.label === "Recovery assessment",
                    )?.values?.Assessment,
                    Complications: surgery.data.Complications,
                  }}
                />
              </Panel>
            )}
          </TabsContent>
        )}
        {clinical && (
          <TabsContent value="results" className="grid gap-4">
            {progress && (
              <Suspense fallback={null}>
                <InpatientProgress {...{ s, p, current, seed }} resultsOnly />
              </Suspense>
            )}
            {!progress && !care.length && (
              <Panel title="Tests & medicines">No clinical records yet.</Panel>
            )}
            {care
              .slice()
              .sort((a, b) => b.module - a.module)
              .map((r) => (
                <Panel key={r.id} title={names[r.module] + " · " + r.status}>
                  <Facts data={r.data} />
                  {r.history.map((h, i) => (
                    <details key={i}>
                      <summary>
                        {h.label} · {h.time}
                      </summary>
                      <Facts data={h.values || {}} />
                    </details>
                  ))}
                  <Link
                    className="text-sm underline"
                    to={"/work/" + r.module + "?record=" + r.id}
                  >
                    Open {names[r.module]} →
                  </Link>
                </Panel>
              ))}
          </TabsContent>
        )}
      </Tabs>
    </main>
  );
}
