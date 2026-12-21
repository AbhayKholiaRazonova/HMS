import { Link } from "react-router-dom";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";
import { Panel } from "@/components/common";
import { Button } from "@/components/ui/button";
import { names, modulesFor, match } from "./flows";
import { visible, money } from "./engine";

export function Timeline({ s, row, user }) {
  const clinical = match(user, "DNGHO");
  const records = modulesFor(user)
    .filter((m) => m < 16)
    .flatMap((m) => visible(s, user, m))
    .filter((r) => r.patient === row.patient);
  const events = clinical
    ? records
        .flatMap((r) => r.history)
        .filter((e) => e.values?.Vitals?.split("/").length === 4)
        .sort((a, b) => a.time.localeCompare(b.time))
    : [];
  const observations = events.map((e) => {
    const [Systolic, Diastolic, Pulse, SpO2] =
      e.values.Vitals.split("/").map(Number);
    return {
      time: new Date(e.time).toLocaleTimeString("en-IN"),
      Systolic,
      Diastolic,
      Pulse,
      SpO2,
    };
  });
  return (
    <>
      {observations.length > 0 && (
        <Panel>
          <h2>Recorded observations</h2>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={observations}>
              <XAxis dataKey="time" fontSize={11} />
              <YAxis />
              <Legend />
              <Tooltip />
              {["Systolic", "Diastolic", "Pulse", "SpO2"].map((k, i) => (
                <Line
                  dataKey={k}
                  key={k}
                  stroke={["#0891b2", "#0d9488", "#d97706", "#7c3aed"][i]}
                  strokeWidth={2}
                  connectNulls={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </Panel>
      )}
      {records.length > 1 && (
        <Panel>
          <h2>Related visits & records</h2>
          {records
            .filter((x) => x.id !== row.id)
            .sort((a, b) =>
              (b.history[0]?.time || "").localeCompare(
                a.history[0]?.time || "",
              ),
            )
            .map((x) => (
              <Link
                key={x.id}
                className="flex flex-wrap justify-between gap-2 border-t py-2 text-sm"
                to={"/work/" + x.module + "?record=" + x.id}
              >
                <strong>
                  {names[x.module]} · {x.id}
                </strong>
                <span>
                  {x.data.Date || ""} {x.status} ↗
                </span>
              </Link>
            ))}
        </Panel>
      )}
    </>
  );
}
export function Receipts({ s, row }) {
  const receipts = (s.receipts || []).filter((x) => x.invoice === row.id);
  if (!receipts.length) return null;
  return (
    <Panel>
      <h2>Payment receipts</h2>
      {receipts.map((x) => (
        <div key={x.id} className="filters">
          {x.id} · {x.date} · {x.method} · {money(x.amount)}
          <Button
            variant="outline"
            onClick={() => {
              const w = window.open("", "_blank");
              if (!w) return;
              const pre = w.document.createElement("pre");
              pre.textContent = [
                s.facility,
                "Payment receipt",
                x.id,
                x.date,
                "Invoice " + x.invoice,
                "Patient " + x.patient,
                x.method,
                money(x.amount),
              ].join("\n\n");
              w.document.body.appendChild(pre);
              w.document.title = x.id;
              w.print();
            }}
          >
            Print receipt
          </Button>
        </div>
      ))}
    </Panel>
  );
}
