import { Link } from "react-router-dom";
import { RecordCard, RecordGrid } from "@/components/RecordCards";
import { useEffect, useState } from "react";
import dayjs from "dayjs";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  ArrowUpRight,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Status } from "./components/Worklist";
import { useAuth } from "@/app/store";
import { getMyAppointments } from "./services/dashboardService";
import "./schedule.css";

const iso = (d) => dayjs(d).format("YYYY-MM-DD");
const time = (r) => dayjs(r.date + "T" + r.time).format("h:mm A");
const filters = {
  All: () => true,
  Waiting: (r) => r.status === "Waiting",
  Upcoming: (r) => ["Confirmed", "Checked in"].includes(r.status),
  "Follow-ups": (r) => r.type === "Follow-up",
  Completed: (r) => r.status === "Completed",
};
function Patient({ row }) {
  return (
    <span className="flex items-center gap-3 min-w-0">
      <Avatar className="size-9">
        <AvatarFallback className="text-xs font-semibold bg-primary/10 text-primary">
          {row.name
            .split(" ")
            .map((x) => x[0])
            .slice(0, 2)
            .join("")}
        </AvatarFallback>
      </Avatar>
      <span className="min-w-0">
        <strong className="block truncate font-semibold">{row.name}</strong>
        <span className="text-xs text-muted-foreground">{row.patient}</span>
      </span>
    </span>
  );
}
export default function DoctorSchedule() {
  const { user } = useAuth();
  return <Schedule key={user.id + user.facility} user={user} />;
}
function Schedule({ user }) {
  const [data, load] = useState(),
    [error, fail] = useState(""),
    [attempt, retry] = useState(0);
  const [date, setDate] = useState(""),
    [tab, select] = useState("All"),
    [query, search] = useState(""),
    [selected, view] = useState(null),
    [calendar, toggle] = useState(false);
  useEffect(() => {
    let active = true;
    getMyAppointments().then(
      (result) => {
        if (active) load(result);
      },
      (e) => {
        if (active) fail(e.message);
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);
  if (error)
    return (
      <Card className="p-6">
        {error}
        <Button
          onClick={() => {
            fail("");
            retry(attempt + 1);
          }}
        >
          Retry
        </Button>
      </Card>
    );
  if (!data) return <Skeleton className="h-80" />;
  const { today, appointments } = data,
    day = date || today;
  const scheduled = appointments
    .filter((r) => r.date === day)
    .sort((a, b) => a.time.localeCompare(b.time));
  const filtered = scheduled
    .filter(filters[tab])
    .filter((r) =>
      [r.name, r.patient, r.id, r.type, r.status]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    );
  const waiting = scheduled.filter(filters.Waiting);
  const days = new Set(appointments.map((r) => r.date));
  function change(next) {
    setDate(iso(next));
    toggle(false);
    search("");
    select("All");
  }
  return (
    <section className="schedule stack">
      <header className="flex flex-wrap gap-4 items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">My Appointments</h1>
          <p className="mt-1 text-sm">
            {user.name} · {user.departments.join(", ")}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            onClick={() => change(today)}
            disabled={day === today}
          >
            Today
          </Button>
          <div className="flex items-center rounded-lg border bg-card">
            <Button
              size="icon"
              variant="ghost"
              aria-label="Previous day"
              onClick={() => change(dayjs(day).subtract(1, "day"))}
            >
              <ChevronLeft />
            </Button>
            <Popover open={calendar} onOpenChange={toggle}>
              <PopoverTrigger asChild>
                <Button variant="ghost" className="px-2">
                  <CalendarDays className="text-primary" />
                  {dayjs(day).format("DD MMM YYYY")}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-auto p-1">
                <Calendar
                  mode="single"
                  selected={dayjs(day).toDate()}
                  defaultMonth={dayjs(day).toDate()}
                  onSelect={(d) => d && change(d)}
                  modifiers={{ booked: (d) => days.has(iso(d)) }}
                  modifiersClassNames={{
                    booked: "underline underline-offset-4 decoration-primary",
                  }}
                />
              </PopoverContent>
            </Popover>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Next day"
              onClick={() => change(dayjs(day).add(1, "day"))}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      </header>
      <Card className="gap-0 py-0 overflow-hidden">
        <div className="flex items-center justify-between flex-wrap gap-4 px-5 py-5">
          <div>
            <h2 className="font-semibold text-lg tracking-tight">
              {day === today
                ? "Today’s schedule"
                : dayjs(day).format("dddd, D MMMM")}
            </h2>
            <p className="text-xs mt-1">
              {scheduled.length} appointments · {user.facility}
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search
              className="absolute left-3 top-3 text-muted-foreground"
              size={16}
            />
            <Input
              className="pl-9 pr-8 !h-10 shadow-none"
              aria-label="Search patients"
              placeholder="Search patient or UHID"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {query && (
              <Button
                size="icon"
                className="absolute right-1 top-0.5"
                variant="ghost"
                aria-label="Clear search"
                onClick={() => search("")}
              >
                <X />
              </Button>
            )}
          </div>
        </div>
        <div className="schedule-tabs">
          {Object.entries(filters).map(([name, test]) => (
            <button
              key={name}
              aria-pressed={name === tab}
              onClick={() => select(name)}
            >
              {name}
              <span>{scheduled.filter(test).length}</span>
            </button>
          ))}
        </div>
        {!!filtered.length && (
          <div className="p-4">
            <RecordGrid>
              {filtered.map((r) => (
                <RecordCard
                  className="visit"
                  key={r.id}
                  title={r.name}
                  person={r.name}
                  status={r.status}
                  subtitle={r.patient}
                  fields={[
                    ["Time", time(r)],
                    ["Visit type", r.type],
                  ]}
                  meta={r.id.replace("APPOINTMENTS-", "APT-")}
                  onView={() => view(r)}
                />
              ))}
            </RecordGrid>
          </div>
        )}
        {!filtered.length && (
          <div className="text-center py-14 px-4">
            <CalendarDays className="mx-auto text-muted-foreground mb-3" />
            <strong>
              {scheduled.length
                ? "No matching appointments"
                : "No appointments scheduled"}
            </strong>
            <p className="mt-1">
              {scheduled.length
                ? "Try a different search or filter."
                : "Select another date to review your schedule."}
            </p>
            {!!scheduled.length && (
              <Button
                variant="link"
                onClick={() => {
                  select("All");
                  search("");
                }}
              >
                Reset filters
              </Button>
            )}
          </div>
        )}
        <footer className="flex justify-between items-center flex-wrap gap-2 border-t px-5 py-3 text-xs text-muted-foreground">
          <span>
            Showing {filtered.length} of {scheduled.length} appointments
          </span>
          {!!waiting.length && (
            <Button
              size="sm"
              variant="ghost"
              className="text-primary text-xs"
              onClick={() => view(waiting[0])}
            >
              <UsersRound />
              Next waiting patient
              <ArrowUpRight />
            </Button>
          )}
        </footer>
      </Card>
      {selected && (
        <Sheet open onOpenChange={() => view(null)}>
          <SheetContent className="w-full sm:max-w-md gap-6 p-6 overflow-auto">
            <SheetHeader className="p-0">
              <SheetTitle>Appointment details</SheetTitle>
              <SheetDescription>{selected.id}</SheetDescription>
            </SheetHeader>
            <div className="flex flex-wrap gap-3 items-center justify-between">
              <Patient row={selected} />
              <Status value={selected.status} />
            </div>
            <dl className="divide-y border-y">
              {Object.entries({
                Date: dayjs(day).format("ddd, D MMM YYYY"),
                Time: time(selected),
                "Visit type": selected.type,
                Doctor: selected.doctor,
                Department: selected.department,
                Facility: selected.facility,
              }).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-4">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="font-medium text-right">{v}</dd>
                </div>
              ))}
            </dl>
            <Button asChild>
              <Link to={"/patients/" + selected.patient}>
                Open patient details
              </Link>
            </Button>
            <Button variant="outline" onClick={() => view(null)}>
              Back to schedule
            </Button>
          </SheetContent>
        </Sheet>
      )}
    </section>
  );
}
