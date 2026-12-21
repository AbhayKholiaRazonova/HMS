import { doctorsFor, times } from "./providers";
import { useState, useEffect } from "react";
import dayjs from "dayjs";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Card } from "@/components/ui/card";
import { Panel, Field, Pick, StatusBadge } from "@/components/common";
import { availability, targets } from "./advanced";
import { match } from "./flows";
import { money } from "./engine";
import { statements, exportRows } from "./statements";

export function Safety({ items, field }) {
  const selected = field.value ? field.value.split(" · ") : [];
  return (
    <div className="grid gap-3 rounded-xl border p-4">
      <strong>Safety checks</strong>
      {items.map((x) => (
        <label className="flex gap-2 items-center" key={x}>
          <Checkbox
            checked={selected.includes(x)}
            onCheckedChange={(v) =>
              field.onChange(
                items
                  .filter((y) => (y === x ? v : selected.includes(y)))
                  .join(" · "),
              )
            }
          />
          {x}
        </label>
      ))}
    </div>
  );
}

export function Calendar({ s, user, rows, select, book, execute, move }) {
  const [mode, view] = useState("Day"),
    [date, setDate] = useState(s.day),
    [department, filter] = useState(""),
    [provider, pick] = useState(() => {
      const selected = new URLSearchParams(location.search).get("doctor");
      const options = doctorsFor(s, user);
      return (
        options.find((p) => p.name === selected)?.name || options[0]?.name || ""
      );
    }),
    [clock, tick] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 10000);
    return () => clearInterval(id);
  }, []);
  const profile = doctorsFor(s, user).find((x) => x.name === provider);
  const slots = times(profile, date);
  const authorized = match(user, "Q");
  const appts = rows.filter(
    (r) =>
      r.data.Provider === provider && r.data.Time && r.status !== "Cancelled",
  );
  const held = s.holds.find((x) => x.owner === user.id && x.until > clock);
  function choose(slot) {
    const data = { Provider: provider, Date: date, Time: slot };
    if (execute("Hold slot", data)) book(data);
  }
  return (
    <Panel>
      <div className="filters">
        <h2>Appointment calendar</h2>
        {["Day", "Week", "Month"].map((x) => (
          <Button
            key={x}
            variant={mode === x ? "default" : "outline"}
            onClick={() => view(x)}
          >
            {x}
          </Button>
        ))}
      </div>
      <div className="filters">
        <Field
          type="date"
          min={s.day}
          value={date}
          label="Schedule date"
          onChange={(e) => setDate(e.target.value || s.day)}
        />
        {!match(user, "DQ") && (
          <>
            <Pick
              label="All departments"
              value={department}
              options={[...new Set(s.directory.map((x) => x.department))]}
              onChange={(v) => {
                filter(v);
                pick(s.directory.find((x) => !v || x.department === v).doctor);
              }}
            />
            <Pick
              options={[
                ...new Set(
                  s.directory
                    .filter((x) => !department || department === x.department)
                    .map((x) => x.doctor),
                ),
              ]}
              value={provider}
              onChange={pick}
            />
          </>
        )}
      </div>
      {held && (
        <p className="text-primary">
          Held for you · {held.Provider} · {held.Date} · {held.Time} ·{" "}
          {Math.ceil((held.until - clock) / 60000)} min remaining
        </p>
      )}
      {mode !== "Day" ? (
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-7">
          {Array.from(
            { length: mode === "Week" ? 7 : dayjs(date).daysInMonth() },
            (_, i) => {
              const day = (
                mode === "Week" ? dayjs(date) : dayjs(date).startOf("month")
              )
                .add(i, "day")
                .format("YYYY-MM-DD");
              return (
                <Button
                  key={day}
                  variant="outline"
                  className="h-auto flex-col py-3"
                  onClick={() => {
                    setDate(day);
                    view("Day");
                  }}
                >
                  <strong>{dayjs(day).format("ddd D MMM")}</strong>
                  <small>
                    {
                      times(profile, day).filter(
                        (t) =>
                          availability(s, provider, day, t, null, user.id) ===
                          "Available",
                      ).length
                    }{" "}
                    open · {appts.filter((x) => x.data.Date === day).length}{" "}
                    visits
                  </small>
                </Button>
              );
            },
          )}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 xl:grid-cols-8">
          {!slots.length && (
            <p className="col-span-full text-muted-foreground">
              No consultation sessions for this date.
            </p>
          )}
          {slots.map((slot) => {
            const state = availability(s, provider, date, slot, null, user.id);
            const r = appts.find(
              (x) =>
                x.data.Date === date &&
                x.data.Time === slot &&
                x.status !== "No-show",
            );
            return (
              <Button
                key={slot}
                variant="outline"
                disabled={!r && (!authorized || state !== "Available")}
                className={
                  "h-auto py-2 flex-col gap-0.5 " +
                  (r
                    ? "bg-blue-500/10 text-blue-700 dark:text-blue-300"
                    : state === "Available"
                      ? "bg-teal-500/5 text-teal-700 dark:text-teal-300"
                      : "")
                }
                draggable={authorized && r?.status === "Booked"}
                onDragStart={(e) => {
                  if (r) e.dataTransfer.setData("text/plain", r.id);
                }}
                onDragOver={(e) => {
                  if (authorized && state === "Available") e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const origin = appts.find(
                    (x) =>
                      x.id === e.dataTransfer.getData("text/plain") &&
                      x.status === "Booked",
                  );
                  if (authorized && origin && state === "Available")
                    move(origin, { Date: date, Time: slot });
                }}
                onClick={() => (r ? select(r.id) : choose(slot))}
              >
                {slot}
                <small>{r ? "Booked" : state}</small>
                {r && (
                  <small className="max-w-full truncate">
                    {r.id} · {r.data.Channel}
                  </small>
                )}
              </Button>
            );
          })}
        </div>
      )}
      {authorized && (
        <p className="text-xs text-muted-foreground">
          Select an open time for a five-minute hold. Choosing another time
          releases your previous hold.
        </p>
      )}
    </Panel>
  );
}
export function Documents({ s, row, execute, user }) {
  const [type, pick] = useState(
    s.settings.documentTypes[row.module === 15 ? 5 : 0],
  );
  const canEdit = match(user, row.module === 15 ? "B" : "R");
  const docs = s.documents.filter(
    (x) =>
      x.record === row.id ||
      (!x.record && row.module === 3 && x.patient === row.id),
  );
  function upload(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 250 * 1024) return toast.error("250 KB maximum");
    const reader = new FileReader();
    reader.onload = () =>
      execute("Upload document", {
        type,
        record: row.id,
        name: file.name,
        content: reader.result,
      });
    reader.onerror = () => toast.error("Unable to read this file");
    reader.readAsDataURL(file);
  }
  return (
    <Panel>
      <h2>Documents · {docs.length}</h2>
      {canEdit && (
        <>
          <p className="text-sm">
            Fictional records only · PDF, TXT, PNG or JPG · 250 KB maximum.
            Upload the same filename to add a version.
          </p>
          <div className="filters">
            <Pick
              options={s.settings.documentTypes}
              value={type}
              onChange={pick}
            />
            <Field
              label="Upload file"
              type="file"
              accept=".pdf,.txt,.png,.jpg,.jpeg"
              onChange={upload}
            />
          </div>
        </>
      )}
      {docs.map((d) => (
        <div className="filters border-t pt-3" key={d.id}>
          <strong className="break-all">{d.name}</strong>
          <span>
            {d.type} · v{d.version} · {d.date}
          </span>
          {d.archived ? (
            <StatusBadge>Archived</StatusBadge>
          ) : (
            <>
              <Button variant="outline" asChild>
                <a
                  download={d.name}
                  href={
                    d.content ||
                    "data:text/plain;charset=utf-8," +
                      encodeURIComponent(d.text)
                  }
                >
                  Download
                </a>
              </Button>
              {canEdit && (
                <Button
                  variant="ghost"
                  onClick={() =>
                    execute("Archive document", { record: row.id, id: d.id })
                  }
                >
                  Archive
                </Button>
              )}
            </>
          )}
        </div>
      ))}
    </Panel>
  );
}

