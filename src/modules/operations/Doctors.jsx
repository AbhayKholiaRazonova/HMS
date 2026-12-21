import dayjs from "dayjs";
import { BarChart, Bar, XAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { downloadCsv } from "./statements";
import { useState } from "react";
import { useSelector } from "react-redux";
import { Link, Navigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/app/store";
import { Button } from "@/components/ui/button";
import DoctorScheduleEditor from "./DoctorScheduleEditor";
import { Card } from "@/components/ui/card";
import {
  PageHeader,
  Panel,
  Field,
  Pick,
  SearchInput,
  StatusBadge,
} from "@/components/common";
import { RecordGrid, RecordCard } from "@/components/RecordCards";
import seed from "@/mocks/dashboardData.json";
import {
  weeklyHours,
  sessionLabel,
  sessions,
  assignedOn,
  times,
} from "./providers";
import { readState, save } from "./service";
import { availability } from "./advanced";
import { money } from "./engine";
export default function Doctors() {
  const { user } = useAuth();
  if (!user.roles.includes("HOSPITAL_ADMIN"))
    return <Navigate to="/403" replace />;
  return <Directory key={user.facility} user={user} />;
}
function Directory({ user }) {
  const users = useSelector((s) => s.users);
  const [s, set] = useState(() => readState(seed, user.facility)),
    [q, search] = useState(""),
    [sort, order] = useState("Name"),
    [page, go] = useState(0),
    [metric, choose] = useState("Departments"),
    [dept, filter] = useState(""),
    [draft, edit] = useState(null),
    [table, toggle] = useState(false),
    [status, setStatus] = useState(""),
    [speciality, special] = useState(""),
    [leave, date] = useState({ from: "", to: "" });
  const list = s.settings.providers.filter((x) => x.facility === user.facility);
  const visits = (p) =>
    s.rows.filter(
      (r) =>
        r.module === 4 &&
        r.data.Provider === p.name &&
        r.status !== "Cancelled",
    );
  const assistants = (p) =>
    users.filter(
      (x) =>
        x.roles.includes("DOCTOR_PA") &&
        x.provider === p.id &&
        assignedOn(x, s.day) &&
        x.status === "Active",
    );
  const account = (p) =>
    users.find(
      (x) =>
        x.roles.includes("DOCTOR") &&
        (x.doctorId === p.id || x.name === p.name),
    );
  const available = (p) =>
    times(p, s.day).filter(
      (t) => availability(s, p.name, s.day, t) === "Available",
    );
  const open = new Map(list.map((p) => [p, available(p)]));
  const free = (p) => open.get(p);
  const today = (p) =>
    visits(p).filter((v) => v.data.Date === s.day && v.data.Time);
  const leaveToday = (p) =>
    p.leaves.some((l) => l.from <= s.day && l.to >= s.day);
  const state = (p) =>
    p.status !== "Active"
      ? p.status
      : leaveToday(p)
        ? "On leave"
        : free(p).length
          ? "Available"
          : "Unavailable";
  const rows = list.filter(
    (p) =>
      (!dept || dept === p.department) &&
      (!speciality || speciality === p.speciality) &&
      (!status ||
        (status === "Available today"
          ? free(p).length
          : status === p.status || status === state(p))) &&
      [p.name, p.registration, p.id, p.speciality]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );

  rows.sort((a, b) =>
    sort === "Most slots"
      ? free(b).length - free(a).length
      : sort === "Lowest fee"
        ? a.fee - b.fee
        : a.name.localeCompare(b.name),
  );
  const last = Math.max(0, Math.ceil(rows.length / 12) - 1);
  const current = Math.min(page, last);
  const shown = rows.slice(current * 12, current * 12 + 12);
  const columns = [
    "ID",
    "Department",
    "Speciality",
    "Qualification",
    "Experience (years)",
    "Fee (INR)",
    "Days",
    "Today",
    "Open slots",
    "Assigned PA",
    "Availability",
    "Login",
  ];
  const cells = (p) => [
    p.id,
    p.department,
    p.speciality,
    p.qualification,
    p.experience,
    p.fee,
    p.days
      .map((d) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d])
      .join(", "),
    today(p).length,
    free(p).length,
    assistants(p)
      .map((a) => a.name)
      .join(", ") || "None",
    state(p),
    account(p)?.status || "Unlinked",
  ];
  const totals = (fn) => rows.reduce((n, p) => n + fn(p), 0);
  const metrics = {
    Departments: (p) => p.department,
    Specialities: (p) => p.speciality,
    Availability: state,
    "Doctor workload": (p) => p.name,
    "Slot utilization": null,
    "Weekly workload": null,
  };
  const chart = () => {
    if (metric === "Weekly workload")
      return Array.from({ length: 7 }, (_, i) => {
        const date = dayjs(s.day).subtract(6 - i, "day");
        return {
          label: date.format("ddd"),
          count: totals(
            (p) =>
              visits(p).filter(
                (r) => r.data.Date === date.format("YYYY-MM-DD") && r.data.Time,
              ).length,
          ),
        };
      });
    if (metric === "Slot utilization")
      return [
        { label: "Open", count: totals((p) => free(p).length) },
        { label: "Booked", count: totals((p) => today(p).length) },
      ];
    const groups = new Map();
    for (const p of rows) {
      const key = metrics[metric](p);
      groups.set(
        key,
        (groups.get(key) || 0) +
          (metric === "Doctor workload" ? today(p).length : 1),
      );
    }
    return Array.from(groups, ([label, count]) => ({ label, count }));
  };
  const patch = (part) => edit({ ...draft, ...part });
  function submit(e) {
    e.preventDefault();
    try {
      const next = save(seed, s, 21, null, "tool/Save doctor", draft);
      set(next);
      edit(next.settings.providers.find((p) => p.id === next.events[0].id));
      toast.success("Doctor profile and schedule saved");
    } catch (err) {
      toast.error(err.message);
    }
  }
  if (draft) {
    const affected = visits(draft).filter(
      (r) =>
        r.data.Date >= s.day &&
        ["Leave", "Inactive", "Closed"].includes(
          availability(
            {
              ...s,
              settings: {
                ...s.settings,
                providers: list.map((p) => (p.id === draft.id ? draft : p)),
              },
            },
            draft.name,
            r.data.Date,
            r.data.Time,
            r.id,
          ),
        ),
    );
    return (
      <form className="stack" onSubmit={submit}>
        <PageHeader
          title={draft.id ? draft.name : "Add doctor"}
          subtitle={s.facility}
        >
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              edit(null);
              date({ from: "", to: "" });
            }}
          >
            All doctors
          </Button>
          <Button>Save doctor</Button>
        </PageHeader>
        {draft.id && (
          <Panel>
            <div className="filters">
              <StatusBadge>{draft.status}</StatusBadge>
              {draft.id} · {account(draft)?.email || "Login not linked"} ·{" "}
              {assistants(draft).length} assistants
            </div>
            <div className="filters">
              <Button asChild variant="outline">
                <Link to={"/work/4?doctor=" + encodeURIComponent(draft.name)}>
                  View appointments
                </Link>
              </Button>
              {!account(draft) && (
                <Button asChild>
                  <Link
                    to={
                      "/administration/users/new?role=DOCTOR&provider=" +
                      draft.id
                    }
                  >
                    Create doctor login
                  </Link>
                </Button>
              )}
              <Button asChild variant="outline">
                <Link
                  to={
                    "/administration/users/new?role=DOCTOR_PA&provider=" +
                    draft.id
                  }
                >
                  Assign new PA
                </Link>
              </Button>
              {assistants(draft).map((a) => (
                <Link
                  className="text-primary"
                  key={a.id}
                  to={"/administration/users/" + a.id + "/edit"}
                >
                  {a.name} · Reassign
                </Link>
              ))}
            </div>
          </Panel>
        )}
        <Panel>
          <h2>Personal & professional details</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Object.entries({
              name: "Full name",
              email: "Email",
              mobile: "Mobile",
              dob: "Date of birth",
              gender: "Gender",
              address: "Address",
              qualification: "Qualification",

              authority: "Registration authority",
              languages: "Languages spoken",
              followFee: "Follow-up fee (₹)",
              registration: "Registration number",

              experience: "Years of experience",
              fee: "Consultation fee (₹)",
              description: "Professional overview",
              room: "Consultation room",
            }).map(([k, label]) => (
              <Field
                key={k}
                label={label}
                required={[
                  "name",
                  "qualification",
                  "registration",
                  "speciality",
                  "experience",
                  "fee",
                ].includes(k)}
                readOnly={k === "name" && !!draft.id}
                type={
                  k === "dob"
                    ? "date"
                    : k === "email"
                      ? "email"
                      : ["experience", "fee", "followFee"].includes(k)
                        ? "number"
                        : "text"
                }
                value={draft[k] ?? ""}
                onChange={(e) =>
                  patch({
                    [k]:
                      e.target.type === "number" && e.target.value !== ""
                        ? Number(e.target.value)
                        : e.target.value,
                  })
                }
              />
            ))}
          </div>
          <div className="filters">
            <Pick
              label="Department"
              options={s.settings.departments}
              value={draft.department}
              onChange={(department) =>
                patch({ department, specialization: "", speciality: "" })
              }
            />
            <Pick
              label="Specialization"
              value={draft.specialization || ""}
              options={
                s.settings.specializations[draft.department] || [
                  draft.department + " Specialist",
                ]
              }
              onChange={(specialization) =>
                patch({ specialization, speciality: specialization })
              }
            />
            <Pick
              options={["Active", "Suspended", "Inactive"]}
              value={draft.status}
              onChange={(status) => patch({ status })}
            />
          </div>
        </Panel>
        <DoctorScheduleEditor draft={draft} patch={patch} s={s} />
        <Panel>
          <h2>Leave & affected bookings</h2>
          <div className="filters">
            <Pick
              value={leave.reason || "Planned leave"}
              options={["Planned leave", "Holiday", "Emergency unavailability"]}
              onChange={(reason) => date({ ...leave, reason })}
            />
            {["from", "to"].map((k) => (
              <Field
                key={k}
                label={k === "from" ? "First day" : "Last day"}
                type="date"
                value={leave[k]}
                onChange={(e) => date({ ...leave, [k]: e.target.value })}
              />
            ))}
            <Button
              type="button"
              variant="outline"
              disabled={!leave.from || leave.to < leave.from}
              onClick={() => {
                patch({ leaves: [...draft.leaves, leave] });
                date({ from: "", to: "" });
              }}
            >
              Add leave
            </Button>
          </div>
          {draft.leaves.map((x, i) => (
            <Button
              type="button"
              key={i}
              variant="ghost"
              onClick={() =>
                patch({ leaves: draft.leaves.filter((_, j) => i !== j) })
              }
            >
              {x.reason || "Planned leave"} · {x.from} – {x.to} · Remove
            </Button>
          ))}
          {affected.length > 0 && (
            <div className="rounded-xl p-4 bg-amber-500/10">
              <strong>
                {affected.length} bookings to review · no automatic
                cancellations
              </strong>
              {affected.map((r) => (
                <Link
                  key={r.id}
                  className="block py-1"
                  to={"/work/4?record=" + r.id}
                >
                  {r.id} · {r.data.Date} · {r.data.Time}
                </Link>
              ))}
            </div>
          )}
        </Panel>
        {draft.id && (
          <Panel>
            <h2>Activity history</h2>
            {s.events
              .filter((e) => e.id === draft.id)
              .map((e) => (
                <p key={e.time}>
                  {e.label} · {e.name} · {new Date(e.time).toLocaleString()}
                </p>
              ))}
            {!s.events.some((e) => e.id === draft.id) && (
              <p>No changes recorded.</p>
            )}
          </Panel>
        )}
        <Button>Save doctor</Button>
      </form>
    );
  }
  return (
    <div className="stack">
      <PageHeader title="Doctor Management" subtitle={s.facility}>
        <Button
          onClick={() =>
            edit({
              name: "",
              registration: "",
              speciality: "",
              qualification: "",
              status: "Active",
              start: "09:00",
              end: "17:00",
              days: [1, 2, 3, 4, 5],
              mode: "Duration",
              capacity: 24,
              duration: 20,
              leaves: [],
              department: s.settings.departments[0],
            })
          }
        >
          Add doctor
        </Button>
      </PageHeader>
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {[
          ["Total doctors", list.length],
          ["Available today", list.filter((p) => free(p).length).length],
          ["Open slots", list.reduce((n, p) => n + free(p).length, 0)],
          ["Active doctors", list.filter((p) => p.status === "Active").length],
          ["Unavailable today", list.filter((p) => !free(p).length).length],
          ["On leave", list.filter(leaveToday).length],
          ["Appointments today", list.reduce((n, p) => n + today(p).length, 0)],
          [
            "Booked slots",
            list.reduce(
              (n, p) => n + new Set(today(p).map((r) => r.data.Time)).size,
              0,
            ),
          ],
          ["Assigned PAs", list.reduce((n, p) => n + assistants(p).length, 0)],
        ].map(([k, v]) => (
          <Card key={k} className="gap-1 p-4">
            <small>{k}</small>
            <strong className="text-2xl">{v}</strong>
          </Card>
        ))}
      </div>
      <Panel>
        <div className="filters">
          <SearchInput
            value={q}
            onChange={search}
            placeholder="Name, ID or registration"
          />
          <Pick
            label="All departments"
            options={s.settings.departments}
            value={dept}
            onChange={filter}
          />
          <Pick
            label="All specialities"
            options={[...new Set(list.map((x) => x.speciality))]}
            value={speciality}
            onChange={special}
          />
          <Pick
            label="All statuses"
            value={status}
            options={[
              "Active",
              "Available today",
              "On leave",
              "Unavailable",
              "Suspended",
              "Inactive",
            ]}
            onChange={setStatus}
          />
          <Pick
            options={["Name", "Most slots", "Lowest fee"]}
            value={sort}
            onChange={order}
          />
          <Button
            variant="outline"
            disabled={!rows.length}
            onClick={() =>
              downloadCsv("Doctors", [
                ["Doctor", ...columns],
                ...rows.map((p) => [p.name, ...cells(p)]),
              ])
            }
          >
            Export CSV
          </Button>
          <Button variant="outline" onClick={() => toggle(!table)}>
            {table ? "Cards" : "Table"}
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            Print / PDF
          </Button>
        </div>
        {!rows.length && <p>No matching doctors.</p>}
        {table ? (
          <div className="overflow-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  {["Doctor", ...columns].map((x) => (
                    <th key={x} className="p-3">
                      {x}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <tr className="border-t" key={p.id}>
                    <td>
                      <Button variant="link" onClick={() => edit(p)}>
                        {p.name}
                      </Button>
                    </td>
                    {cells(p).map((v, i) => (
                      <td className="p-3" key={columns[i]}>
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <RecordGrid>
            {shown.map((p) => (
              <RecordCard
                key={p.id}
                title={p.name}
                person={p.name}
                subtitle={p.speciality + " · " + p.qualification}
                status={state(p)}
                meta={p.id}
                fields={[
                  [
                    "Weekly hours",
                    <span className="whitespace-pre-line">
                      {weeklyHours(p)}
                    </span>,
                  ],
                  [
                    "Today",
                    leaveToday(p)
                      ? "On leave"
                      : sessionLabel(sessions(p, s.day)) || "Day off",
                  ],
                  ["Next slot", free(p)[0] || "None today"],
                  ["Consultation", money(p.fee * 100)],
                  ["Bookings", visits(p).length],
                ]}
                onView={() => edit(p)}
              />
            ))}
          </RecordGrid>
        )}
        {last > 0 && (
          <div className="filters">
            <Button
              variant="outline"
              disabled={!current}
              onClick={() => go(current - 1)}
            >
              Previous
            </Button>
            {current + 1} / {last + 1}
            <Button
              variant="outline"
              disabled={current === last}
              onClick={() => go(current + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </Panel>
      {rows.length > 0 && (
        <Panel>
          <div className="filters">
            <h2>Doctor insights</h2>
            <Pick
              options={Object.keys(metrics)}
              value={metric}
              onChange={choose}
            />
          </div>
          <ChartContainer
            className="h-52 w-full"
            config={{ count: { label: metric, color: "var(--primary)" } }}
          >
            <BarChart data={chart()}>
              <XAxis dataKey="label" tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar
                dataKey="count"
                fill="var(--color-count)"
                radius={5}
                maxBarSize={52}
              />
            </BarChart>
          </ChartContainer>
        </Panel>
      )}
    </div>
  );
}
