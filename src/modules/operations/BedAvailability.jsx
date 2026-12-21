import { useState } from "react";
import {
  BedDouble,
  BedSingle,
  Sparkles,
  Clock3,
  CircleCheck,
  ArrowUpRight,
  LogOut,
  Search,
  LayoutGrid,
} from "lucide-react";
import { ConfirmDialog, Pick } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { activeBedRecord, match } from "./flows";

const styles = {
  Available: {
    icon: CircleCheck,
    card: "border-teal-500/25 bg-teal-500/5",
    tone: "text-teal-800 bg-teal-500/10 dark:text-teal-300",
  },
  Occupied: {
    icon: BedDouble,
    card: "border-blue-500/20 bg-blue-500/5",
    tone: "text-blue-800 bg-blue-500/10 dark:text-blue-300",
  },
  Cleaning: {
    icon: Sparkles,
    card: "border-amber-500/30 bg-amber-500/5",
    tone: "text-amber-800 bg-amber-500/15 dark:text-amber-300",
  },
  Reserved: {
    icon: Clock3,
    card: "border-violet-500/25 bg-violet-500/5",
    tone: "text-violet-800 bg-violet-500/10 dark:text-violet-300",
  },
};
const neutral = {
  icon: LayoutGrid,
  card: "",
  tone: "bg-muted text-foreground",
};
export default function BedAvailability({ s, user, select, execute, clean }) {
  const [pending, ask] = useState(null);
  const [ward, setWard] = useState("");
  const [query, search] = useState("");
  const [status, filter] = useState("All beds");
  const manage = match(user, "AM");
  const wards = [...new Set(s.beds.map((b) => b.ward))];
  const statuses = [
    ...new Set([
      "All beds",
      ...Object.keys(styles),
      ...s.beds.map((b) => b.status),
    ]),
  ];
  const beds = s.beds.filter(
    (b) =>
      (!ward || b.ward === ward) &&
      [b.id, b.ward, b.room]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const visible =
    status === "All beds" ? beds : beds.filter((b) => b.status === status);
  return (
    <Card
      role="region"
      aria-label="Bed availability"
      className="min-w-0 gap-5 p-4 sm:p-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-teal-500/10 p-2.5 text-teal-700 dark:text-teal-300">
            <BedSingle size={22} />
          </span>
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              Bed availability
            </h2>
            <p aria-live="polite" className="text-xs text-muted-foreground">
              Showing {visible.length} of {s.beds.length} beds
            </p>
          </div>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <div className="relative min-w-0 grow">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9 sm:w-60"
              aria-label="Search beds"
              placeholder="Search bed or room"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </div>
          <Pick
            label="All wards"
            options={wards}
            value={ward}
            onChange={setWard}
          />
        </div>
      </header>
      <div
        className="flex flex-wrap gap-2 border-b pb-4"
        role="group"
        aria-label="Bed status"
      >
        {statuses.map((key) => {
          const { icon: Icon, tone } = styles[key] || neutral;
          const count =
            key === "All beds"
              ? beds.length
              : beds.filter((b) => b.status === key).length;
          return (
            <Button
              type="button"
              size="sm"
              key={key}
              variant={status === key ? "default" : "outline"}
              aria-pressed={status === key}
              onClick={() => filter(key)}
              className="gap-2 rounded-lg px-3 shadow-none"
            >
              <Icon />
              {key}
              <span
                className={
                  "rounded-md px-1.5 text-xs tabular-nums " +
                  (status === key ? "bg-background/15" : tone)
                }
              >
                {count}
              </span>
            </Button>
          );
        })}
      </div>
      {!visible.length && (
        <div className="py-8 text-center text-sm">
          <p>No beds match these filters.</p>
          <Button
            variant="link"
            onClick={() => {
              search("");
              setWard("");
              filter("All beds");
            }}
          >
            Clear filters
          </Button>
        </div>
      )}
      <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))]">
        {visible.map((b) => {
          const linked = activeBedRecord(s, b.id);
          const task =
            b.status === "Cleaning" &&
            s.rows.find(
              (r) =>
                r.module === 7 &&
                r.status === "Cleaning" &&
                r.data.Bed === b.id,
            );
          const { card, tone, icon: Icon } = styles[b.status] || neutral;
          return (
            <Card
              key={b.id}
              className={"min-w-0 gap-3 rounded-xl p-4 shadow-none " + card}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={"rounded-lg p-2 " + tone}>
                  <BedDouble size={18} />
                </span>
                <Badge
                  variant="secondary"
                  className={"gap-1.5 border-none px-2.5 py-1 " + tone}
                >
                  <span className="size-1.5 rounded-full bg-current" />
                  {b.status}
                </Badge>
              </div>
              <strong className="text-base font-semibold tracking-tight">
                {b.id}
              </strong>
              <p className="-mt-2 text-sm text-muted-foreground">
                {[b.ward, b.room].filter(Boolean).join(" · ")}
              </p>
              <div className="mt-auto border-t pt-3">
                {manage && b.status === "Occupied" ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full gap-2 bg-background/80 shadow-none"
                    onClick={() =>
                      linked ? select(linked.id) : ask({ bed: b.id })
                    }
                  >
                    {linked ? <ArrowUpRight /> : <LogOut />}
                    {linked ? "View admission" : "Confirm vacancy"}
                  </Button>
                ) : manage && task && !linked ? (
                  <Button
                    type="button"
                    size="sm"
                    className="w-full"
                    onClick={() => ask({ bed: b.id, task: task.id })}
                  >
                    <Sparkles />
                    Mark as clean
                  </Button>
                ) : (
                  <div className="flex min-h-8 items-center gap-2 text-xs font-medium text-muted-foreground">
                    <Icon size={15} />
                    {{
                      Available: "Ready for admission",
                      Occupied: "In use",
                      Cleaning: "Cleaning in progress",
                      Reserved: "Awaiting admission",
                    }[b.status] || b.housekeeping}
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>
      {pending && (
        <ConfirmDialog
          title={
            pending.task
              ? "Mark " + pending.bed + " as clean?"
              : "Confirm " + pending.bed + " is vacant?"
          }
          onClose={() => ask(null)}
          onConfirm={() => {
            if (pending.task) clean(pending.task);
            else execute("Confirm vacancy", { Bed: pending.bed });
            ask(null);
          }}
        >
          {pending.task
            ? "Confirm that cleaning is complete. This bed will become available for a new patient."
            : "Confirm the patient has left and discharge or transfer is complete. The bed will remain unavailable until cleaning is confirmed."}
        </ConfirmDialog>
      )}
    </Card>
  );
}
