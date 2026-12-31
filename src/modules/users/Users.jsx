import { defaults, grants, cashier } from "../billing/access";
import seed from "@/mocks/dashboardSeed.js";
import { readState } from "../operations/service";
import { CardCollection } from "@/components/RecordCards";
import { useState } from "react";
import { useSelector } from "react-redux";
import {
  useNavigate,
  useParams,
  useLocation,
  Link,
  Navigate,
} from "react-router-dom";
import { useAuth, run, usePermission } from "@/app/store";
import {
  PageHeader,
  Panel,
  Field,
  Pick,
  SearchInput,
  ConfirmDialog,
  PermissionGate,
  StatusBadge,
} from "@/components/common";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { facilities, departments, statuses } from "@/mocks/data";
import { resolve } from "@/utils/authorization";
import { Checks } from "./Checks";
const base = "/administration/users";
export default function Users() {
  const { id } = useParams(),
    users = useSelector((s) => s.users),
    roles = useSelector((s) => s.roles).filter((r) => r.id !== "AI_SERVICE"),
    audit = useSelector((s) => s.audit);
  const { user } = useAuth(),
    { pathname } = useLocation(),
    go = useNavigate(),
    canEdit = usePermission("users.update");
  const params = new URLSearchParams(useLocation().search);
  const preset = params.get("role");
  const providers = readState(seed, user.facility).settings.providers.filter(
    (p) => p.facility === user.facility,
  );
  const profile = providers.find((p) => p.id === params.get("provider"));
  const doctor = preset === "DOCTOR" ? profile : null;
  const patient = preset === "PATIENT" ? params.get("patient") : null;
  const initial = roles.find(
    (r) => r.id === preset && ["PATIENT", "DOCTOR", "DOCTOR_PA"].includes(r.id),
  );
  const old = users.find((x) => x.id === id),
    [form, set] = useState(
      () =>
        old || {
          name: doctor?.name || "",
          email: doctor?.email || "",
          provider: profile?.id || "",
          designation: doctor?.specialization || initial?.name || "",
          linkedPatient: patient,
          mobile: doctor?.mobile || "",
          roles: initial ? [initial.id] : [],
          departments:
            initial?.id === "PATIENT"
              ? ["Family Medicine"]
              : profile
                ? [profile.department]
                : [],
          facilities: user.facility ? [user.facility] : [],
          mfa: false,
          status: "Active",
        },
    );
  const [confirm, ask] = useState(null),
    [q, search] = useState(""),
    [filters, filter] = useState({});
  const groups = {
    roles,
    departments: departments.map((id) => ({ id, name: id })),
    facilities: facilities.map((id) => ({ id, name: id })),
  };
  const update = (k, v) => set({ ...form, [k]: v });
  const modal = confirm && (
    <ConfirmDialog
      title={confirm.title}
      onClose={() => ask(null)}
      onConfirm={confirm.action}
    >
      {confirm.description ||
        "Changes may end active sessions. Only use synthetic information."}
    </ConfirmDialog>
  );
  if (id && !old) return <Navigate to="/404" />;
  if (pathname === base) {
    const rows = users.filter(
      (u) =>
        [u.name, u.email, u.id]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()) &&
        Object.entries(filters).every(
          ([k, v]) =>
            !v ||
            (k === "roles" ? resolve(u, roles).roleNames : u[k]).includes(v),
        ),
    );
    return (
      <div className="stack">
        <PageHeader
          title="User management"
          subtitle={users.length + " hospital and portal accounts"}
        >
          <PermissionGate permission="users.create">
            <Button asChild>
              <Link to={base + "/new"}>Create user</Link>
            </Button>
          </PermissionGate>
        </PageHeader>
        <Panel>
          <div className="filters">
            <SearchInput
              value={q}
              onChange={search}
              placeholder="Name, email or ID"
            />
            {Object.entries({
              roles: roles.map((r) => r.name),
              departments,
              facilities,
              status: statuses,
            }).map(([k, options]) => (
              <Pick
                key={k}
                label={"All " + k}
                options={options}
                value={filters[k]}
                onChange={(v) => filter({ ...filters, [k]: v })}
              />
            ))}
          </div>
          <CardCollection
            rows={rows}
            render={(u) => ({
              title: u.name,
              person: u.name,
              status: u.status,
              subtitle: u.email,
              meta: u.id,
              to: base + "/" + u.id,
              fields: [
                ["Department", u.departments.join(", ")],
                [
                  "Last login",
                  u.last ? new Date(u.last).toLocaleDateString() : "Never",
                ],
                ["Roles", resolve(u, roles).roleNames.join(", ")],
              ],
            })}
          />
        </Panel>
      </div>
    );
  }
  if (pathname.endsWith("/edit") || !id) {
    if (id === user.id) return <Navigate to="/403" />;
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          ask({
            title: "Save account changes?",
            description:
              form.name +
              " will have these roles: " +
              roles
                .filter((r) => form.roles.includes(r.id))
                .map((r) => r.name)
                .join(", ") +
              ". " +
              (id
                ? "Existing sessions will end."
                : "Use synthetic information only."),
            action: () =>
              run(
                id ? "updateUser" : "createUser",
                id ? [id, form] : [form],
                (savedId) => go(base + "/" + savedId),
                "Account saved",
              ),
          });
        }}
      >
        <PageHeader
          title={
            id
              ? "Edit account & assign roles"
              : initial
                ? "Add " + preset.toLowerCase()
                : "Create account"
          }
          subtitle={id ? old.email : "Initial demo password · Demo@123"}
        />
        <Panel>
          <h2>Account details</h2>
          {doctor && (
            <p>
              {doctor.name} · {doctor.department} · {doctor.specialization} ·
              Doctor / Clinician
            </p>
          )}
          {!doctor &&
            (form.roles.includes("DOCTOR_PA") ||
              form.roles.includes("DOCTOR")) && (
              <div className="filters">
                <span>Linked doctor</span>
                <Pick
                  label="Choose doctor"
                  options={providers.map((x) => x.name)}
                  value={
                    providers.find(
                      (x) => x.id === (form.provider || form.doctorId),
                    )?.name
                  }
                  onChange={(v) => {
                    const p = providers.find((x) => x.name === v);
                    set({
                      ...form,
                      provider: p?.id,
                      departments: p ? [p.department] : [],
                      facilities: [user.facility],
                      name:
                        form.roles.includes("DOCTOR") && p ? p.name : form.name,
                    });
                  }}
                />
              </div>
            )}
          {form.roles.includes("DOCTOR_PA") && (
            <div className="filters">
              <Field
                label="Assignment start"
                required
                type="date"
                value={form.assignmentStart ?? seed.metadata.referenceDate}
                onChange={(e) =>
                  set({ ...form, assignmentStart: e.target.value })
                }
              />
              <Field
                label="Assignment end"
                type="date"
                value={form.assignmentEnd || ""}
                onChange={(e) =>
                  set({ ...form, assignmentEnd: e.target.value })
                }
              />
              <Pick
                value={form.assignmentStatus || "Active"}
                options={["Active", "Paused"]}
                onChange={(assignmentStatus) =>
                  set({ ...form, assignmentStatus })
                }
              />
              {form.assignmentHistory?.map((a, i) => (
                <small key={i}>
                  {providers.find((x) => x.id === a.provider)?.name ||
                    a.provider}{" "}
                  · {a.assignmentStart || a.time.slice(0, 10)} –{" "}
                  {a.assignmentEnd || "Open"} · {a.assignmentStatus || "Active"}
                </small>
              ))}
            </div>
          )}
          {patient && (
            <p>
              Link this login to patient {patient}. Confirm identity before
              granting access.
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {["name", "email", "mobile", "designation"]
              .filter((k) => !doctor || k !== "designation")
              .map((k) => (
                <Field
                  key={k}
                  required
                  label={
                    {
                      name: "Full name",
                      email: "Email",
                      mobile: "Mobile",
                      designation: "Designation",
                    }[k]
                  }
                  type={k === "email" ? "email" : "text"}
                  value={form[k]}
                  onChange={(e) => update(k, e.target.value)}
                />
              ))}
          </div>
        </Panel>
        <Panel>
          {Object.entries(groups)
            .filter(([k]) => !doctor || k === "facilities")
            .map(([k, items]) => (
              <div className="stack" key={k}>
                <h2 className="capitalize">
                  {k === "roles" ? "Assign roles" : k}
                </h2>
                {k === "roles" && (
                  <p className="text-sm text-muted-foreground">
                    Choose one or more staff roles. Patient and caregiver
                    accounts each require a separate login.
                  </p>
                )}
                <Checks
                  items={items}
                  values={form[k]}
                  set={(v) => {
                    const portal = (x) => ["PATIENT", "CAREGIVER"].includes(x);
                    update(
                      k,
                      k !== "roles"
                        ? v
                        : portal(v.at(-1))
                          ? [v.at(-1)]
                          : v.filter((x) => !portal(x)),
                    );
                  }}
                />
              </div>
            ))}
          {!form.roles.some((x) =>
            ["PATIENT", "CAREGIVER", "AI_SERVICE"].includes(x),
          ) && (
            <details className="rounded-xl border p-4">
              <summary className="font-semibold cursor-pointer">
                Accounts &amp; Billing ·{" "}
                {form.accounts ? "Custom access" : "Role defaults"}
              </summary>
              <p className="my-2 text-sm">
                Choose individual permissions. View billing accounts is required
                for all billing actions.
              </p>
              <div className="filters">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    update("accounts", [
                      ...new Set([...defaults(form.roles), ...cashier]),
                    ])
                  }
                >
                  Enable cashier access
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => update("accounts", undefined)}
                >
                  Role defaults
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => update("accounts", [])}
                >
                  Disable billing
                </Button>
              </div>
              <div className="grid gap-3 mt-4 sm:grid-cols-2">
                {Object.entries(grants).map(([key, name]) => {
                  const list = form.accounts ?? defaults(form.roles);
                  return (
                    <label className="flex gap-2 items-center" key={key}>
                      <Checkbox
                        checked={list.includes(key)}
                        onCheckedChange={(v) =>
                          update(
                            "accounts",
                            v
                              ? [...new Set([...list, "view", key])]
                              : key === "view"
                                ? []
                                : list.filter((x) => x !== key),
                          )
                        }
                      />
                      {name}
                    </label>
                  );
                })}
              </div>
            </details>
          )}
          <label className="filters">
            <Checkbox
              checked={form.mfa}
              onCheckedChange={(v) => update("mfa", v)}
            />
            Require MFA · always enforced for privileged roles
          </label>
          {Object.keys(groups).some((k) => !form[k].length) && (
            <p className="text-sm text-muted-foreground">
              Select at least one role, department and facility to save.
            </p>
          )}
          <div className="filters">
            <Button disabled={Object.keys(groups).some((k) => !form[k].length)}>
              Save account
            </Button>
            <Link to={id ? base + "/" + id : base}>Cancel</Link>
          </div>
        </Panel>
        {modal}
      </form>
    );
  }
  return (
    <div className="stack">
      <Link className="text-sm text-primary" to={base}>
        ← All users
      </Link>
      <PageHeader title={old.name} subtitle={old.email + " · " + id}>
        <StatusBadge>{old.status}</StatusBadge>
      </PageHeader>
      <Panel>
        <h2>{old.designation}</h2>
        <p>
          {old.mobile} · {old.departments.join(", ")}
        </p>
        <p>
          {resolve(old, roles).roleNames.join(", ")} · MFA{" "}
          {resolve(old, roles).mfa ? "required" : "optional"}
        </p>
        <p>{old.facilities.join(", ")}</p>
        <p>Last login · {old.last || "Never"}</p>
        {id !== user.id && canEdit && (
          <div className="filters">
            <Button asChild>
              <Link to={pathname + "/edit"}>Edit & assign roles</Link>
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                ask({
                  title: "Reset to Demo@123?",
                  action: () => run("resetUser", [id], null, "Password reset"),
                })
              }
            >
              Reset password
            </Button>
            <PermissionGate permission="users.deactivate">
              {statuses
                .filter(
                  (s) =>
                    s !== old.status &&
                    (old.status !== "Deactivated" || s === "Active"),
                )
                .map((s) => (
                  <Button
                    variant={s === "Deactivated" ? "destructive" : "outline"}
                    key={s}
                    onClick={() =>
                      ask({
                        title:
                          s === "Deactivated"
                            ? "Remove " + old.name + "?"
                            : "Set account to " + s + "?",
                        description:
                          s === "Deactivated"
                            ? "Sign-in will be blocked and active sessions will end. The deactivated account and its audit history will remain available."
                            : undefined,
                        action: () =>
                          run(
                            "updateUserStatus",
                            [id, s],
                            null,
                            "Status saved",
                          ),
                      })
                    }
                  >
                    {
                      {
                        Deactivated: "Remove user",
                        Active: "Reactivate",
                        Suspended: "Suspend",
                      }[s]
                    }
                  </Button>
                ))}
            </PermissionGate>
          </div>
        )}
      </Panel>
      <PermissionGate permission="sessions.manage">
        <Link to="/administration/sessions">Manage sessions</Link>
      </PermissionGate>
      <PermissionGate permission="audit.read">
        <Panel>
          <h2>Account activity</h2>
          {audit
            .filter((a) => a.actorId === id || a.target === id)
            .map((a) => (
              <p key={a.id}>
                {a.time} · {a.action}
              </p>
            ))}
        </Panel>
      </PermissionGate>
      {modal}
    </div>
  );
}
