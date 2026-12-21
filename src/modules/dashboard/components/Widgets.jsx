import { ChartContainer } from "@/components/ui/chart";
import { Line, LineChart } from "recharts";
import { sparklineData } from "../services/calculations";
function Sparkline({ records, field }) {
  const data = sparklineData(records, field);
  if (data.length < 2) return null;
  return (
    <ChartContainer
      aria-hidden="true"
      config={{ value: { label: "Trend", color: "var(--primary)" } }}
      className="h-8 w-16 aspect-auto pointer-events-none"
    >
      <LineChart accessibilityLayer={false} data={data}>
        <Line
          type="monotone"
          dataKey="value"
          stroke="var(--primary)"
          strokeWidth={2}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ChartContainer>
  );
}
import Alerts from "./Alerts";
import {
  UsersRound,
  Activity,
  BedDouble,
  IndianRupee,
  CalendarDays,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";
import { Panel, EmptyState } from "@/components/common";
import { format, human, select } from "../services/calculations";
import { Widget } from "./Worklist";
import { extra } from "../config";
export function KPIs({ model, open }) {
  const metrics = model.admin
    ? [0, 1, 2, 5].map((i) => model.metrics[i])
    : model.metrics;
  const n = metrics.length;
  return (
    <div className="metric-grid" data-count={n}>
      {metrics.map(({ title, records, key, value, comparison, source }, i) => {
        const Icon = model.admin
          ? [UsersRound, Activity, BedDouble, CalendarDays][i]
          : key
            ? IndianRupee
            : /appointment|schedule/i.test(title)
              ? CalendarDays
              : /patient|user/i.test(title)
                ? UsersRound
                : /bed/i.test(title)
                  ? BedDouble
                  : Activity;
        const Trend = comparison >= 0 ? ArrowUpRight : ArrowDownRight;
        return (
          <Tooltip key={title}>
            <TooltipTrigger asChild>
              <button
                className={
                  "col-span-12 sm:col-span-6 text-left min-w-0 " +
                  (n === 6 ? "xl:col-span-4" : "xl:col-span-3")
                }
                onClick={() => open(title, records)}
              >
                <Card className="metric-tile">
                  <div className="metric-label">
                    {title}
                    <span className="metric-icon">
                      <Icon size={17} />
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1 items-center justify-between">
                    <strong className="text-[clamp(20px,2vw,30px)] tracking-tight break-words">
                      {format(value, key)}
                    </strong>
                    <Sparkline records={records} field={key} />
                  </div>
                  {model.admin && i === 0 ? (
                    <div className="flex gap-2 flex-wrap text-xs font-medium">
                      <span className="text-teal-700 dark:text-teal-300">
                        {model.arrivals.length} incoming
                      </span>
                      <span className="text-red-700 dark:text-red-300">
                        {model.urgent.length} urgent
                      </span>
                    </div>
                  ) : (
                    <p
                      className="metric-trend"
                      data-direction={
                        comparison === null
                          ? "none"
                          : comparison < 0
                            ? "down"
                            : "up"
                      }
                    >
                      {comparison === null ? (
                        records[0]?.date ? (
                          "View records"
                        ) : (
                          "Current snapshot"
                        )
                      ) : (
                        <>
                          <Trend className="text-primary" size={15} />
                          {format(Math.abs(comparison), key)} vs prior period
                        </>
                      )}
                    </p>
                  )}
                </Card>
              </button>
            </TooltipTrigger>
            <TooltipContent>
              {title} · {key || "Count"} from {human(source)} · View details
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
export function Beds({ rows, open }) {
  const occupied = rows.filter((x) => x.status === "Occupied").length;
  return (
    <Panel>
      <div className="filters justify-between">
        <h2>
          Bed board ·{" "}
          {rows.length
            ? ((occupied / rows.length) * 100).toFixed(2) + "% occupied"
            : "No beds"}
        </h2>
        <Button variant="outline" onClick={() => open("Bed management", rows)}>
          View Bed Management
        </Button>
      </div>
      <p>
        {occupied} occupied ·{" "}
        {rows.filter((r) => r.status === "Available").length} available ·{" "}
        {rows.length} total
      </p>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {Object.entries(Object.groupBy(rows, (r) => r.ward)).map(
          ([name, list]) => {
            const used = list.filter((x) => x.status === "Occupied").length;
            return (
              <div key={name}>
                <b>
                  {name} · {used}/{list.length}
                </b>
                <Progress value={(100 * used) / list.length} className="my-3" />
                <div className="filters">
                  {list.map((r) => (
                    <Button
                      key={r.id}
                      size="sm"
                      variant="outline"
                      className={
                        r.status === "Occupied"
                          ? "bg-primary/10 text-primary"
                          : ""
                      }
                      onClick={() => open(r.id + " · " + r.status, [r])}
                    >
                      <BedDouble />
                      {r.id} · {r.status}
                    </Button>
                  ))}
                </div>
              </div>
            );
          },
        )}
      </div>
    </Panel>
  );
}
export function Summary({ source, model, open }) {
  const rows = model.rows[source];
  const pairs = [
    ["Total", source],
    ...[...new Set(rows.map((x) => x.status).filter(Boolean))].map((s) => [
      s,
      source + ":" + s,
    ]),
    ...(extra[source] || []),
  ];
  return (
    <Widget title={human(source)} rows={rows} open={open}>
      <div className="filters">
        {pairs.map(([title, spec]) => {
          const m = select(model.rows, spec);
          return (
            model.rows[m.source] && (
              <Button
                key={title}
                size="sm"
                variant="secondary"
                onClick={() => open(title, m.records)}
              >
                {title} · {format(m.value, m.key)}
              </Button>
            )
          );
        })}
      </div>
    </Widget>
  );
}

export function Feed({ model, open, owner, source }) {
  if (source !== "recentActivities")
    return (
      <Alerts
        key={source + owner}
        model={model}
        source={source}
        owner={owner}
      />
    );
  const list = [...model.rows[source]].sort((a, b) =>
    (b.date + b.time).localeCompare(a.date + a.time),
  );
  return (
    <Panel>
      <div className="filters justify-between">
        <h2>Recent activity</h2>
        <Button variant="ghost" onClick={() => open("Recent activity", list)}>
          View all
        </Button>
      </div>
      {!list.length && <EmptyState />}
      <div className="max-h-96 overflow-auto divide-y">
        {list.map((r) => (
          <button
            className="py-3 w-full flex gap-3 items-center text-left"
            key={r.id}
            onClick={() => open("Recent activity", [r])}
          >
            <Clock size={16} />
            <span>
              <b>{r.title}</b>
              <span className="block text-xs text-muted-foreground">
                {r.department} · {r.time} · {r.record}
              </span>
            </span>
          </button>
        ))}
      </div>
    </Panel>
  );
}
