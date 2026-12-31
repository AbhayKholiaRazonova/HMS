import ReminderConsent from "./ReminderConsent";
import dayjs from "dayjs";
import { useState, useRef, useEffect } from "react";
import { useNavigate, Link, useSearchParams, Navigate } from "react-router-dom";
import { useAuth } from "@/app/store";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  PageHeader,
  Panel,
  Field,
  Pick,
  SearchInput,
} from "@/components/common";
import db from "@/mocks/dashboardSeed.js";
import { readState, save, releaseHold } from "./service";
import { hours, times, doctorsFor } from "./providers";
import { availability } from "./advanced";
import { match } from "./flows";
import { money, visible } from "./engine";
export default function Booking() {
  const { user } = useAuth();
  return match(user, "QR") ? (
    <Wizard user={user} key={user.id + user.facility} />
  ) : (
    <Navigate to="/403" replace />
  );
}
function Wizard({ user }) {
  const [params] = useSearchParams(),
    navigate = useNavigate();
  const [s, set] = useState(() => readState(db, user.facility)),
    [step, next] = useState(0),
    [department, filter] = useState(""),
    [speciality, special] = useState(""),
    [query, search] = useState(""),
    [newPatient, create] = useState(false),
    [error, fail] = useState(""),
    [receipt, success] = useState(null);
  const [data, update] = useState({
    Date: s.day,
    Time: "",
    Type: params.get("type") === "followup" ? "Follow-up" : "New visit",
    Channel: match(user, "Q") ? "Doctor PA" : "Front Desk",
    Complaint: "",
    Duration: "",
    Patient: params.get("patient") || "",
  });
  const held = useRef(null);
  useEffect(
    () => () => {
      releaseHold(db, user.facility, held.current);
    },
    [user.facility],
  );
  function back(i) {
    if (i < 2 && held.current) {
      const latest = releaseHold(db, user.facility, held.current);
      held.current = null;
      if (latest) set(latest);
    }
    next(i);
  }
  const patch = (part) => {
    update({ ...data, ...part });
    fail("");
  };
  const list = doctorsFor(s, user).filter((p) => p.status === "Active");
  const providers = list.filter(
    (p) =>
      (!department || p.department === department) &&
      (!speciality || p.speciality === speciality),
  );
  const p = providers.find((x) => x.name === data.Provider);
  const open = (x) =>
    times(x, data.Date).filter(
      (t) =>
        availability(s, x.name, data.Date, t, null, user.id) === "Available",
    );
  const patients = visible(s, user, 3).filter((r) => r.status === "Registered");
  const person = patients.find((x) => x.id === data.Patient);
  const matches = newPatient
    ? patients.filter(
        (x) =>
          (data.Mobile && data.Mobile === x.data.Mobile) ||
          (data["Full name"]?.trim() &&
            data["Full name"].trim().toLowerCase() ===
              x.data["Full name"]?.toLowerCase()),
      )
    : [];
  const found = patients
    .filter((x) =>
      [x.id, x.patient, x.data["Full name"], x.data.Mobile]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .slice(0, 6);
  const labels = ["Doctor & date", "Available slots", "Patient", "Review"];
  const booking = receipt ? s.rows.find((x) => x.id === receipt) : null;
  function proceed(e) {
    e.preventDefault();
    try {
      if (step === 0 && !p) throw Error("Choose a doctor");
      if (step === 1) {
        if (!open(p).includes(data.Time))
          throw Error("Choose an available time");
        const reserved = save(db, s, 4, null, "tool/Hold slot", {
          Date: data.Date,
          Time: data.Time,
          Provider: p.name,
        });
        held.current = reserved.holds.find((h) => h.owner === user.id);
        set(reserved);
      }
      if (step === 2 && newPatient && !data["Appointment reminders"])
        throw Error("Choose Yes or No for appointment reminders");
      if (step === 2 && !newPatient && !person)
        throw Error("Choose a registered patient");
      if (step === 3) {
        const result = save(db, s, 4, null, "Book appointment", {
          ...data,
          newPatient,
          Complaint: data.Complaint || "Consultation",
          Duration: data.Duration || "Not recorded",
        });
        held.current = null;
        set(result);
        success(result.events[0].id);
        return;
      }
      fail("");
      next(step + 1);
    } catch (err) {
      fail(
        err.name === "ZodError" ? "Check all patient details." : err.message,
      );
      set(readState(db, user.facility));
    }
  }
  if (!list.length)
    return (
      <Panel>No active doctor assigned. Contact your administrator.</Panel>
    );
  if (booking)
    return (
      <Panel>
        <h1>Appointment confirmed</h1>
        <p>
          {booking.id} · {booking.patient}
        </p>
        <h2>
          {p.name} · {data.Date} · {data.Time}
        </h2>
        <p>
          {s.facility} · {p.department} · {p.room}
        </p>
        <p>Bring the appointment reference to reception for check-in.</p>
        <div className="filters">
          <Button onClick={() => navigate("/work/4?record=" + booking.id)}>
            View appointment
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            Print confirmation
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              success(null);
              next(0);
              update({
                Date: s.day,
                Time: "",
                Type: "New visit",
                Channel: data.Channel,
              });
              create(false);
              search("");
            }}
          >
            Book another appointment
          </Button>
        </div>
      </Panel>
    );
  return (
    <form className="stack" onSubmit={proceed}>
      <PageHeader
        title="Book appointment"
        subtitle={
          list[0].name + " · " + list[0].speciality + " · " + s.facility
        }
      >
        <Button asChild variant="outline">
          <Link to="/select-facility">Change facility</Link>
        </Button>
      </PageHeader>
      <div className="grid gap-2 grid-cols-2 md:grid-cols-4">
        {labels.map((l, i) => (
          <Button
            key={l}
            type="button"
            variant={i === step ? "default" : "outline"}
            disabled={i > step}
            onClick={() => back(i)}
          >
            {i + 1} · {l}
          </Button>
        ))}
      </div>
      {step === 0 && (
        <Panel>
          <div className="filters">
            <Pick
              label="All departments"
              options={[...new Set(list.map((x) => x.department))]}
              value={department}
              onChange={(v) => {
                filter(v);
                special("");
                patch({ Provider: "", Time: "" });
              }}
            />
            <Pick
              label="All specialities"
              options={[
                ...new Set(
                  list
                    .filter((x) => !department || x.department === department)
                    .map((x) => x.speciality),
                ),
              ]}
              value={speciality}
              onChange={(v) => {
                special(v);
                patch({ Provider: "", Time: "" });
              }}
            />
            <Field
              label="Appointment date"
              min={s.day}
              type="date"
              required
              value={data.Date}
              onChange={(e) => patch({ Date: e.target.value, Time: "" })}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {providers.map((x) => {
              const slots = open(x);
              return (
                <Card
                  key={x.id}
                  className={
                    "gap-2 p-4 " + (p === x ? "ring-2 ring-primary" : "")
                  }
                >
                  <strong>{x.name}</strong>
                  <p>
                    {x.department} · {x.speciality}
                  </p>
                  <small>
                    {x.qualification} · {x.experience} years ·{" "}
                    {money(x.fee * 100)}
                  </small>
                  <p>{x.description}</p>
                  <Button
                    type="button"
                    disabled={!slots.length}
                    variant={p === x ? "default" : "outline"}
                    onClick={() => patch({ Provider: x.name, Time: "" })}
                  >
                    {slots.length
                      ? slots.length + " open · Next " + slots[0]
                      : "Unavailable"}
                  </Button>
                </Card>
              );
            })}
          </div>
        </Panel>
      )}
      {step === 1 && p && (
        <Panel>
          <h2>
            {p.name} · {data.Date}
          </h2>
          <p>
            {open(p).length} available of {times(p, data.Date).length} slots ·{" "}
            {hours(p, data.Date)}
          </p>
          <div className="filters">
            {times(p, data.Date).map((t) => (
              <Button
                key={t}
                type="button"
                disabled={!open(p).includes(t)}
                variant={data.Time === t ? "default" : "outline"}
                onClick={() => patch({ Time: t })}
              >
                {t}
              </Button>
            ))}
          </div>
          <div className="filters">
            <Pick
              options={["New visit", "Follow-up"]}
              value={data.Type}
              onChange={(Type) => {
                patch({ Type });
                create(false);
              }}
            />
            {data.Channel}
          </div>
        </Panel>
      )}
      {step === 2 && (
        <Panel>
          <div className="filters" role="group" aria-label="Patient type">
            <Button
              type="button"
              aria-pressed={!newPatient}
              variant={newPatient ? "outline" : "default"}
              onClick={() => {
                create(false);
                fail("");
              }}
            >
              Existing Patient
            </Button>
            {data.Type !== "Follow-up" && (
              <Button
                type="button"
                aria-pressed={newPatient}
                variant={newPatient ? "default" : "outline"}
                onClick={() => {
                  create(true);
                  patch({ Patient: "", Previous: "" });
                  fail("");
                }}
              >
                New Patient
              </Button>
            )}
          </div>
          {!newPatient && (
            <>
              <SearchInput
                value={query}
                onChange={(value) => {
                  search(value);
                  patch({ Patient: "", Previous: "" });
                }}
                placeholder="Search name, UHID or phone"
              />
              <div className="filters">
                {found.map((r) => (
                  <Button
                    type="button"
                    variant={
                      person === r && !newPatient ? "default" : "outline"
                    }
                    key={r.id}
                    onClick={() => {
                      patch({ Patient: r.id, Previous: "" });
                      create(false);
                    }}
                  >
                    {r.data["Full name"]} · {r.id}
                  </Button>
                ))}
              </div>
              {!found.length && (
                <p role="status">
                  No matching patient. Check the name, UHID or phone number.
                </p>
              )}
            </>
          )}
          {person && data.Type === "Follow-up" && (
            <div className="grid gap-2">
              <h2>Previous appointments</h2>
              {visible(s, user, 4)
                .filter((r) => r.patient === person.id)
                .map((r) => (
                  <Button
                    type="button"
                    key={r.id}
                    variant={data.Previous === r.id ? "default" : "outline"}
                    className="h-auto whitespace-normal"
                    onClick={() =>
                      patch({ Previous: data.Previous === r.id ? "" : r.id })
                    }
                  >
                    {r.id} · {r.data.Date} · {r.data.Provider} · {r.status}
                  </Button>
                ))}
            </div>
          )}
          {match(user, "QR") && (
            <div className="filters">
              Contact method{" "}
              <Pick
                options={["Phone", "WhatsApp", "In-person", "Other"]}
                value={data.Contact || "Phone"}
                onChange={(Contact) => patch({ Contact })}
              />
            </div>
          )}
          {newPatient && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Date of birth (optional)"
                type="date"
                max={s.day}
                value={data.DOB || ""}
                onChange={(e) => {
                  const DOB = e.target.value;
                  patch({
                    DOB,
                    Age: DOB
                      ? String(dayjs(s.day).diff(dayjs(DOB), "year"))
                      : "",
                  });
                }}
              />
              {matches.length > 0 && (
                <div className="grid gap-2 col-span-full">
                  <strong>Possible matches · select to reuse UHID</strong>
                  {matches.map((x) => (
                    <Button
                      key={x.id}
                      type="button"
                      variant="outline"
                      onClick={() => {
                        patch({ Patient: x.id, Previous: "" });
                        create(false);
                      }}
                    >
                      {x.data["Full name"]} · {x.id} ·{" "}
                      {x.data.DOB || x.data.Mobile}
                    </Button>
                  ))}
                </div>
              )}
              {[
                "Full name",
                "Mobile",
                "Age",
                "Address",
                "Emergency contact",
              ].map((k) => (
                <Field
                  key={k}
                  required
                  label={k}
                  readOnly={k === "Age" && !!data.DOB}
                  type={k === "Age" ? "number" : "text"}
                  value={data[k] || ""}
                  onChange={(e) => patch({ [k]: e.target.value })}
                />
              ))}
              <Pick
                options={["Female", "Male", "Other"]}
                label="Gender"
                value={data.Gender}
                onChange={(Gender) => patch({ Gender })}
              />
              <ReminderConsent
                value={data["Appointment reminders"]}
                onChange={(value) => patch({ "Appointment reminders": value })}
              />
            </div>
          )}
          {person && (
            <p>
              {person.data["Full name"]} · {person.id} ·{" "}
              {
                s.rows.filter(
                  (x) =>
                    x.patient === person.id &&
                    x.module === 4 &&
                    providers.some((p) => p.name === x.data.Provider),
                ).length
              }{" "}
              related bookings
            </p>
          )}
          <Field
            label="Reason for visit (optional)"
            value={data.Complaint || ""}
            onChange={(e) => patch({ Complaint: e.target.value })}
          />
        </Panel>
      )}
      {step === 3 && p && (
        <Panel>
          <h2>
            {newPatient ? data["Full name"] : person?.data["Full name"]} ·{" "}
            {newPatient ? "UHID on confirmation" : data.Patient}
          </h2>
          <p>
            {p.department} · {p.speciality} · {p.name}
          </p>
          {newPatient && (
            <p>Appointment reminders · {data["Appointment reminders"]}</p>
          )}
          <strong>
            {data.Date} · {data.Time} ·{" "}
            {money(
              (data.Type === "Follow-up"
                ? p.followFee === ""
                  ? p.fee
                  : (p.followFee ?? p.fee)
                : p.fee) * 100,
            )}
          </strong>
          <p>
            {data.Type} · {data.Channel} · {data.Complaint}
          </p>
        </Panel>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      <div className="filters">
        <Button
          type="button"
          variant="outline"
          onClick={() => (step ? back(step - 1) : navigate("/work/4"))}
        >
          {step ? "Back" : "Cancel"}
        </Button>
        <Button key={step} type="submit">
          {step === 3 ? "Confirm booking" : "Continue"}
        </Button>
      </div>
    </form>
  );
}
