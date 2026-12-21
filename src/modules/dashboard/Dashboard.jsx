import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Building2 } from "lucide-react";
import {
  PageHeader,
  Panel,
  Field,
  Theme,
  SearchInput,
  StatusBadge,
  EmptyState,
} from "@/components/common";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";

import { useAuth, run, store } from "@/app/store";
export function Facilities() {
  const { user, choices } = useAuth(),
    go = useNavigate(),
    [q, set] = useState("");
  const list = (user?.facilities || choices).filter((f) =>
    f.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <div className="stack">
      <h1>Select facility</h1>
      <SearchInput
        value={q}
        onChange={set}
        placeholder="Search by hospital or city"
      />
      {!list.length && <EmptyState />}
      {list.map((f) => (
        <Panel key={f}>
          <Building2 className="text-primary" />
          <h2>{f}</h2>
          <p>
            {(user?.departments || store.getState().auth.units || []).join(
              ", ",
            )}
          </p>
          <Button
            onClick={() =>
              run("selectFacility", [f], (path) => go(path, { replace: true }))
            }
          >
            Select facility
          </Button>
        </Panel>
      ))}
      <Link to={user ? "/dashboard" : "/login"} onClick={() => run("cancel")}>
        Back
      </Link>
    </div>
  );
}
export function Profile() {
  const { user: u, session } = useAuth(),
    [mobile, set] = useState(u.mobile),
    [notifications, toggle] = useState(!!u.notifications);
  return (
    <div className="stack">
      <PageHeader title={u.name} subtitle={u.email}>
        <StatusBadge>{u.status}</StatusBadge>
      </PageHeader>
      <Panel>
        <div className="grid gap-5 sm:grid-cols-2">
          {Object.entries({
            "Employee ID": u.id,
            Designation: u.designation,
            Departments: u.departments.join(", "),
            Facilities: u.facilities.join(", "),
            Roles: u.roleNames.join(", "),
            "Last login": new Date(u.last).toLocaleString(),
            "Active session": u.facility,
            Expires: new Date(
              Math.min(session.idle, session.expires),
            ).toLocaleString(),
          }).map(([k, v]) => (
            <div key={k}>
              <p>{k}</p>
              {v}
            </div>
          ))}
        </div>
        <Link to="/settings/change-password">Change password</Link>
      </Panel>
      <Panel>
        <Field
          label="Mobile number"
          value={mobile}
          onChange={(e) => set(e.target.value)}
        />
        <label className="filters">
          Notifications
          <Switch checked={notifications} onCheckedChange={toggle} />
        </label>
        <div>
          Theme <Theme />
        </div>
        <Button
          onClick={() =>
            run(
              "updateProfile",
              [{ mobile, notifications }],
              null,
              "Profile saved",
            )
          }
        >
          Save profile
        </Button>
      </Panel>
    </div>
  );
}
