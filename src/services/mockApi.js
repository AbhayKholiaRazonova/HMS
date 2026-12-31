import seed from "../mocks/startup.js";
import { authorizedReturn } from "../config/navigation.js";
import { definitions, permissions } from "../config/roles.js";
import {
  users,
  facilities,
  departments,
  statuses,
  password,
  otp,
} from "../mocks/data.js";
import {
  resolve,
  hasPermission,
  adminOnly,
  canAccessFacility,
  safePath,
} from "../utils/authorization.js";
import { z } from "zod";
const key = "hms.demo",
  sid = "hms.session",
  tab = sessionStorage,
  disk = localStorage;
// Keep existing demo accounts and custom roles when built-in grants change.
function read() {
  const saved = JSON.parse(disk.getItem(key) || "null");
  if (!saved)
    return { users, roles: definitions, sessions: [], audit: [], hashes: {} };
  for (const pa of users.filter(
    (u) => u.provider || u.roles.includes("LAB_ASSISTANT"),
  ))
    if (!saved.users.some((x) => x.id === pa.id || x.email === pa.email))
      saved.users.push(pa);
  const admin = saved.users.find((u) => u.id === "HM1201");
  if (admin?.name === "Aditi Rao") admin.name = "Abhay Kholia";
  for (const account of saved.users) {
    const seed = users.find((u) => u.id === account.id);
    if (
      seed &&
      account.email === seed.email.replace("@hms.demo", "@hms.example") &&
      !saved.users.some((u) => u.email === seed.email)
    )
      account.email = seed.email;
  }
  const custom = saved.roles
    .filter((r) => r.custom && !definitions.some((d) => d.id === r.id))
    .map((r) => ({
      ...r,
      permissions: r.permissions.filter((p) => !adminOnly(p)),
    }));
  return { ...saved, roles: [...definitions, ...custom] };
}
let db = read(),
  pending = null;
const id = () => crypto.randomUUID(),
  now = () => Date.now(),
  wait = () => new Promise((r) => setTimeout(r, 260));
const hash = async (value) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    ),
  ).join("-");
const find = (uid) => db.users.find((u) => u.id === uid);
const current = () => db.sessions.find((s) => s.id === (tab[sid] || disk[sid]));
const identity = () => {
  const s = current();
  return s && resolve(find(s.uid), db.roles);
};
const save = () => {
  disk.setItem(key, JSON.stringify(db));
};
const clear = () => {
  if (tab[sid]) tab.removeItem(sid);
  else disk.removeItem(sid);
};
function audit(action, target, actor = identity(), reason = "", before, after) {
  db.audit.unshift({
    id: id(),
    actor: actor?.name || "Visitor",
    actorId: actor?.id || "-",
    action,
    resource: action.split(" ")[0],
    target: target || "-",
    time: new Date().toISOString(),
    facility: current()?.facility || "-",
    outcome: reason ? "Denied" : "Success",
    reason,
    before,
    after,
  });
  save();
}
function check(ok, message) {
  if (!ok) throw Error(message);
}
function expire(s, action = "Session expired") {
  audit(action, s.id, resolve(find(s.uid), db.roles));
  db.sessions = db.sessions.filter((x) => x.id !== s.id);
  clear();
  save();
}
export function snapshot() {
  db = read();
  const s = current(),
    u = identity();
  if (
    (tab[sid] || disk[sid]) &&
    (!s ||
      s.expires <= now() ||
      s.idle <= now() ||
      !canAccessFacility(u, s.facility))
  ) {
    if (s) expire(s);
    else clear();
    tab.expired = "yes";
    return snapshot();
  }
  const user = u ? { ...u, facility: s.facility } : null;
  const allowed = (p) => hasPermission(user, p);
  return {
    auth: {
      user,
      session: s || null,
      pending: pending?.stage,
      units: pending ? find(pending.uid)?.departments : [],
      choices:
        pending?.stage === "facility" ? find(pending.uid)?.facilities : [],
      until: pending?.until,
      resend: pending?.resend,
      expired: !!tab.expired,
    },
    users: allowed("users.read") || allowed("roles.manage") ? db.users : [],
    roles: u ? db.roles : [],
    facilities,
    sessions: allowed("sessions.manage") ? db.sessions : [],
    audit: allowed("audit.read") ? db.audit : [],
  };
}
function requireAccess(p) {
  const {
    auth: { user },
  } = snapshot();
  if (!user || (p && !hasPermission(user, p))) {
    audit("Unauthorized access", p, user, "Permission required");
    throw Error("Access denied");
  }
  return user;
}
function invalidate(uid) {
  db.sessions = db.sessions.filter((s) => s.uid !== uid);
  save();
}
function establish(facility) {
  const u = resolve(find(pending.uid), db.roles);
  check(
    canAccessFacility(u, facility) && (!u.mfa || pending.verified),
    "Sign in again to continue",
  );
  const session = {
    landing: authorizedReturn(u, safePath(tab.returnTo)),
    id: id(),
    uid: u.id,
    facility,
    started: now(),
    expires: now() + (pending.remember ? 604800000 : 28800000),
    idle: now() + 900000,
  };
  db.sessions.push(session);
  tab.removeItem(sid);
  disk.removeItem(sid);
  (pending.remember ? disk : tab)[sid] = session.id;
  find(u.id).last = new Date().toISOString();
  pending = null;
  delete tab.expired;
  audit("Login success", u.id, u);
  const path = session.landing;
  delete tab.returnTo;
  return path;
}
function proceed() {
  const list = find(pending.uid).facilities;
  if (list.length === 1) return establish(list[0]);
  pending.stage = "facility";
  return "/select-facility";
}
const challenge = () =>
  Object.assign(pending, {
    stage: "mfa",
    until: now() + 120000,
    resend: now() + 30000,
    attempts: 3,
  });
