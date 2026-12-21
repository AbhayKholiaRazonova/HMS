import { CardCollection } from "@/components/RecordCards";
import { Monitor, HistoryIcon } from "lucide-react";
import { useState } from "react";
import { useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import {
  PageHeader,
  Panel,
  SearchInput,
  Pick,
  Field,
  ConfirmDialog,
} from "@/components/common";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { run } from "@/app/store";
function AuditEventDetails({ event, onClose }) {
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogTitle>{event.action}</DialogTitle>
        <DialogDescription>{event.id}</DialogDescription>
        <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap break-all text-xs">
          {JSON.stringify(event, null, 2)}
        </pre>
      </DialogContent>
    </Dialog>
  );
}
export default function History() {
  const sessions = useSelector((s) => s.sessions),
    events = useSelector((s) => s.audit),
    users = useSelector((s) => s.users);
  const [detail, set] = useState(null),
    [filters, update] = useState({}),
    [q, search] = useState("");
  if (useLocation().pathname.endsWith("sessions"))
    return (
      <div className="stack">
        <PageHeader
          title="Session management"
          subtitle="Synthetic sessions on this browser"
        />
        <Panel>
          <CardCollection
            rows={sessions}
            render={(s) => ({
              title: users.find((u) => u.id === s.uid)?.name || s.uid,
              icon: Monitor,
              subtitle: s.facility,
              meta: s.uid,
              fields: [
                ["Started", new Date(s.started).toLocaleString()],
                [
                  "Expires",
                  new Date(Math.min(s.idle, s.expires)).toLocaleString(),
                ],
              ],
              action: (
                <Button size="sm" variant="outline" onClick={() => set(s)}>
                  Revoke
                </Button>
              ),
            })}
          />
        </Panel>
        {detail && (
          <ConfirmDialog
            title="Revoke session?"
            onClose={() => set(null)}
            onConfirm={() =>
              run("revokeSession", [detail.id], null, "Session revoked")
            }
          />
        )}
      </div>
    );
  const rows = events.filter(
    (a) =>
      JSON.stringify(a).toLowerCase().includes(q.toLowerCase()) &&
      Object.entries(filters).every(
        ([k, v]) =>
          !v ||
          (k === "From"
            ? a.time.slice(0, 10) >= v
            : k === "Until"
              ? a.time.slice(0, 10) <= v
              : a[k] === v),
      ),
  );
  return (
    <div className="stack">
      <PageHeader
        title="Access audit"
        subtitle="Editable browser data · unsuitable for compliance evidence"
      />
      <Panel>
        <div className="filters">
          <SearchInput value={q} onChange={search} />
          {["actor", "action", "outcome"].map((k) => (
            <Pick
              key={k}
              label={"Any " + k}
              options={[...new Set(events.map((a) => a[k]))]}
              value={filters[k]}
              onChange={(v) => update({ ...filters, [k]: v })}
            />
          ))}
        </div>
        <div className="filters">
          {["From", "Until"].map((k) => (
            <Field
              key={k}
              label={k + " (UTC)"}
              type="date"
              onChange={(e) => update({ ...filters, [k]: e.target.value })}
            />
          ))}
        </div>
        <CardCollection
          rows={rows}
          render={(a) => ({
            title: a.action,
            subtitle: a.actor,
            status: a.outcome,
            icon: HistoryIcon,
            fields: [
              ["Resource", a.resource],
              ["Target", a.target],
            ],
            meta: new Date(a.time).toLocaleString(),
            onView: () => set(a),
          })}
        />
      </Panel>
      {detail && <AuditEventDetails event={detail} onClose={() => set(null)} />}
    </div>
  );
}
