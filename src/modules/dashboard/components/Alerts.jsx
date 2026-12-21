import { useState } from "react";
import dayjs from "dayjs";
import {
  OctagonAlert,
  TriangleAlert,
  CircleAlert,
  Info,
  Bell,
  Clock3,
  ChevronRight,
  ChevronLeft,
  CheckCheck,
  ArrowUpRight,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogHeader,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Pick, SearchInput, EmptyState } from "@/components/common";
import { definitions } from "@/config/roles";
import "./alerts.css";

const levels = {
  Critical: OctagonAlert,
  High: TriangleAlert,
  Medium: CircleAlert,
  Informational: Info,
};
const severity = Object.keys(levels);
const states = ["Unread", "Read", "Acknowledged"];
const stamp = (r) => dayjs(r.date + "T" + r.time).format("D MMM YYYY · h:mm A");
const roleName = (id) => definitions.find((r) => r.id === id)?.name || id;
function Severity({ level }) {
  const Icon = levels[level] || Info;
  return (
    <Badge variant="outline" className="alert-level">
      <Icon />
      {level}
    </Badge>
  );
}
function AlertAction({ row, update }) {
  if (!update || row.status === "Acknowledged") return null;
  return (
    <Button size="sm" variant="outline" onClick={() => update(row)}>
      {row.status === "Unread" ? "Mark read" : "Acknowledge"}
    </Button>
  );
}
function AlertCard({ row, view, update }) {
  return (
    <Card className="alert-tile" data-severity={row.severity}>
      <div className="flex items-center justify-between gap-2">
        <Severity level={row.severity} />
        <span className="alert-state">
          {row.status === "Acknowledged" && <CheckCheck size={14} />}
          {row.status === "Unread" && <i />}
          {row.status}
        </span>
      </div>
      <h3>
        <button className="alert-link" onClick={() => view(row.id)}>
          {row.title}
          <ChevronRight size={16} />
        </button>
      </h3>
      <p className="alert-meta">
        {row.department} · {row.speciality}
      </p>
      <div className="alert-bottom">
        <span>
          <Clock3 size={13} />
          {stamp(row)}
        </span>
        <AlertAction row={row} update={update} />
      </div>
    </Card>
  );
}
function AlertDetails({ row, close, update }) {
  const fields = {
    "Alert ID": row.id,
    Status: row.status,
    Facility: row.facility,
    Department: row.department,
    Speciality: row.speciality,
    "Assigned to": roleName(row.assignedRole),
    "Reported at": stamp(row),
    Category: row.category !== row.title ? row.category : null,
    "Patient ID": row.patient,
  };
  return (
    <Dialog open onOpenChange={(v) => !v && close()}>
      <DialogContent
        data-severity={row.severity}
        className="alert-detail p-0 gap-0 overflow-hidden"
      >
        <div className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader className="alert-summary text-left">
            <Severity level={row.severity} />
            <DialogTitle className="text-xl tracking-tight">
              {row.title}
            </DialogTitle>
            <DialogDescription>{row.description}</DialogDescription>
          </DialogHeader>
          <dl className="px-6 py-3 divide-y">
            {Object.entries(fields)
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div
                  className="flex justify-between gap-4 py-2.5 text-sm"
                  key={k}
                >
                  <dt className="shrink-0 text-muted-foreground">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
          </dl>
          <p className="text-xs px-6 pb-4">
            Acknowledging confirms receipt. It does not resolve the alert.
          </p>
          <DialogFooter className="border-t px-6 py-4">
            <DialogClose asChild>
              <Button variant="ghost">Close</Button>
            </DialogClose>
            <AlertAction row={row} update={update} />
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
export default function Alerts({ model, source, owner }) {
  const rows = model.rows[source],
    title = source === "notifications" ? "Notifications" : "Critical Alerts";
  const [filters, setFilters] = useState({}),
    [q, search] = useState(""),
    [sort, order] = useState("Newest first"),
    [page, go] = useState(0),
    [expanded, expand] = useState(false),
    [id, view] = useState(null);
  const storage = "hms.alerts." + owner + source;
  const [marks, mark] = useState(() =>
    JSON.parse(localStorage.getItem(storage) || "{}"),
  );
  const records = rows.map((r) => ({ ...r, status: marks[r.id] || r.status }));
  const current = records.find((r) => r.id === id);
  const matches = records
    .filter(
      (r) =>
        Object.entries(filters).every(([k, v]) => !v || r[k] === v) &&
        [
          r.title,
          r.category,
          r.id,
          r.department,
          r.facility,
          r.speciality,
          roleName(r.assignedRole),
          r.description,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase().trim()),
    )
    .sort((a, b) => {
      const priority =
        severity.indexOf(a.severity) - severity.indexOf(b.severity);
      const latest = (b.date + b.time).localeCompare(a.date + a.time);
      return sort === "Priority first"
        ? priority || latest
        : sort === "Newest first"
          ? latest
          : -latest;
    });
  const limit = expanded ? 9 : 6,
    last = Math.max(0, Math.ceil(matches.length / limit) - 1),
    index = Math.min(page, last);
  function update(row) {
    const next = {
      ...marks,
      [row.id]: row.status === "Unread" ? "Read" : "Acknowledged",
    };
    localStorage.setItem(storage, JSON.stringify(next));
    mark(next);
  }
  const action = model.preview || model.role === "AUDITOR" ? null : update;
  function reset() {
    search("");
    setFilters({});
    go(0);
  }
  const details = current && (
    <AlertDetails row={current} update={action} close={() => view(null)} />
  );
  function grid() {
    return (
      <div className="alert-board">
        <div className="alert-tools">
          {expanded && (
            <SearchInput
              value={q}
              onChange={(v) => {
                search(v);
                go(0);
              }}
              placeholder="Search alerts"
            />
          )}
          {[
            "severity",
            "category",
            "status",
            ...(expanded ? ["department", "date"] : []),
          ].map((k) => (
            <Pick
              key={k}
              label={
                {
                  severity: "All severities",
                  category: "All categories",
                  status: "All statuses",
                  department: "All departments",
                  date: "All dates",
                }[k]
              }
              value={filters[k]}
              options={
                k === "severity"
                  ? severity
                  : k === "status"
                    ? states
                    : [...new Set(rows.map((r) => r[k]))].sort()
              }
              onChange={(v) => {
                go(0);
                setFilters({ ...filters, [k]: v });
              }}
            />
          ))}
          <Pick
            value={sort}
            onChange={(v) => {
              go(0);
              order(v);
            }}
            options={["Priority first", "Newest first", "Oldest first"]}
          />
          {(q || Object.values(filters).some(Boolean)) && (
            <Button variant="ghost" size="sm" onClick={reset}>
              Clear filters
            </Button>
          )}
        </div>
        {!matches.length ? (
          <EmptyState />
        ) : (
          <div className="alert-grid">
            {matches.slice(index * limit, (index + 1) * limit).map((row) => (
              <AlertCard key={row.id} row={row} view={view} update={action} />
            ))}
          </div>
        )}
        {last > 0 && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="mr-auto">
              {index * limit + 1}–
              {Math.min(matches.length, (index + 1) * limit)} of{" "}
              {matches.length} alerts
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Previous alerts"
              disabled={!index}
              onClick={() => go(index - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Next alerts"
              disabled={index === last}
              onClick={() => go(index + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        )}
      </div>
    );
  }
  return (
    <Card className="alert-panel">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-2 items-center">
          <Bell size={17} />
          <h2>{title}</h2>
          <Badge variant="secondary">
            {records.filter((r) => r.status === "Unread").length} unread
          </Badge>
        </div>
        <Button
          variant="ghost"
          onClick={() => {
            go(0);
            expand(true);
          }}
        >
          View all
          <ArrowUpRight />
        </Button>
      </div>
      {!expanded && grid()}
      <Sheet
        open={expanded}
        onOpenChange={(v) => {
          expand(v);
          go(0);
          if (!v) view(null);
        }}
      >
        <SheetContent className="w-full sm:max-w-[min(96vw,1120px)] gap-0">
          <SheetHeader className="border-b p-5">
            <SheetTitle>{title}</SheetTitle>
            <SheetDescription>
              {matches.length} matching alerts · Select a card for details
            </SheetDescription>
          </SheetHeader>
          <div className="p-4 sm:p-6 overflow-y-auto">{expanded && grid()}</div>
          {expanded && details}
        </SheetContent>
      </Sheet>
      {!expanded && details}
    </Card>
  );
}
