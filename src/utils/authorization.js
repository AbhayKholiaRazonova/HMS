export const hasRole = (u, r) => u?.status === "Active" && u.roles.includes(r);
export const isAccountAdmin = (u) =>
  hasRole(u, "HOSPITAL_ADMIN") || hasRole(u, "SYSTEM_ADMIN");
export const adminOnly = (p) =>
  /^(users\.|roles\.manage$|permissions\.manage$)/.test(p);
export const hasPermission = (u, p) =>
  u?.status === "Active" &&
  !!u.permissions?.includes(p) &&
  (!adminOnly(p) || isAccountAdmin(u));
export const hasAnyPermission = (u, list) =>
  list.some((p) => hasPermission(u, p));
export const hasAllPermissions = (u, list) =>
  list.length > 0 && list.every((p) => hasPermission(u, p));
export const canAccessFacility = (u, f) =>
  u?.status === "Active" && u.facilities.includes(f);
export const canAccessDepartment = (u, d) =>
  u?.status === "Active" && u.departments.includes(d);
export function canAccessRecord(u, { facility, department, patient }) {
  if (!patient || !canAccessFacility(u, facility) || facility !== u.facility)
    return false;
  return (
    (hasPermission(u, "patientPortal.self.read") && patient === u.own) ||
    (hasPermission(u, "patientPortal.dependent.read") &&
      u.dependents.includes(patient)) ||
    (canAccessDepartment(u, department) &&
      u.assigned.includes(patient) &&
      hasAnyPermission(u, [
        "patients.assigned",
        "surgery.read",
        "anaesthesia.read",
        "lab.orders.read",
        "lab.review",
        "imaging.worklist",
        "imaging.orders.read",
        "prescriptions.read",
        "surgery.schedule",
      ]))
  );
}
export function resolve(user, roles) {
  if (!user) return null;
  const assigned = roles.filter(
    (r) => user.roles.includes(r.id) && r.id !== "AI_SERVICE",
  );
  const permissions = [
    ...new Set(
      assigned.flatMap((r) =>
        r.permissions.filter((p) => !r.custom || !adminOnly(p)),
      ),
    ),
  ];
  return {
    ...user,
    permissions,
    roleNames: assigned.map((r) => r.name),
    mfa:
      user.mfa ||
      permissions.some((p) =>
        /^(finance|roles|permissions|users|sessions|settings|facilities|integrations)\./.test(
          p,
        ),
      ),
  };
}
export const safePath = (p) =>
  /^\/[a-z0-9/-]+$/i.test(p) && !p.startsWith("//") ? p : "/dashboard";
