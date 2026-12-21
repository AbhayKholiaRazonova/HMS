import dayjs from "dayjs";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from "@/components/ui/chart";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common";
import {
  chartPeriod,
  format,
  human,
  measure,
  select,
} from "../services/calculations";
import { ArrowUpRight } from "lucide-react";
const color = (i) => "var(--chart-" + ((i % 5) + 1) + ")";
export default function ChartCard({ definition, model, open, controls }) {
  const [title, type, group, ...specs] = definition;
  const horizontal = type === "horizontal",
    pie = ["pie", "donut"].includes(type),
    Root = type === "area" ? AreaChart : type === "line" ? LineChart : BarChart,
    Mark = type === "area" ? Area : type === "line" ? Line : Bar;
  const groups = new Map(),
    config = {},
    single = model.period.from === model.period.to;
  const unplaced = [];
  const series = specs.map((spec, i) => {
    const { records, source, key } = select(model.rows, spec),
      id = "v" + i,
      condition = spec.split(":")[1];
    config[id] = {
      label:
        source === "payments"
          ? "Revenue"
          : source === "finance"
            ? "Expenses"
            : source === "encounters"
              ? "OPD"
              : source === "admissions" &&
                  (controls || specs.includes("encounters"))
                ? "IPD"
                : condition?.startsWith("!")
                  ? "Pending"
                  : condition?.replaceAll("_", " ") ||
                    human(key?.replace("~", "") || source),
      color: color(i),
    };
    for (const r of records) {
      const name =
        group === "trend"
          ? chartPeriod(r, single ? "hour" : "day")
          : group === "month" || group === "date"
            ? chartPeriod(r, group === "month" ? "month" : "day")
            : r[group];
      if (name === null) {
        unplaced.push(r);
        continue;
      }
      if (!groups.has(name))
        groups.set(name, { name, records: [], values: {} });
      const item = groups.get(name);
      item.records.push(r);
      (item.values[id] ??= []).push(r);
    }
    return { id, key };
  });
  const points = [...groups.values()]
    .sort((a, b) => String(a.name).localeCompare(String(b.name)))
    .map((item, i) => {
      for (const { id, key } of series)
        item[id] = measure(item.values[id] || [], key);
      if (pie) {
        item.fill = color(i);
        config[item.name] = { label: item.name, color: item.fill };
      }
      if ((group === "trend" && !single) || group === "date")
        item.name = dayjs(item.name).format("DD MMM");
      return item;
    });
  function drill(d) {
    const item = d?.payload || d;
    if (item?.records) open(title + " · " + item.name, item.records);
  }
  const tooltip = (
    <ChartTooltip
      content={
        <ChartTooltipContent
          formatter={(value, name, item) => (
            <span>
              {pie ? item.payload.name : config[name]?.label} ·{" "}
              <b>{format(value, series[0].key)}</b>
            </span>
          )}
        />
      }
    />
  );
  return (
    <Card className="chart-card gap-3 p-5">
      <div className="flex justify-between items-center">
        <h2>{title}</h2>
        {controls || (
          <Button
            variant="ghost"
            size="icon"
            aria-label={"View " + title}
            onClick={() =>
              open(title, points.flatMap((p) => p.records).concat(unplaced))
            }
          >
            <ArrowUpRight />
          </Button>
        )}
      </div>
      {unplaced.length > 0 && (
        <button
          className="text-left text-xs text-muted-foreground underline"
          onClick={() => open(title + " · Missing date or time", unplaced)}
        >
          {unplaced.length} missing date or time · View records
        </button>
      )}
      {!points.length ? (
        <EmptyState />
      ) : (
        <ChartContainer
          aria-label={title}
          config={config}
          className="h-64 w-full aspect-auto"
        >
          {pie ? (
            <PieChart>
              {tooltip}
              <Pie
                isAnimationActive={false}
                data={points}
                dataKey="v0"
                nameKey="name"
                innerRadius={type === "pie" ? 0 : "58%"}
                outerRadius="88%"
                strokeWidth={2}
                onClick={drill}
                className="cursor-pointer"
              />
              <ChartLegend
                content={
                  <ChartLegendContent
                    nameKey="name"
                    className="flex-wrap gap-2"
                  />
                }
              />
            </PieChart>
          ) : (
            <Root
              data={points}
              layout={horizontal ? "vertical" : "horizontal"}
              margin={{ top: 10, right: 14, bottom: 6, left: 0 }}
            >
              <CartesianGrid vertical={false} />
              <XAxis
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
                {...(horizontal
                  ? { type: "number" }
                  : { dataKey: "name", minTickGap: 6 })}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={horizontal ? 94 : 40}
                {...(horizontal
                  ? { type: "category", dataKey: "name" }
                  : {
                      tickFormatter: (n) =>
                        n >= 1000
                          ? new Intl.NumberFormat("en-IN", {
                              notation: "compact",
                              maximumFractionDigits: 1,
                            }).format(n)
                          : n,
                    })}
              />
              {tooltip}
              {specs.length > 1 && (
                <ChartLegend content={<ChartLegendContent />} />
              )}
              {series.map(({ id }, i) => (
                <Mark
                  key={id}
                  type="monotone"
                  isAnimationActive={false}
                  className="cursor-pointer"
                  onClick={drill}
                  dataKey={id}
                  stroke={color(i)}
                  strokeWidth={2}
                  fill={type === "line" ? "none" : color(i)}
                  fillOpacity={type === "area" ? 0.15 : 0.9}
                  stackId={type === "stack" ? "total" : undefined}
                  maxBarSize={controls ? 10 : 32}
                  radius={3}
                  dot={points.length === 1}
                  {...(type === "line" || type === "area"
                    ? { activeDot: { onClick: (_, dot) => drill(dot) } }
                    : {})}
                />
              ))}
            </Root>
          )}
        </ChartContainer>
      )}
    </Card>
  );
}
