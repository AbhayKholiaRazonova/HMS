import test from "node:test";
import assert from "node:assert/strict";
import { users, facilities, password, otp } from "../src/mocks/data.js";
import { definitions } from "../src/config/roles.js";
import {
  resolve,
  hasPermission,
  canAccessRecord,
  safePath,
} from "../src/utils/authorization.js";
import { navigation } from "../src/config/navigation.js";
const storage = () => ({
  setItem(k, v) {
    this[k] = v;
  },
  getItem(k) {
    return this[k];
  },
  removeItem(k) {
    delete this[k];
  },
});
for (const key of ["localStorage", "sessionStorage"])
  Object.defineProperty(globalThis, key, { value: storage() });
const { api, snapshot } = await import("../src/services/mockApi.js");
const login = (identifier, remember = false) =>
  api.login({ identifier, password, remember });
test("role grants, scope and navigation", () => {
  for (const u of users.slice(0, 21)) {
    const actor = resolve(u, definitions);
    assert(navigation(actor).every((m) => hasPermission(actor, m.permission)));
  }
  const record = {
    facility: facilities[0],
    department: "Cardiology",
    patient: "UH-2041",
  };
  for (const i of [0, 1, 18, 19, 20]) {
    const u = { ...resolve(users[i], definitions), facility: record.facility };
    assert.equal(canAccessRecord(u, record), [1, 19, 20].includes(i));
    assert(!canAccessRecord(u, { ...record, patient: "UH-9999" }));
    assert(!canAccessRecord(u, { ...record, facility: facilities[1] }));
  }
  assert(hasPermission(resolve(users[24], definitions), "surgery.sign"));
  assert.equal(safePath("//evil.test"), "/dashboard");
});
test("denial, MFA, facility, session, administration and reset", async () => {
  for (const name of ["suspended", "deactivated", "AI_SERVICE"])
    await assert.rejects(login(name));
  await assert.rejects(api.login({ identifier: "doctor", password: "wrong" }));
  assert.equal(await login("sysadmin", true), "/verify-mfa");
  assert(!snapshot().auth.user);
  await assert.rejects(api.getUsers());
  await assert.rejects(api.verifyMfa("000000"));
  assert.equal(await api.verifyMfa(otp), "/select-facility");
  await assert.rejects(api.selectFacility(facilities[2]));
  await api.selectFacility(facilities[0]);
  assert(localStorage["hms.session"]);
  await assert.rejects(api.updateUserStatus(users[18].id, "Suspended"));
  const id = await api.createUser({ ...users[1], email: "test@hms.demo" });
  await api.updateUserStatus(id, "Suspended");
  await api.updateUserStatus(id, "Deactivated");
  await api.updateUserStatus(id, "Active");
  await api.createRole({
    name: "Example",
    description: "Test",
    permissions: ["patients.read"],
  });
  const role = snapshot().roles.at(-1);
  await api.updateRole(role.id, { ...role, permissions: ["reports.read"] });
  await api.updateUser(id, { ...snapshot().users.at(-1), roles: [role.id] });
  assert(snapshot().audit.some((a) => a.action === "Role assignment"));
  await api.logout();
  assert(!localStorage["hms.session"]);
  await login("test");
  assert(hasPermission(snapshot().auth.user, "reports.read"));
  await assert.rejects(api.getUsers());
  await api.updateProfile({ mobile: "9123456789", notifications: false });
  assert.equal(snapshot().auth.user.mobile, "9123456789");
  await api.changePassword({ current: password, password: "Changed@1" });
  assert(!snapshot().auth.user);
  await api.login({ identifier: "test", password: "Changed@1" });
  await api.expire();
  assert(snapshot().auth.expired);
  const token = await api.forgotPassword("test");
  await api.resetPassword({ token, password });
  await login("test");
  const sid = sessionStorage["hms.session"];
  assert(sid);
  sessionStorage.removeItem("hms.session");
  await login("sysadmin");
  await api.verifyMfa(otp);
  await api.selectFacility(facilities[0]);
  await api.revokeSession(sid);
  assert(!snapshot().sessions.some((s) => s.id === sid));
});

test("Only built-in administrators can manage accounts", async () => {
  if (snapshot().auth.user) await api.logout();
  await login("admin");
  await api.verifyMfa(otp);
  await api.selectFacility(facilities[0]);
  const admin = snapshot().auth.user;
  await assert.rejects(api.updateUserStatus(admin.id, "Deactivated"));
  const data = { ...users[1], email: "newdoctor@hms.demo" };
  const id = await api.createUser(data);
  await api.updateUser(id, { ...data, roles: ["NURSE"] });
  assert.deepEqual(snapshot().users.find((u) => u.id === id).roles, ["NURSE"]);
  const patient = await api.createUser({
    ...data,
    email: "newpatient@hms.demo",
    roles: ["PATIENT"],
  });
  assert.equal(
    snapshot().users.find((u) => u.id === patient).own,
    "UH-" + patient,
  );
  await api.updateUserStatus(id, "Deactivated");
  assert(
    snapshot().audit.some(
      (a) => a.target === id && a.action === "User Deactivated",
    ),
  );
  await api.logout();
  await assert.rejects(login(data.email));
  await login("doctor");
  assert(snapshot().auth.user);
  await assert.rejects(api.getUsers());
  await assert.rejects(
    api.createUser({ ...data, email: "forbidden@hms.demo" }),
  );
  await assert.rejects(api.updateUserStatus(patient, "Deactivated"));
  await assert.rejects(api.updateUser(patient, data));
  for (const role of ["DOCTOR", "PATIENT", "NURSE", "CUSTOM"])
    assert(!hasPermission({ ...admin, roles: [role] }, "users.update"));
  await api.logout();
});

test("A linked login requires matching registration details and an unused UHID", async () => {
  if (snapshot().auth.user) await api.logout();
  await login("admin");
  await api.verifyMfa(otp);
  await api.selectFacility(facilities[0]);
  const key = "hms.ops.1." + facilities[0];
  localStorage.setItem(
    key,
    JSON.stringify({
      rows: [
        {
          module: 3,
          status: "Registered",
          id: "UH-90501",
          owner: "HM1204",
          data: { "Full name": "Test User", Mobile: "9000000555" },
        },
      ],
    }),
  );
  const data = {
    ...users[19],
    roles: ["PATIENT"],
    email: "linked@hms.demo",
    linkedPatient: "UH-90501",
    name: "Test User",
    mobile: "9000000555",
  };
  await assert.rejects(api.createUser({ ...data, mobile: "9000000556" }));
  const id = await api.createUser(data);
  assert.equal(
    snapshot().users.find((x) => x.id === id).own,
    data.linkedPatient,
  );
  await assert.rejects(
    api.createUser({ ...data, email: "linked-copy@hms.demo" }),
  );
  await api.logout();
  localStorage.removeItem(key);
});
