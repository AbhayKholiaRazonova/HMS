import { useEffect, useState } from "react";
import { ArrowUpRight, FlaskConical } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { eligible } from "./access";
import { canRead, active } from "./model";
import { read } from "./store";

export default function Shortcut({ user, patient, card }) {
  const [count, set] = useState(null);
  useEffect(() => {
    const sync = () => {
      try {
        const rows = read(user.facility).requests.filter(
          (r) => canRead(r, user) && (!patient || r.patient.id === patient),
        );
        set(
          patient || eligible(user, "Patient")
            ? rows.flatMap((r) => r.tests).filter((x) => x.report).length
            : eligible(user, "Admin")
              ? rows.length
              : rows
                  .flatMap(active)
                  .filter(
                    (t) =>
                      eligible(user, t.team) &&
                      (!t.assigned || t.assigned === user.id) &&
                      !t.accepted,
                  ).length,
        );
      } catch {
        set(null);
      }
    };
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [user, patient]);
  if (card && eligible(user, "Admin"))
    return (
      <Link
        to="/laboratory"
        className="group flex items-center gap-3 rounded-2xl border border-teal-600/20 bg-linear-to-r from-teal-500/10 to-card px-4 py-3 shadow-sm transition hover:border-teal-500/60 hover:shadow-md focus-visible:ring-2 focus-visible:ring-teal-500"
      >
        <span className="rounded-xl bg-teal-600/10 p-2.5 text-teal-700 dark:text-teal-300">
          <FlaskConical size={21} />
        </span>
        <span className="flex flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <span className="font-semibold">Laboratory tracking</span>
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <strong className="text-xl tabular-nums text-teal-800 dark:text-teal-200">
              {count ?? "—"}
            </strong>
            {count === 1 ? "request" : "requests"}
          </span>
        </span>
        <ArrowUpRight className="size-5 shrink-0 text-teal-600 transition-transform group-hover:translate-x-0.5 dark:text-teal-300" />
      </Link>
    );
  return (
    <Button variant="outline" asChild>
      <Link
        to={
          patient
            ? "/laboratory?patient=" + encodeURIComponent(patient)
            : "/laboratory"
        }
      >
        {patient || eligible(user, "Patient")
          ? "Released reports"
          : eligible(user, "Admin")
            ? "Laboratory tracking"
            : "Lab inbox"}
        {count !== null ? " · " + count : ""}
      </Link>
    </Button>
  );
}
