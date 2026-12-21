import { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { Panel, Field, Pick } from "@/components/common";
import { Button } from "@/components/ui/button";
import { match } from "./flows";
export default function Insights({
  state,
  user,
  assistant,
  history,
  onReview,
  execute,
}) {
  const [question, ask] = useState("Show bed occupancy"),
    [metric, set] = useState(
      assistant ? "" : match(user, "A") ? "Beds" : "Invoices",
    ),
    [review, approve] = useState(false);
  const types = match(user, "A")
    ? ["Beds", "Appointments", "Laboratory"]
    : ["Invoices", "Journal"];
  const [status, filter] = useState(""),
    [name, title] = useState(""),
    [schedule, repeat] = useState("Manual"),
    [note, comment] = useState("");
  const source =
    metric === "Beds"
      ? state.beds
      : state.rows.filter(
          (r) =>
            r.module ===
            { Appointments: 4, Laboratory: 10, Invoices: 14, Journal: 16 }[
              metric
            ],
        );
  const rows = source.filter((r) => !status || r.status === status);
  const groups = [...new Set(rows.map((r) => r.ward || r.status))].map(
    (name) => ({
      name,
      count: rows.filter((r) => (r.ward || r.status) === name).length,
      ...(metric === "Beds"
        ? {
            occupied: rows.filter(
              (r) => r.ward === name && r.status === "Occupied",
            ).length,
          }
        : {}),
    }),
  );
  const occupied = rows.filter((r) => r.status === "Occupied").length;
  function change(v) {
    set(v);
    filter("");
    approve(false);
  }
  function download() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            source: metric,
            status,
            notes: note,
            facility: state.facility,
            date: state.day,
            groups,
            reviewer: user.id,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = metric + ".json";
    a.click();
    URL.revokeObjectURL(a.href);
  }
  return (
    <Panel>
      {assistant ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            change(
              /^show (bed occupancy|appointments|laboratory)$/i.test(
                question.trim(),
              )
                ? types.find((t) =>
                    question
                      .toLowerCase()
                      .includes(t.slice(0, 3).toLowerCase()),
                  )
                : "Unsupported",
            );
          }}
        >
          <Field
            label="Ask about this facility"
            value={question}
            onChange={(e) => {
              ask(e.target.value);
              change("");
            }}
          />
          <p>
            Try “Show bed occupancy”, “Show appointments” or “Show laboratory”.
            Responses use local data only.
          </p>
          <Button>Generate summary</Button>
        </form>
      ) : (
        <>
          <div className="filters">
            <Pick
              label="Report"
              options={types}
              value={metric}
              onChange={change}
            />
            <Pick
              label="All statuses"
              options={[...new Set(source.map((x) => x.status))]}
              value={status}
              onChange={(v) => {
                filter(v);
                approve(false);
              }}
            />
          </div>
          {match(user, "AF") && (
            <>
              <div className="filters">
                <Field
                  label="Report name"
                  value={name}
                  maxLength={64}
                  onChange={(e) => title(e.target.value)}
                />
                <Pick
                  options={["Manual", "Daily", "Weekly"]}
                  value={schedule}
                  onChange={repeat}
                />
                <Button
                  variant="outline"
                  disabled={!name.trim() || !metric}
                  onClick={() => {
                    if (
                      execute("Save report", { metric, status, name, schedule })
                    )
                      title("");
                  }}
                >
                  Save view
                </Button>
              </div>
              <div className="filters">
                {state.templates
                  .filter(
                    (x) => x.owner === user.id && types.includes(x.metric),
                  )
                  .map((x) => (
                    <Button
                      key={x.id}
                      variant="secondary"
                      onClick={() => {
                        change(x.metric);
                        filter(x.status);
                        repeat(x.schedule);
                        title(x.name);
                      }}
                    >
                      {x.name} · {x.schedule}
                    </Button>
                  ))}
              </div>
            </>
          )}
        </>
      )}
      {metric === "Unsupported" ? (
        <p>This question is outside the supported reports.</p>
      ) : (
        metric && (
          <>
            <h2>
              {metric} · {rows.length} records
            </h2>
            {metric === "Beds" && (
              <p>
                {occupied} occupied ·{" "}
                {rows.filter((r) => r.status === "Available").length} available
                · {((100 * occupied) / (rows.length || 1)).toFixed(1)}%
                occupancy
              </p>
            )}
            {groups.length > 0 && (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={groups}>
                  <XAxis dataKey="name" fontSize={11} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0d9488" radius={5} />
                  {metric === "Beds" && (
                    <Bar dataKey="occupied" fill="#64748b" radius={5} />
                  )}
                </BarChart>
              </ResponsiveContainer>
            )}
            <p>
              Source · {state.facility} / {metric} workspace · {state.day}
            </p>
            {review && review === state.events[0]?.time && (
              <Button variant="outline" onClick={() => window.print()}>
                Print / Save PDF
              </Button>
            )}
            <Field
              label="Review notes"
              value={note}
              onChange={(e) => {
                comment(e.target.value);
                approve(false);
              }}
            />
            {!match(user, "U") && (
              <Button
                onClick={() =>
                  review && review === state.events[0]?.time
                    ? download()
                    : approve(
                        onReview({
                          Metric: metric,
                          Question: question,
                          Scope: status || "All",
                          Notes: note.trim() || "Reviewed",
                        }),
                      )
                }
              >
                {review && review === state.events[0]?.time
                  ? "Export reviewed JSON"
                  : "Mark reviewed"}
              </Button>
            )}
          </>
        )
      )}
      {history.length > 0 && (
        <>
          <h2>Review history</h2>
          {history.slice(0, 10).map((r) => (
            <p key={r.id}>
              {r.data.Question || r.data.Metric} · {r.data.Notes} ·{" "}
              {new Date(r.history[0].time).toLocaleString("en-IN")}
            </p>
          ))}
        </>
      )}
    </Panel>
  );
}
