import { adminOnly } from "@/utils/authorization";
import { CardCollection } from "@/components/RecordCards";
import { ShieldCheck } from "lucide-react";
import { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import { useBlocker, useLocation } from "react-router-dom";
import { permissions } from "@/config/roles";
import { useAuth, run, usePermission } from "@/app/store";
import {
  PageHeader,
  Panel,
  SearchInput,
  ConfirmDialog,
  Field,
  StatusBadge,
} from "@/components/common";
import { Button } from "@/components/ui/button";
import { Checks } from "../users/Checks";
export default function Roles() {
  const roles = useSelector((s) => s.roles),
    users = useSelector((s) => s.users),
    audit = useSelector((s) => s.audit),
    { user } = useAuth();
  const edit =
    usePermission("permissions.manage") &&
    user.permissions.includes("roles.manage");
  const [draft, set] = useState(null),
    [dirty, change] = useState(false),
    [q, search] = useState(""),
    [dialog, ask] = useState("");
  const blocker = useBlocker(dirty),
    matrix = useLocation().pathname.endsWith("permissions");
  useEffect(() => {
    function warn(e) {
      e.preventDefault();
      e.returnValue = true;
    }
    if (dirty) window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function close() {
    set(null);
    change(false);
    search("");
  }
  function patch(data) {
    change(true);
    set({ ...draft, ...data });
  }
  const assigned = (r) => users.filter((u) => u.roles.includes(r.id));
  const writable = edit && draft?.custom && !user.roles.includes(draft.id);
  const groups = Object.groupBy(
    permissions.filter(
      (p) =>
        (!writable || !adminOnly(p)) &&
        p.toLowerCase().includes(q.toLowerCase()),
    ),
    (p) => p.split(".")[0],
  );
  if (!draft)
    return (
      <div className="stack">
        <PageHeader
          title={matrix ? "Permission matrix" : "Roles & permissions"}
          subtitle="Select a role to review its grants and assigned accounts."
        >
          {edit && (
            <Button
              onClick={() =>
                set({
                  custom: true,
                  name: "",
                  description: "",
                  permissions: [],
                })
              }
            >
              Create role
            </Button>
          )}
        </PageHeader>
        <Panel>
          <SearchInput value={q} onChange={search} placeholder="Search roles" />
          <CardCollection
            rows={roles.filter((r) =>
              r.name.toLowerCase().includes(q.toLowerCase()),
            )}
            render={(r) => ({
              title: r.name,
              icon: ShieldCheck,
              status: r.custom ? "Custom" : "System",
              subtitle: r.description,
              fields: [
                ["Assigned users", assigned(r).length],
                ["Permissions", r.permissions.length],
              ],
              meta: "Role details",
              onView: () => {
                set(r);
                search("");
              },
            })}
          />
        </Panel>
      </div>
    );
  return (
    <div className="stack">
      <PageHeader title={draft.name || "New role"} subtitle={draft.description}>
        <div className="filters">
          <Button
            variant="outline"
            onClick={() => (dirty ? ask("discard") : close())}
          >
            All roles
          </Button>
          {edit && draft.id && draft.id !== "AI_SERVICE" && (
            <Button
              onClick={() => {
                if (dirty) return ask("clone");
                patch({
                  id: null,
                  custom: true,
                  permissions: draft.permissions.filter((p) => !adminOnly(p)),
                  name: draft.name + " copy",
                });
              }}
            >
              Clone role
            </Button>
          )}
        </div>
      </PageHeader>
      <Panel>
        {writable ? (
          <>
            <Field
              label="Role name"
              value={draft.name}
              onChange={(e) => patch({ name: e.target.value })}
            />
            <Field
              label="Description"
              value={draft.description}
              onChange={(e) => patch({ description: e.target.value })}
            />
            <Button disabled={!dirty} onClick={() => ask("save")}>
              Save permissions
            </Button>
          </>
        ) : (
          <StatusBadge>Read only</StatusBadge>
        )}
        <p>
          Assigned users ·{" "}
          {assigned(draft)
            .map((u) => u.name)
            .join(", ") || "None"}
        </p>
        <h2>Permission matrix · {draft.permissions.length}</h2>
        <SearchInput
          value={q}
          onChange={search}
          placeholder="Search permissions"
        />
        {draft.id === "AI_SERVICE" ? (
          <p>Non-interactive · {draft.permissions.join(", ")}</p>
        ) : (
          Object.entries(groups).map(([name, list]) => (
            <fieldset
              disabled={!writable}
              className="stack border-t pt-3"
              key={name}
            >
              <div className="filters">
                <h2 className="capitalize">{name}</h2>
                {writable && (
                  <Button
                    variant="ghost"
                    onClick={() =>
                      patch({
                        permissions: [
                          ...new Set([...draft.permissions, ...list]),
                        ],
                      })
                    }
                  >
                    Select all
                  </Button>
                )}
              </div>
              <Checks
                items={list.map((id) => ({ id, name: id }))}
                values={draft.permissions}
                set={(p) => patch({ permissions: p })}
              />
            </fieldset>
          ))
        )}
      </Panel>
      <Panel>
        <h2>Audit history</h2>
        {audit
          .filter((a) => a.target === draft.id)
          .map((a) => (
            <p key={a.id}>
              {a.time} · {a.actor} · {a.action}
            </p>
          ))}
      </Panel>
      {(dialog || blocker.state === "blocked") && (
        <ConfirmDialog
          title={
            dialog === "save"
              ? "Save permission changes?"
              : "Discard unsaved changes?"
          }
          onClose={() => {
            ask("");
            blocker.reset?.();
          }}
          onConfirm={() => {
            if (dialog === "save")
              return run(
                draft.id ? "updateRole" : "createRole",
                draft.id ? [draft.id, draft] : [draft],
                close,
                "Permissions updated",
              );
            if (dialog === "clone") {
              const original = roles.find((r) => r.id === draft.id);
              return set({
                ...original,
                permissions: original.permissions.filter((p) => !adminOnly(p)),
                id: null,
                custom: true,
                name: original.name + " copy",
              });
            }
            close();
            blocker.proceed?.();
          }}
        />
      )}
    </div>
  );
}
