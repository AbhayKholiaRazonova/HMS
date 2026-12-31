import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Pick } from "@/components/common";
import { availability } from "../../operations/advanced";
import { hours, times, doctorsFor } from "../../operations/providers";
import { keyFor, visible } from "../../operations/engine";
import { readState } from "../../operations/service";
import db from "@/mocks/dashboardSeed.js";
import { useEffect, useMemo, useState } from "react";

export function BookingSummary({ user, model, filters, change }) {
  const { role, preview } = model;
  const selected = filters.previewName;
  const pick = (previewName) => change({ ...filters, previewName });
  const facility = filters.facility || user.facility;
  const initial = useMemo(() => readState(db, facility), [facility]);
  const [latest, setLatest] = useState(null);
  useEffect(() => {
    const sync = (event) => {
      if (!event.key || event.key === keyFor(db, facility))
        setLatest(readState(db, facility));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [facility]);
  const s = latest?.facility === facility ? latest : initial;
  const sample = db.staff.filter((x) => x.roles.includes(role));
  const pa = role === "DOCTOR_PA",
    doctor = role === "DOCTOR";
  const identity = sample.find((x) => x.name === selected) || sample[0];
  const actor = preview
    ? { ...identity, status: "Active", assigned: [], facility: s.facility }
    : { ...user, facility: s.facility };
  const profiles = doctorsFor(s, actor).filter(
    (p) =>
      (!filters.department || p.department === filters.department) &&
      (!filters.speciality || p.speciality === filters.speciality),
  );
  const current = profiles.filter(
    (p) => !filters.doctor || p.name === filters.doctor,
  );
  const bookings = visible(s, actor, 4).filter(
    (r) =>
      current.some((x) => x.name === r.data.Provider) &&
      (!filters.status || r.status === filters.status),
  );
  const today = bookings.filter((x) => x.data.Date === s.day);
  const queue = today
    .filter((r) => ["In queue", "Ready"].includes(r.status))
    .sort((a, b) => (a.data.Token || 0) - (b.data.Token || 0));
  const free = current.reduce(
    (n, p) =>
      n +
      times(p, s.day).filter(
        (t) =>
          availability(s, p.name, s.day, t, null, actor.id) === "Available",
      ).length,
    0,
  );
  const cards = [
    ["Doctors", current.length, "/doctors"],
    ["Today's bookings", today.length, "/work/4?view=today"],
    [
      "Upcoming",
      bookings.filter((x) => x.data.Date > s.day).length,
      "/work/4?view=upcoming",
    ],
    ["Open slots", free, "/work/4?view=schedule"],
    [
      "Follow-ups",
      bookings.filter((x) => x.data.Type === "Follow-up").length,
      "/work/4?view=followup",
    ],
  ];
  if (pa || doctor)
    cards[0] = [
      "New visits",
      today.filter((x) => x.data.Type !== "Follow-up").length,
      "/work/4?view=today",
    ];
  if (!model.admin && !pa && !doctor) cards[0][2] = "/work/4";
  const p = current[0];
  return (
    <Card className="gap-3 p-4">
      <div className="flex flex-wrap gap-2 items-center">
        <strong className="mr-auto">
          {pa || doctor
            ? p
              ? p.name + " · " + p.speciality
              : "No assigned doctor"
            : "Booking overview"}
        </strong>
        {preview && (pa || doctor) && (
          <Pick
            options={sample.map((x) => x.name)}
            value={identity.name}
            onChange={pick}
          />
        )}
        {!preview && role === "RECEPTIONIST" && (
          <>
            <Button asChild>
              <Link to="/booking">Book appointment</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/work/3?view=existing">Existing Patient</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/work/4?view=today">Today's check-ins</Link>
            </Button>
          </>
        )}
        {!preview && pa && p?.status === "Active" && (
          <>
            <Button asChild size="sm">
              <Link to="/booking">Book appointment</Link>
            </Button>

            <Button asChild size="sm" variant="outline">
              <Link to="/booking?type=followup">Book follow-up</Link>
            </Button>
          </>
        )}
      </div>
      <div className="filters">
        {!pa && !doctor && (
          <Pick
            label="All doctors"
            options={profiles.map((x) => x.name)}
            value={filters.doctor}
            onChange={(v) => change({ ...filters, doctor: v })}
          />
        )}
        <Pick
          label="All booking statuses"
          options={[
            "Booked",
            "Checked in",
            "In queue",
            "Ready",
            "Completed",
            "Cancelled",
            "No-show",
          ]}
          value={filters.status}
          onChange={(v) => change({ ...filters, status: v })}
        />
        {(pa || doctor) && p && (
          <span>
            {p.department} · {hours(p, s.day)}
          </span>
        )}
      </div>
      <div className="grid gap-2 grid-cols-2 md:grid-cols-5">
        {cards.map(([label, n, path]) => {
          const content = (
            <>
              <span className="text-xs text-muted-foreground">{label}</span>
              <strong className="text-xl">{n}</strong>
            </>
          );
          const style = "grid p-3 rounded-xl bg-muted/50";
          return preview ? (
            <div className={style} key={label}>
              {content}
            </div>
          ) : (
            <Link
              key={label}
              className={style + " hover:bg-accent"}
              to={
                path +
                (filters.doctor
                  ? (path.includes("?") ? "&" : "?") +
                    "doctor=" +
                    encodeURIComponent(filters.doctor)
                  : "")
              }
            >
              {content}
            </Link>
          );
        })}
      </div>
      {pa && !preview && queue.length > 0 ? (
        <div className="grid gap-2">
          <strong>OPD queue</strong>
          {queue.map((r) => (
            <Link
              key={r.id}
              to={"/work/4?record=" + encodeURIComponent(r.id)}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 hover:bg-muted"
            >
              <span>
                {r.data.Token ? "Token " + r.data.Token + " | " : ""}
                {s.rows.find((x) => x.id === r.patient)?.data["Full name"] ||
                  r.patient}{" "}
                ({r.data.Time})
              </span>
              <span className="font-medium text-primary">
                {r.status === "Ready" ? "Ready" : "View patient"}
              </span>
            </Link>
          ))}
        </div>
      ) : (
        (pa || doctor) && (
          <div className="filters">
            {today.slice(0, 5).map((r) => (
              <span className="text-sm" key={r.id}>
                {r.data.Time} · {r.status}
              </span>
            ))}
          </div>
        )
      )}
    </Card>
  );
}
