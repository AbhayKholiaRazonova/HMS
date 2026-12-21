import { useState } from "react";
import dayjs from "dayjs";
import { Panel, Field, Pick } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { weekly, validateWeek, times, hours } from "./providers";
import { availability } from "./advanced";
const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export default function DoctorScheduleEditor({ draft, patch, s }) {
  const [day, setDay] = useState(draft.days[0]),
    [date, setDate] = useState(s.day);
  const week = weekly(draft),
    items = week[day] ?? [];
  const change = (entries, target = day) =>
    patch({ weekly: { ...week, [target]: entries } });
  const add = () =>
    change([
      ...items,
      {
        start: items.at(-1)?.end || "09:00",
        end: "18:00",
        mode: "Duration",
        duration: 15,
        capacity: 12,
      },
    ]);
  let error;
  try {
    validateWeek(draft);
  } catch (e) {
    error = e.message;
  }
  const preview = {
    ...s,
    settings: {
      ...s.settings,
      providers: [{ ...draft, facility: s.facility }],
    },
  };
  return (
    <Panel>
      <h2>Consultation hours</h2>
      <div className="filters">
        <Field
          label="Effective from"
          type="date"
          value={draft.effective || ""}
          onChange={(e) => patch({ effective: e.target.value })}
        />
        <label className="flex items-center gap-2">
          <Checkbox
            checked={!draft.paused}
            onCheckedChange={(on) => patch({ paused: !on })}
          />
          Schedule active
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-7">
        {days.map((d, i) => (
          <Button
            key={d}
            type="button"
            className="h-auto flex-col py-2"
            variant={day === i ? "default" : "outline"}
            onClick={() => setDay(i)}
          >
            {d}
            <small>
              {week[i]?.length
                ? week[i].map((x) => (
                    <span className="block" key={x.start}>
                      {x.start} – {x.end}
                    </span>
                  ))
                : "Off"}
            </small>
          </Button>
        ))}
      </div>
      <div className="filters">
        <label className="flex gap-2 items-center">
          <Checkbox
            checked={!!items.length}
            onCheckedChange={(on) => (on ? add() : change([]))}
          />
          {days[day]} available
        </label>
        {items.length > 0 && (
          <Pick
            label="Copy to weekday"
            value=""
            options={days.filter((d) => d !== days[day])}
            onChange={(v) => {
              if (v) {
                change(items, days.indexOf(v));
                setDay(days.indexOf(v));
              }
            }}
          />
        )}
        <Button type="button" variant="outline" onClick={add}>
          Add session
        </Button>
      </div>
      {items.map((item, i) => {
        const update = (part) =>
          change(items.map((x, j) => (j === i ? { ...x, ...part } : x)));
        return (
          <div
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 rounded-xl bg-muted/40 p-4"
            key={i}
          >
            {Object.entries({
              start: "Start",
              end: "End",
              capacity: "Maximum patients",
              duration: "Minutes per visit",
              from: "Break start",
              to: "Break end",
            }).map(([k, label]) => {
              const number = ["duration", "capacity"].includes(k);
              return (
                <Field
                  key={k}
                  label={label}
                  type={number ? "number" : "time"}
                  min={number ? 1 : undefined}
                  disabled={k === "duration" && item.mode === "Capacity"}
                  value={item[k] ?? ""}
                  onChange={(e) =>
                    update({
                      [k]: number ? Number(e.target.value) : e.target.value,
                    })
                  }
                />
              );
            })}
            <Pick
              value={item.mode}
              options={["Duration", "Capacity"]}
              onChange={(mode) => update({ mode })}
            />
            <Button
              type="button"
              className="self-end"
              variant="outline"
              onClick={() => change(items.filter((_, j) => i !== j))}
            >
              Remove session
            </Button>
          </div>
        );
      })}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      <div className="filters">
        <Field
          type="date"
          label="Preview date"
          value={date}
          onChange={(e) => setDate(e.target.value || s.day)}
        />
        <strong>
          {dayjs(date).format("dddd")} · {hours(draft, date)}
        </strong>
      </div>
      <div className="flex flex-wrap gap-2">
        {times(draft, date).map((t) => {
          const status = availability(preview, draft.name, date, t);
          return (
            <span
              key={t}
              className={
                status === "Available"
                  ? "rounded-md bg-primary/10 text-primary p-2 text-xs"
                  : "rounded-md bg-muted text-muted-foreground p-2 text-xs"
              }
            >
              {t} · {status}
            </span>
          );
        })}
      </div>
    </Panel>
  );
}