export function Automation({ s, execute }) {
  const [id, choose] = useState(1);
  const rule = s.rules.find((r) => r.id === id);
  const affected = targets(s, id);
  const act = (label, extra) => execute(label, { rule: id, ...extra });
  return (
    <Panel>
      <h2>Automation centre</h2>
      <p className="text-sm">
        Simulation only · no external messages or background jobs
      </p>
      <Pick
        options={s.rules.map((x) => x.name)}
        value={rule.name}
        onChange={(v) => choose(s.rules.find((x) => x.name === v).id)}
      />
      <Card className="p-4 gap-3">
        <div className="filters">
          <strong>{rule.trigger}</strong>
          <StatusBadge>{rule.enabled ? "Active" : "Disabled"}</StatusBadge>
        </div>
        <p>
          {rule.owner} · {rule.schedule} · {rule.action}
        </p>
        <p className="text-sm">
          Last run ·{" "}
          {rule.last ? new Date(rule.last).toLocaleString("en-IN") : "Never"} ·
          Next review {rule.next}
        </p>
        <p className="text-sm">
          Preview · {affected.length} matches ·{" "}
          {affected.slice(0, 12).join(", ") || "No matching records"}
        </p>
        <div className="filters">
          {["Dry run", "Run automation"].map((label) => (
            <Button
              key={label}
              disabled={!rule.enabled}
              variant={label === "Dry run" ? "outline" : "default"}
              onClick={() => act(label)}
            >
              {label}
            </Button>
          ))}
          <Button variant="outline" onClick={() => act("Toggle automation")}>
            {rule.enabled ? "Disable" : "Enable"}
          </Button>
          <Button
            variant="ghost"
            disabled={!rule.enabled}
            onClick={() => act("Run automation", { fail: true })}
          >
            Simulate failure
          </Button>
        </div>
      </Card>
      <h2>Run history</h2>
      {s.runs
        .filter((x) => x.rule === id)
        .map((x) => (
          <div key={x.id} className="filters border-t pt-3">
            <StatusBadge>{x.status}</StatusBadge>
            {new Date(x.time).toLocaleString("en-IN")} · {x.affected.length}{" "}
            matches{" "}
            {x.status === "Queued" && (
              <Button
                variant="outline"
                onClick={() => act("Cancel run", { id: x.id })}
              >
                Cancel run
              </Button>
            )}
            {x.status === "Failed" && (
              <Button onClick={() => act("Retry run", { id: x.id })}>
                Retry
              </Button>
            )}
          </div>
        ))}
    </Panel>
  );
}

