import dayjs from "dayjs";
import { useState } from "react";
import { Bar, BarChart, XAxis, Pie, PieChart } from "recharts";
import { Button } from "@/components/ui/button";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Panel, Pick } from "@/components/common";
import { doctorsFor, times } from "./providers";
import { availability } from "./advanced";
import { downloadCsv } from "./statements";
import { match } from "./flows";
export default function BookingOverview({ s, user, rows, apply }) {
  const [metric, choose] = useState("Weekly bookings");
  const doctors = doctorsFor(s, user);
  const bookings = rows.filter((r) => r.data.Time);
  const today = bookings.filter((r) => r.data.Date === s.day);
  const open = doctors.reduce(
    (sum, p) =>
      sum +
      times(p, s.day).filter(
        (t) => availability(s, p.name, s.day, t) === "Available",
      ).length,
    0,
  );
  const taken = new Set(
    today
      .filter((r) => !["Cancelled", "No-show", "Waiting"].includes(r.status))
      .map((r) => r.data.Provider + "-" + r.data.Time),
  ).size;
  const categories = {
    "Booking source": "Channel",
    Department: "Department",
    Doctor: "Provider",
    "Appointment status": "status",
  };
  const groups = new Map();
  if (metric === "Weekly bookings") {
    for (let i = 6; i >= 0; i--) {
      const date = dayjs(s.day).add(i, "day");
      groups.set(
        date.format("ddd D"),
        bookings.filter((r) => r.data.Date === date.format("YYYY-MM-DD"))
          .length,
      );
    }
  } else if (metric === "Slot utilization") {
    groups.set("Available", open);
    groups.set("Booked", taken);
  } else
    for (const row of bookings) {
      const label =
        metric === "Appointment status"
          ? row.status
          : row.data[categories[metric]] || "Unspecified";
      groups.set(label, (groups.get(label) || 0) + 1);
    }
  const data = Array.from(groups, ([label, count], i) => ({
    label,
    count,
    fill: "var(--chart-" + ((i % 5) + 1) + ")",
  }));
  const cards = [
    ["Bookings today", "", ""],
    ["Confirmed", "Booked"],
    ["New visits", "", "New visit"],
    ["Follow-ups", "", "Follow-up"],
    ["Checked in", "Checked in"],
    ["Completed", "Completed"],
    ["Cancelled", "Cancelled"],
    ["No-show", "No-show"],
  ];
  return (
    <Panel>
      <div className="filters">
        <h2>Booking overview</h2>
        <small>
          {s.day} · {open} available slots · {taken} booked slots
        </small>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {cards.map(([label, status, type]) => (
          <Button
            key={label}
            variant="outline"
            className="h-auto justify-between p-3"
            onClick={() =>
              apply(status, {
                Timed: "yes",
                From: s.day,
                Until: s.day,
                Type: type || "",
              })
            }
          >
            {label}
            <strong>
              {
                today.filter(
                  (r) =>
                    (!status || r.status === status) &&
                    (!type || r.data.Type === type),
                ).length
              }
            </strong>
          </Button>
        ))}
      </div>
      <details>
        <summary className="cursor-pointer text-sm text-primary">
          Booking charts
        </summary>
        <Pick
          options={[
            "Weekly bookings",
            ...Object.keys(categories),
            "Slot utilization",
          ]}
          value={metric}
          onChange={choose}
        />
        {!data.some((d) => d.count) ? (
          <p>No bookings in this view.</p>
        ) : (
          <ChartContainer
            config={{ count: { label: metric } }}
            className="w-full h-48"
          >
            {metric === "Appointment status" ? (
              <PieChart>
                <ChartTooltip
                  content={<ChartTooltipContent nameKey="label" />}
                />
                <Pie
                  data={data}
                  nameKey="label"
                  dataKey="count"
                  innerRadius="50%"
                />
              </PieChart>
            ) : (
              <BarChart data={data}>
                <XAxis dataKey="label" />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" maxBarSize={48} radius={5} />
              </BarChart>
            )}
          </ChartContainer>
        )}
      </details>
    </Panel>
  );
}
export function BookingExport({ rows, user }) {
  if (!match(user, "A")) return null;
  return (
    <Button
      variant="outline"
      disabled={!rows.length}
      onClick={() =>
        downloadCsv("Appointments", [
          [
            "Appointment",
            "UHID",
            "Type",
            "Doctor",
            "Department",
            "Date",
            "Time",
            "Channel",
            "Created by",
            "Status",
          ],
          ...rows.map(({ id, patient, data: d, status }) => [
            id,
            patient,
            d.Type,
            d.Provider,
            d.Department,
            d.Date,
            d.Time,
            d.Channel,
            d["Created by"],
            status,
          ]),
        ])
      }
    >
      Export appointments
    </Button>
  );
}
