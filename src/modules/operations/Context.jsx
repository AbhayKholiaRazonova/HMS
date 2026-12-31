import { can, pharmacy } from "../billing/access";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CommandItem } from "@/components/ui/command";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Card } from "@/components/ui/card";
import { dataset } from "../dashboard/services/dashboardService";
import { readState, inbox } from "./service";
import { allowed, match } from "./flows";
import { visible } from "./engine";
export function WorkspaceEntries({ user, close, alerts = false }) {
  const [s, set] = useState(null);
  const go = useNavigate();
  useEffect(() => {
    let on = true;
    dataset()
      .then((db) => {
        if (on) set(readState(db, user.facility));
      })
      .catch(() => set(null));
    return () => {
      on = false;
    };
  }, [user.facility]);
  if (!s || s.facility !== user.facility || allowed(user, 18)) return null;
  if (alerts) {
    const seenKey = "hms.seen." + s.facility + "." + user.id;
    const seen = new Set(JSON.parse(localStorage.getItem(seenKey) || "[]"));
    const permitted = new Set(inbox(s, user).map((e) => e.eventId));
    return s.events
      .flatMap((e) => {
        const record = s.rows.find((x) => x.id === e.id);
        if (!record) return [];
        const person = s.rows.find((x) => x.id === record.patient)?.data[
          "Full name"
        ];
        const appt = s.rows.find((x) => x.id === record.visit);
        const clinical =
          e.module === 14 &&
          e.label === "Payment received" &&
          appt &&
          ((match(user, "D") && appt.data.Provider === user.name) ||
            (appt.module === 7 && match(user, "MN")));
        const target =
          e.module === 14
            ? can(user, "view")
              ? "/accounts?id=" + e.id
              : clinical
                ? "/work/" + appt.module + "?record=" + appt.id
                : null
            : e.module === 12 && pharmacy(user)
              ? "/dispensary?id=" + e.id
              : permitted.has(e.eventId)
                ? "/work/" + e.module + "?record=" + e.id
                : null;
        if (!target) return [];
        const key = e.eventId || e.id + e.time;
        return [
          <DropdownMenuItem
            key={key}
            onSelect={() => {
              seen.add(key);
              localStorage.setItem(
                seenKey,
                JSON.stringify([...seen].slice(-250)),
              );
              go(target);
            }}
          >
            <div>
              {!seen.has(key) && "● "}
              {person} · {e.label}
              <br />
              <small>
                {record.department || record.data.Department || e.name} →{" "}
                {clinical
                  ? "Care team"
                  : e.module === 14
                    ? "Billing"
                    : e.module === 12
                      ? "Pharmacy"
                      : "Workspace"}{" "}
                · {e.id} · {new Date(e.time).toLocaleString()}
              </small>
            </div>
          </DropdownMenuItem>,
        ];
      })
      .slice(0, 6);
  }
  if (!allowed(user, 3)) return null;
  const references = new Map();
  for (const m of [4, 7])
    if (allowed(user, m))
      for (const r of visible(s, user, m))
        references.set(r.patient, [...(references.get(r.patient) || []), r.id]);
  return visible(s, user, 3).map((p) => (
    <CommandItem
      key={p.id}
      value={
        p.id +
        " " +
        p.data["Full name"] +
        " " +
        (references.get(p.id) || []).join(" ")
      }
      keywords={p.data.Mobile ? [p.data.Mobile] : []}
      onSelect={() => {
        close();
        go("/work/3?record=" + p.id);
      }}
    >
      {p.data["Full name"]} · {p.id}{" "}
      {p.data.Mobile && " · ••••" + p.data.Mobile.slice(-4)}
    </CommandItem>
  ));
}
export function PatientContextHeader({ s, row, user }) {
  const p = s.rows.find((x) => x.id === row.patient);
  if (!p) return null;
  const clinical = match(user, "DNGHO");
  const related = clinical
    ? s.rows.filter(
        (x) =>
          x.patient === row.patient &&
          allowed(user, x.module) &&
          visible(s, user, x.module).some((v) => v.id === x.id),
      )
    : [];
  const admission = related.find(
    (x) => x.module === 7 && ["Admitted", "Cleared"].includes(x.status),
  );
  const allergies = related.find((x) => x.data.Allergies)?.data.Allergies;
  return (
    <Card className="p-4 gap-2 bg-accent/40">
      <div className="filters">
        <strong>{p.data["Full name"]}</strong>
        <span>{p.id}</span>
        {p.data.Age && (
          <span>
            Age {p.data.Age} · {p.data.Gender}
          </span>
        )}
        {admission && (
          <span>
            {admission.id} · {admission.data.Ward} · {admission.data.Bed}
          </span>
        )}
      </div>
      {clinical && (
        <p className="text-sm">Allergies · {allergies || "Not recorded"}</p>
      )}
      {related.some(
        (x) => x.data.Flag === "Critical" && x.status === "Released",
      ) && (
        <strong className="text-red-600">
          Critical report awaiting acknowledgement
        </strong>
      )}
    </Card>
  );
}