export function Statements({ s, user }) {
  const [report, choose] = useState("Trial balance"),
    [from, start] = useState(s.day.slice(0, 7) + "-01"),
    [to, end] = useState(s.day),
    [centre, pick] = useState("");
  const reports = statements(s, from, to, centre);
  const lines = reports[report];
  return (
    <Panel>
      <h2>Financial statements · {s.closed ? "Closed" : "Open"}</h2>
      <p className="text-sm">
        Illustrative postings in INR. Balance sheet includes prior activity
        through the end date.
      </p>
      <div className="filters">
        <Pick options={Object.keys(reports)} value={report} onChange={choose} />
        <Field
          label="From"
          type="date"
          value={from}
          max={to}
          onChange={(e) => start(e.target.value)}
        />
        <Field
          label="Through"
          type="date"
          value={to}
          min={from}
          onChange={(e) => end(e.target.value)}
        />
        <Pick
          label="All cost centres"
          value={centre}
          onChange={pick}
          options={[
            ...new Set(
              [...s.ledger, ...s.rows.filter((r) => r.module === 16)].map(
                (x) => x.data["Cost centre"] || "Administration",
              ),
            ),
          ]}
        />
      </div>
      {from > to ? (
        <p role="alert">Check the date range.</p>
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {lines.map(([label, amount, detail], i) => (
              <Card key={i} className="p-4 gap-1 break-words">
                <small>{label}</small>
                <strong className="text-xl">
                  {typeof amount === "number" ? money(amount) : amount}
                </strong>
                <small>{detail}</small>
              </Card>
            ))}
          </div>
          {!lines.length && <p>No postings for these filters.</p>}
          <div className="filters">
            <Button variant="outline" onClick={() => window.print()}>
              Print / Save PDF
            </Button>
            {!match(user, "U") && (
              <Button
                disabled={!lines.length}
                onClick={() => exportRows(report, lines)}
              >
                Export CSV
              </Button>
            )}
          </div>
        </>
      )}
    </Panel>
  );
}
