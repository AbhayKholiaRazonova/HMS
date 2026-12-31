import { useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import {
  Activity,
  HeartPulse,
  Wind,
  FlaskConical,
  Pill,
  ClipboardList,
} from "lucide-react";
import dayjs from "dayjs";
import { read } from "../laboratory/store";
import { inpatientCare } from "./inpatientCare";
import "./inpatient.css";
const metrics = [
  ["pulse", "Pulse", "bpm", HeartPulse, "#0d9488"],
  ["oxygen", "SpO₂", "%", Wind, "#3b82f6"],
  ["systolic", "Blood pressure", "mmHg", Activity, "#8b5cf6"],
];
const when = (t) => dayjs(t).format("D MMM · HH:mm");
function Trends({ points }) {
  const [metric, select] = useState(0);
  const [key, label, unit, , color] = metrics[metric];
  const latest = points.at(-1),
    first = points[0];
  return (
    <section className="ip-panel">
      <div className="ip-row">
        <h3>Vital signs</h3>
        <small>
          {latest ? "Last check · " + when(latest.at) : "Awaiting first check"}
        </small>
      </div>
      <div className="ip-metrics">
        {metrics.map(([k, name, u, Icon, tone], i) => {
          const difference = latest?.[k] - first?.[k];
          return (
            <button
              key={k}
              type="button"
              aria-pressed={metric === i}
              style={{ "--tone": tone }}
              onClick={() => select(i)}
            >
              <span>
                <Icon size={17} />
                {name}
              </span>
              <strong>
                {latest
                  ? latest[k] + (i === 2 ? "/" + latest.diastolic : "")
                  : "—"}
              </strong>{" "}
              <small>{u}</small>
              {points.length > 1 && (
                <small className="block">
                  {i === 2 ? "Systolic · " : ""}
                  {difference > 0 ? "+" : ""}
                  {Number(difference.toFixed(1))}
                  {i === 1 ? " pp" : ""} since first check
                </small>
              )}
            </button>
          );
        })}
      </div>
      {points.length > 1 ? (
        <>
          <div className="ip-row">
            <b>
              {label} trend · {unit}
            </b>
            <small>
              {key === "systolic"
                ? "Systolic / diastolic"
                : points.length + " readings"}
            </small>
          </div>
          <div className="h-52 min-w-0" aria-label={label + " trend"}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={points}
                margin={{ top: 12, right: 24, bottom: 4, left: 0 }}
              >
                <CartesianGrid
                  stroke="var(--border)"
                  vertical={false}
                  strokeDasharray="4 4"
                />
                <XAxis
                  dataKey="at"
                  tickFormatter={(v) =>
                    dayjs(v).format(
                      dayjs(first.at).isSame(latest.at, "day")
                        ? "HH:mm"
                        : "D MMM HH:mm",
                    )
                  }
                  tickLine={false}
                  axisLine={false}
                  minTickGap={24}
                  fontSize={11}
                />
                <YAxis
                  width={38}
                  domain={[
                    "dataMin - 3",
                    key === "oxygen" ? 100 : "dataMax + 3",
                  ]}
                  tickLine={false}
                  axisLine={false}
                  fontSize={11}
                />
                <Tooltip
                  labelFormatter={when}
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                  }}
                />
                <Line
                  dataKey={key}
                  name={key === "systolic" ? "Systolic" : label}
                  unit={" " + unit}
                  stroke={color}
                  strokeWidth={3}
                  dot={{ r: 4, fill: color }}
                  isAnimationActive={false}
                />
                {key === "systolic" && (
                  <Line
                    dataKey="diastolic"
                    name="Diastolic"
                    unit=" mmHg"
                    stroke="#0d9488"
                    strokeWidth={3}
                    isAnimationActive={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : (
        <p>Two recorded checks are needed to show a trend.</p>
      )}
      {!!points.length && (
        <details>
          <summary>Checkup history ({points.length})</summary>
          {points
            .slice()
            .reverse()
            .map((x, i) => (
              <div key={i} className="ip-entry">
                <div>
                  {when(x.at)} · {x.actor}
                </div>
                <small>
                  {x.pulse} bpm · SpO₂ {x.oxygen}% · BP {x.systolic}/
                  {x.diastolic} mmHg
                </small>
              </div>
            ))}
        </details>
      )}
    </section>
  );
}
function Items({ title, icon: Icon, items }) {
  return (
    <section className="ip-panel">
      <h3>
        <Icon size={18} />
        {title}
      </h3>
      {items.length ? (
        items.map(([name, status, detail], i) => (
          <div key={i} className="ip-entry">
            <div className="ip-row">
              <b>{name}</b>
              <span>{status}</span>
            </div>
            <small>{detail}</small>
          </div>
        ))
      ) : (
        <p>None recorded for this admission.</p>
      )}
    </section>
  );
}
export default function InpatientProgress({
  s,
  p,
  current,
  seed,
  resultsOnly,
}) {
  let requests = [],
    failed = false;
  try {
    requests = read(s.facility).requests;
  } catch {
    failed = true;
  }
  const { demo, concern, progress, readings, tests, meds, notes } =
    inpatientCare(s, p, current, seed, requests);
  return (
    <div className="ip-rounds">
      {!resultsOnly && (
        <>
          <div className="ip-row">
            <div>
              <h2>Admission progress</h2>
              <p>{concern}</p>
            </div>
            <div className="ip-row">
              {demo && <small>Illustrative demo chart</small>}
              <span>{progress}</span>
            </div>
          </div>
          <div className="ip-grid">
            <Trends points={readings} />
            <section className="ip-panel">
              <h3>
                <ClipboardList size={18} />
                Round notes
              </h3>
              {notes.length ? (
                notes
                  .slice()
                  .reverse()
                  .map((x, i) => (
                    <div className="ip-entry" key={i}>
                      <small>
                        {when(x.at)} · {x.actor}
                      </small>
                      <p>{x.note}</p>
                    </div>
                  ))
              ) : (
                <p>No checkup notes recorded for this stay.</p>
              )}
              <div className="ip-foot">
                Progress reflects recorded observations. Vitals alone do not
                determine recovery.
              </div>
            </section>
          </div>
        </>
      )}
      {failed && <p role="alert">Laboratory records could not be loaded.</p>}
      <div className="ip-pair">
        <Items
          title="Tests & investigations"
          icon={FlaskConical}
          items={tests}
        />
        <Items title="Medicines" icon={Pill} items={meds} />
      </div>
    </div>
  );
}
