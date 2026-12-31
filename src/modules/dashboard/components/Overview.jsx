import { RecordCard, RecordGrid } from "@/components/RecordCards";
import { CalendarDays } from "lucide-react";
import { useState } from "react";
import dayjs from "dayjs";
import { PieChart, Pie } from "recharts";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Siren,
  FlaskConical,
  HeartPulse,
  ShieldCheck,
  Pill,
  CalendarCheck,
  Stethoscope,
  Activity,
} from "lucide-react";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/common";
import { format } from "../services/calculations";
import { KPIs } from "./Widgets";
import { Status } from "./Worklist";
import ChartCard from "./ChartCard";

const iso = (d) => dayjs(d).format("YYYY-MM-DD");
function Heading({ title, action, label }) {
  return (
    <div className="widget-heading">
      <h2>{title}</h2>
      <Button
        variant="ghost"
        size="sm"
        aria-label={"View " + title}
        onClick={action}
      >
        {label || <ArrowUpRight />}
      </Button>
    </div>
  );
}
function Trends({ model, open }) {
  const [days, set] = useState(
    dayjs(model.period.to).diff(model.period.from, "day") >= 27 ? 30 : 7,
  );
  const from = iso(dayjs(model.period.to).subtract(days - 1, "day"));
  const data = {
    period: { from, to: model.period.to },
    rows: Object.fromEntries(
      Object.entries(model.history).map(([k, list]) => [
        k,
        list.filter((r) => r.date >= from),
      ]),
    ),
  };
  const definition = [
    "Patient overview",
    "bar",
    "trend",
    "encounters",
    "admissions:Admitted,Discharged",
  ];
  return (
    <ChartCard
      definition={definition}
      model={data}
      open={open}
      controls={
        <div className="period-switch" title={"Ending " + model.period.to}>
          {[7, 14, 30].map((n) => (
            <button key={n} onClick={() => set(n)} aria-pressed={days === n}>
              {n}D
            </button>
          ))}
        </div>
      }
    />
  );
}
export function Occupancy({ beds, open, expand }) {
  const occupied = beds.filter((b) => b.status === "Occupied");
  const values = Object.entries(Object.groupBy(beds, (b) => b.status)).map(
    ([name, list], i) => ({
      name,
      value: list.length,
      list,
      fill: "var(--chart-" + ((i % 5) + 1) + ")",
    }),
  );
  return (
    <Card className="occupancy">
      <Heading title="Bed occupancy" action={expand} />
      {!beds.length ? (
        <EmptyState />
      ) : (
        <>
          <div className="bed-ring">
            <ChartContainer
              className="aspect-square h-full w-full"
              config={{ value: { label: "Beds" } }}
            >
              <PieChart>
                <ChartTooltip
                  content={<ChartTooltipContent nameKey="name" hideLabel />}
                />
                <Pie
                  data={values}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="72%"
                  outerRadius="98%"
                  isAnimationActive={false}
                  startAngle={90}
                  endAngle={-270}
                  strokeWidth={2}
                  className="cursor-pointer"
                  onClick={(v) => open(v.name + " beds", v.list)}
                />
              </PieChart>
            </ChartContainer>
            <strong>
              {((100 * occupied.length) / beds.length).toFixed(2)}%
              <small>
                {occupied.length} of {beds.length} beds
              </small>
            </strong>
          </div>
          <div className="bed-key">
            {values.map((v) => (
              <button
                key={v.name}
                onClick={() => open(v.name + " beds", v.list)}
              >
                <i style={{ background: v.fill }} />
                {v.name} {v.value}
              </button>
            ))}
          </div>
          <div className="ward-list">
            {Object.entries(Object.groupBy(beds, (b) => b.ward)).map(
              ([name, list]) => {
                const n = list.filter((x) => x.status === "Occupied").length;
                return (
                  <button key={name} onClick={() => open(name, list)}>
                    <span>{name}</span>
                    <Progress value={(n / list.length) * 100} />
                    <b>
                      {n}/{list.length}
                    </b>
                  </button>
                );
              },
            )}
          </div>
        </>
      )}
    </Card>
  );
}
function Doctors({ rows, open }) {
  return (
    <Card className="doctor-widget">
      <Heading
        title="Doctor Availability"
        label="View all"
        action={() => open("Doctor Availability", rows)}
      />
      {rows[0]?.scheduleDate && (
        <small className="text-muted-foreground">
          Weekly hours · Slots for{" "}
          {dayjs(rows[0].scheduleDate).format("ddd, D MMM")}
        </small>
      )}
      {!rows.length && <EmptyState />}
      {rows.slice(0, 5).map((d) => (
        <button
          className="doctor-line"
          key={d.id}
          onClick={() => open(d.doctor, [d])}
        >
          <Avatar>
            <AvatarFallback>
              {d.doctor
                .split(" ")
                .slice(-2)
                .map((s) => s[0])}
            </AvatarFallback>
          </Avatar>
          <span>
            <b>{d.doctor}</b>
            <small>{d.department}</small>
            <small className="doctor-week">{d.weeklySchedule || d.shift}</small>
          </span>
          <span>
            <Status value={d.availability || d.status} />
            {d.openSlots > 0 && <small>Next · {d.next}</small>}
          </span>
        </button>
      ))}
    </Card>
  );
}
function Operations({ model, open, tab }) {
  const icons = [
    Siren,
    FlaskConical,
    HeartPulse,
    ShieldCheck,
    Pill,

    CalendarCheck,
    Stethoscope,
  ];
  const { metrics, secondary } = model;
  return (
    <Card className="operation-widget">
      <Heading title="Operations" action={() => tab("Alerts")} label="Alerts" />
      {[metrics[3], ...secondary, metrics[5], metrics[6]].map((m, i) => {
        const Icon = icons[i];
        return (
          <button
            key={m.title}
            className="operation-line"
            onClick={() => open(m.title, m.records)}
            title={
              m.comparison === null
                ? "Current snapshot"
                : "Change vs prior period · " + format(m.comparison, m.key)
            }
          >
            <Icon />
            {m.title}
            <b>{format(m.value, m.key)}</b>
          </button>
        );
      })}
    </Card>
  );
}
function Appointments({ model, change, open }) {
  const rows = model.rows.appointments,
    day = dayjs(model.period.to);
  return (
    <Card className="appointment-widget">
      <Heading
        title="Patient appointments"
        label="View all"
        action={() => open("Appointments", rows)}
      />
      <div className="day-strip">
        <button
          aria-label="Previous week"
          onClick={() => change(iso(day.subtract(7, "day")))}
        >
          <ChevronLeft />
        </button>
        {Array.from({ length: 7 }, (_, i) => {
          const d = day.add(i - 3, "day");
          return (
            <button
              key={iso(d)}
              aria-pressed={i === 3}
              onClick={() => change(iso(d))}
            >
              {d.format("ddd")}
              <b>{d.format("DD")}</b>
            </button>
          );
        })}
        <button
          aria-label="Next week"
          onClick={() => change(iso(day.add(7, "day")))}
        >
          <ChevronRight />
        </button>
      </div>
      {!rows.length ? (
        <EmptyState />
      ) : (
        <RecordGrid>
          {rows.slice(0, 6).map((r) => (
            <RecordCard
              className="compact-visit"
              key={r.id}
              title={r.patientName || r.doctor}
              fields={
                r.patientName
                  ? [
                      ["Doctor", r.doctor],
                      ["Arrival", r.checkIn],
                    ]
                  : []
              }
              status={r.status}
              icon={CalendarDays}
              subtitle={
                r.type + " · " + r.time + " · " + dayjs(r.date).format("DD MMM")
              }
              meta={r.id.replace("APPOINTMENTS-", "APT-")}
              onView={() => open("Appointment", [r])}
            />
          ))}
        </RecordGrid>
      )}
    </Card>
  );
}
function Agenda({ model, change, open }) {
  const { rows, period } = model;
  const events = rows.surgeries
    .filter((r) => r.date === period.to)
    .sort((a, b) => a.time.localeCompare(b.time));
  const recent = [...rows.recentActivities].sort((a, b) =>
    (b.date + b.time).localeCompare(a.date + a.time),
  );
  return (
    <aside className="agenda">
      <Card className="schedule-widget">
        <Calendar
          mode="single"
          weekStartsOn={1}
          selected={dayjs(period.to).toDate()}
          defaultMonth={dayjs(period.to).toDate()}
          onSelect={(d) => d && change(iso(d))}
        />
        <div className="calendar-divider" />
        <Heading
          title={dayjs(period.to).format("dddd, D MMM")}
          action={() => open("Surgery schedule", events)}
        />
        {!events.length ? (
          <p>No surgeries scheduled</p>
        ) : (
          events.map((e) => (
            <button
              key={e.id}
              className="agenda-line"
              onClick={() => open("Surgery schedule", [e])}
            >
              <time>{e.time}</time>
              <span>
                <b>{e.procedure}</b>
                <small>
                  {e.theatre} · {e.status}
                </small>
              </span>
            </button>
          ))
        )}
      </Card>
      <Card className="recent-widget">
        <Heading
          title="Recent activity"
          action={() => open("Recent activity", recent)}
        />
        {!recent.length && <p>No recent activity</p>}
        {recent.slice(0, 5).map((r) => (
          <button
            className="recent-line"
            key={r.id}
            onClick={() => open("Activity", [r])}
          >
            <Activity />
            <span>
              {r.title}
              <small>
                {r.department} · {r.time}
              </small>
            </span>
          </button>
        ))}
      </Card>
    </aside>
  );
}
export default function Overview({ model, open, change, tab, children }) {
  return (
    <div className="overview-layout">
      <div className="primary-metrics grid gap-[var(--gap)]">
        <KPIs model={model} open={open} />
        {children}
      </div>
      <div className="trend-row">
        <Trends model={model} open={open} />
        <Card className="p-5 gap-3 min-w-0">
          <Heading
            title="Patient flow"
            action={() => open("Registered patients", model.rows.registry)}
          />
          {[
            [
              "Not Arrived",
              "Confirmed · yet to arrive",
              model.arrivals,
              "bg-teal-500/10 text-teal-800 dark:text-teal-200",
            ],
            [
              "Urgent patients",
              "High or critical · active emergencies",
              model.urgent,
              "bg-red-500/10 text-red-800 dark:text-red-200",
            ],
            [
              "Checked in",
              "Arrived or waiting for consultation",
              model.waiting,
              "bg-blue-500/10 text-blue-800 dark:text-blue-200",
            ],
          ].map(([label, caption, list, tone]) => (
            <button
              key={label}
              onClick={() => open(label, list)}
              className={
                "flex items-center text-left gap-3 rounded-xl p-3 flex-1 hover:ring-1 transition " +
                tone
              }
            >
              <span className="flex-1">
                <strong>{label}</strong>
                <small className="block mt-1">{caption}</small>
              </span>
              <strong className="text-2xl tabular-nums">{list.length}</strong>
              <ArrowUpRight size={16} />
            </button>
          ))}
        </Card>
      </div>
      <div className="summary-row">
        <Occupancy
          beds={model.rows.beds}
          open={open}
          expand={() => tab("Capacity")}
        />
        <Doctors rows={model.rows.doctors} open={open} />
        <Operations model={model} open={open} tab={tab} />
      </div>
      <Appointments model={model} open={open} change={change} />
      <Agenda model={model} open={open} change={change} />
    </div>
  );
}