export const strong = z
  .string()
  .min(8)
  .regex(/[A-Z]/)
  .regex(/[a-z]/)
  .regex(/\d/)
  .regex(/[^\w\s]/);
async function valid(u, value) {
  return (
    u &&
    (db.hashes[u.id]
      ? db.hashes[u.id] === (await hash(value))
      : value === password)
  );
}
const lookup = (value) =>
  db.users.find((u) =>
    [u.email, u.email.split("@")[0]].includes(value.trim().toLowerCase()),
  );
async function setPassword(u, value, action) {
  check(strong.safeParse(value).success, "Meet all password requirements");
  const digest = await hash(value);
  db = read();
  db.hashes[u.id] = digest;
  audit(action, u.id, u);
  invalidate(u.id);
  clear();
  delete tab.reset;
  pending = null;
}
function writeUser(uid, data) {
  const actor = requireAccess(uid ? "users.update" : "users.create"),
    old = find(uid);
  check(uid !== actor.id && (!uid || old), "Cannot edit this account");
  const {
    name,
    email,
    mobile,
    designation,
    roles,
    facilities: sites,
    departments: units,
    status,
    mfa,
  } = data;
  check(
    name?.trim() &&
      mobile?.trim() &&
      designation?.trim() &&
      z.email().safeParse(email).success &&
      !db.users.some((x) => x.email === email.toLowerCase() && x.id !== uid),
    "Enter a name, mobile, designation and unique email",
  );
  for (const [list, allowed] of [
    [roles, db.roles.map((r) => r.id).filter((x) => x !== "AI_SERVICE")],
    [sites, facilities],
    [units, departments],
    [[status], statuses],
  ])
    check(
      list.length && list.every((x) => allowed.includes(x)),
      "Check role, facility, department and status",
    );
  if (status !== "Active") requireAccess("users.deactivate");
  check(
    data.accounts === undefined ||
      (Array.isArray(data.accounts) &&
        data.accounts.every((x) => typeof x === "string")),
    "Invalid accounts permissions",
  );
  const next = {
    assigned: [],
    dependents: [],
    ...old,
    accounts: roles.some((x) => ["PATIENT", "CAREGIVER"].includes(x))
      ? undefined
      : data.accounts,
    id:
      uid ||
      "HM" +
        (1 +
          Math.max(
            ...db.users.map((x) => Number(x.id.replace("HM", "")) || 0),
          )),
    name,
    email: email.toLowerCase(),
    mobile,
    designation,
    roles,
    facilities: sites,
    departments: units,
    status,
    mfa,
  };
  if (roles.includes("DOCTOR") && data.provider) {
    const profile = (
      JSON.parse(disk.getItem("hms.ops.1." + actor.facility) || "null")
        ?.settings.providers || seed.operations.providers
    ).find((p) => p.id === data.provider && p.facility === actor.facility);
    check(
      profile &&
        profile.name === name &&
        sites.includes(profile.facility) &&
        !db.users.some(
          (x) =>
            x.id !== uid &&
            x.roles.includes("DOCTOR") &&
            (x.doctorId === profile.id || x.name === name),
        ),
      "Choose a matching doctor with no linked login",
    );
    next.doctorId = profile.id;
  }
  if (roles.includes("DOCTOR_PA")) {
    check(
      roles.length === 1 && sites.length === 1 && units.length === 1,
      "A PA needs one doctor, department and facility",
    );
    const provider = data.provider || old?.provider;
    const state = JSON.parse(disk.getItem("hms.ops.1." + sites[0]) || "null");
    const profile = (
      state?.settings.providers || seed.operations.providers
    ).find(
      (x) =>
        x.id === provider &&
        x.facility === sites[0] &&
        x.department === units[0],
    );
    check(profile, "Select an assigned doctor in this facility and department");
    next.provider = provider;
    const assignmentStart =
      data.assignmentStart ??
      old?.assignmentStart ??
      seed.metadata.referenceDate;
    const assignmentEnd = data.assignmentEnd ?? old?.assignmentEnd ?? "";
    const assignmentStatus =
      data.assignmentStatus ?? old?.assignmentStatus ?? "Active";
    const validDate = (v) =>
      /^\d{4}-\d{2}-\d{2}$/.test(v) &&
      Number.isFinite(Date.parse(v)) &&
      new Date(v).toISOString().startsWith(v);
    check(
      validDate(assignmentStart) &&
        (!assignmentEnd ||
          (validDate(assignmentEnd) && assignmentEnd >= assignmentStart)) &&
        ["Active", "Paused"].includes(assignmentStatus),
      "Check assignment dates and status",
    );
    const assignment = {
      provider,
      assignmentStart,
      assignmentEnd,
      assignmentStatus,
    };
    Object.assign(next, assignment);
    if (Object.keys(assignment).some((k) => old?.[k] !== next[k]))
      next.assignmentHistory = [
        ...(old?.assignmentHistory || []),
        {
          ...assignment,
          facility: sites[0],
          department: units[0],
          time: new Date().toISOString(),
          by: actor.id,
        },
      ];
  }
  const p = resolve(next, db.roles).permissions;
  if (data.linkedPatient && !uid) {
    const site = actor.facility;
    check(
      roles.length === 1 &&
        roles[0] === "PATIENT" &&
        sites.length === 1 &&
        sites[0] === site,
      "Linked accounts must use the current facility and patient role",
    );
    const records =
      JSON.parse(disk.getItem("hms.ops.1." + site) || "null")?.rows || [];
    const patient = records.find(
      (x) =>
        x.module === 3 &&
        x.status === "Registered" &&
        x.owner &&
        x.id === data.linkedPatient,
    );
    check(
      patient &&
        patient.data.Mobile === mobile.trim() &&
        patient.data["Full name"].toLowerCase() === name.trim().toLowerCase(),
      "Match the registered name and mobile number",
    );
    check(
      !db.users.some((x) => x.own === patient.id),
      "This UHID already has a login",
    );
    next.own = patient.id;
  }
  if (p.includes("patientPortal.self.read") && !next.own)
    next.own = "UH-" + next.id;
  if (p.some((x) => x.startsWith("patientPortal.")))
    check(
      p.every((x) => x.startsWith("patientPortal.")) && p.length === 1,
      "Keep portal and staff permissions separate",
    );
  check(!conflicts(p), "Conflicting responsibilities");
  check(
    !p.some((x) => x.startsWith("patientPortal.")) || roles.length === 1,
    "Portal roles must be separate",
  );
  const list = old
    ? db.users.map((u) => (u.id === uid ? next : u))
    : [...db.users, next];
  check(
    list.some((u) => u.roles.includes("SYSTEM_ADMIN") && u.status === "Active"),
    "Keep an active System Administrator",
  );
  check(
    list.some(
      (u) => u.roles.includes("HOSPITAL_ADMIN") && u.status === "Active",
    ) ||
      !db.users.some(
        (u) => u.roles.includes("HOSPITAL_ADMIN") && u.status === "Active",
      ),
    "Keep an active Hospital Administrator",
  );
  db.users = list;
  audit(old ? "User updated" : "User created", next.id, actor, "", old, next);
  if (old?.status !== status) audit("User " + status, next.id);
  if (old?.roles.join() !== roles.join())
    audit("Role assignment", next.id, actor, "", old?.roles, roles);
  if (old) invalidate(uid);
  return next.id;
}
function conflicts(p) {
  return [
    ["lab.results.enter", "lab.results.verify"],
    ["lab.results.enter", "lab.results.release"],
    ["billing.refund.request", "billing.refund.approve"],
  ].some((pair) => pair.every((x) => p.includes(x)));
}
function writeRole(uid, { name, description, permissions: list }) {
  const actor = requireAccess("roles.manage");
  requireAccess("permissions.manage");
  const old = db.roles.find((r) => r.id === uid);
  check(!uid || (old?.custom && !actor.roles.includes(uid)), "Protected role");
  check(
    name.trim() &&
      !db.roles.some(
        (r) =>
          r.id !== uid && r.name.toLowerCase() === name.trim().toLowerCase(),
      ),
    "Use a unique role name",
  );
  check(
    (!list.some((p) => p.startsWith("patientPortal.")) || list.length === 1) &&
      list.every((p) => permissions.includes(p) && !adminOnly(p)) &&
      !conflicts(list),
    "Invalid permission combination",
  );
  const next = {
    id: uid || id(),
    name,
    description,
    permissions: list,
    custom: true,
    stats: ["Assigned permissions", "Assigned facilities"],
  };
  const roles = old
    ? db.roles.map((r) => (r === old ? next : r))
    : [...db.roles, next];
  for (const u of db.users.filter((u) => u.roles.includes(uid))) {
    const p = resolve(u, roles).permissions;
    check(
      !conflicts(p) &&
        !(u.roles.length > 1 && p.some((x) => x.startsWith("patientPortal."))),
      "Conflicting assigned roles",
    );
    if (!resolve(u, db.roles).mfa && resolve(u, roles).mfa) invalidate(u.id);
  }
  db.roles = roles;
  audit("Permission modification", next.id, actor, "", old, next);
}
const operations = {
  async login({ identifier, password: value, remember }) {
    pending = null;
    const u = resolve(lookup(identifier), db.roles);
    const reason = !(await valid(u, value))
      ? "Invalid username or password"
      : u.status !== "Active"
        ? "Account " + u.status.toLowerCase()
        : "";
    if (reason) {
      audit("Login failure", u?.id, u, reason);
      throw Error(reason);
    }
    pending = { uid: u.id, remember };
    if (u.mfa) {
      challenge();
      return "/verify-mfa";
    }
    return proceed();
  },
  verifyMfa(code) {
    check(pending?.stage === "mfa", "Sign in again");
    const u = find(pending.uid);
    if (now() >= pending.until || code !== otp || !pending.attempts) {
      pending.attempts = Math.max(0, pending.attempts - 1);
      const reason =
        now() >= pending.until
          ? "Code expired"
          : !pending.attempts
            ? "Request a new code"
            : "Invalid code · " + pending.attempts + " attempts left";
      audit("MFA failure", u.id, u, reason);
      throw Error(reason);
    }
    pending.verified = true;
    audit("MFA verified", u.id, u);
    return proceed();
  },
  resendMfa() {
    check(pending?.stage === "mfa" && now() >= pending.resend, "Please wait");
    challenge();
  },
  forgotPassword(identifier) {
    const u = lookup(identifier);
    tab.reset = JSON.stringify({
      token: id(),
      uid: u?.id,
      until: now() + 600000,
    });
    return JSON.parse(tab.reset).token;
  },
  resetPassword({ token, password }) {
    const reset = JSON.parse(tab.reset || "{}");
    check(
      token && token === reset.token && reset.until > now() && find(reset.uid),
      "Invalid or expired link",
    );
    return setPassword(find(reset.uid), password, "Password reset");
  },
  async changePassword({ current, password }) {
    const u = requireAccess();
    check(await valid(u, current), "Incorrect current password");
    return setPassword(u, password, "Password change");
  },
  updateProfile({ mobile, notifications }) {
    const u = find(requireAccess().id);
    check(/^\+?[0-9 ]{8,16}$/.test(mobile), "Enter a valid mobile number");
    const before = { ...u };
    Object.assign(u, { mobile, notifications });
    audit("Profile updated", u.id, u, "", before, u);
  },
  selectFacility(f) {
    if (pending?.stage === "facility" && !current()) return establish(f);
    const u = requireAccess();
    check(canAccessFacility(u, f), "Facility unavailable");
    const s = current(),
      old = s.facility;
    s.facility = f;
    audit("Facility switched", f, u, "", old, f);
    return "/dashboard";
  },
  createUser: (data) => writeUser(null, data),
  updateUser: writeUser,
  updateUserStatus: (uid, status) => writeUser(uid, { ...find(uid), status }),
  resetUser(uid) {
    const u = requireAccess("users.update");
    check(uid !== u.id && find(uid), "Invalid account");
    delete db.hashes[uid];
    invalidate(uid);
    audit("Password reset", uid);
  },
  createRole: (data) => writeRole(null, data),
  updateRole: writeRole,
  getCurrentUser: () => requireAccess(),
  getUsers: () => {
    requireAccess("users.read");
    return db.users;
  },
  getRoles: () => {
    requireAccess("roles.manage");
    return db.roles;
  },
  getPermissions: () => {
    requireAccess("permissions.manage");
    return permissions.filter((p) => !adminOnly(p));
  },
  getFacilities: () => requireAccess().facilities,
  getSessions: () => {
    requireAccess("sessions.manage");
    return db.sessions;
  },
  getAuditEvents: () => {
    requireAccess("audit.read");
    return db.audit;
  },
  revokeSession(sid) {
    requireAccess("sessions.manage");
    audit("Session revoked", sid);
    db.sessions = db.sessions.filter((s) => s.id !== sid);
    save();
  },
  logout() {
    requireAccess();
    expire(current(), "Logout");
    pending = null;
    delete tab.returnTo;
  },
  expire() {
    requireAccess();
    expire(current());
    tab.expired = "yes";
  },
  extend() {
    requireAccess();
    current().idle = now() + 900000;
    if (current().expires - now() < 60000) current().expires = now() + 900000;
    save();
  },
  preview(role, active) {
    const u = requireAccess("operations.read");
    check(
      u.roles.includes("HOSPITAL_ADMIN") &&
        definitions.some((r) => r.id === role && r.id !== "AI_SERVICE"),
      "Preview unavailable",
    );
    audit(active ? "Role preview started" : "Role preview ended", role, u);
  },
  deny(path) {
    audit("Unauthorized access", path, identity(), "Permission required");
  },
  cancel() {
    pending = null;
    delete tab.expired;
  },
};
export const api = Object.fromEntries(
  Object.entries(operations).map(([name, fn]) => [
    name,
    async (...args) => {
      await wait();
      db = read();
      return fn(...args);
    },
  ]),
);
