import { can, pharmacy } from "../modules/billing/access.js";
import { labAccess } from "../modules/laboratory/access.js";
import { definitions } from "./roles.js";
import { hasPermission } from "../utils/authorization.js";
const admin = {
  Users: "users.read",
  Roles: "roles.manage",
  Permissions: "permissions.manage",
  Sessions: "sessions.manage",
  "Access audit": "audit.read",
};
export const links = Object.entries(admin).map(([title, permission]) => ({
  title,
  permission,
  path: "/administration/" + title.toLowerCase().replace(" ", "-"),
  admin: true,
}));
export const modules = definitions.flatMap((role) =>
  role.nav
    .filter((x) => x.title !== "Dependent Overview")
    .map(({ title, permission }) => {
      const dest = links.find((l) => l.permission === permission);
      return {
        title,
        permission,
        role: role.id,
        description: role.description,
        path:
          dest?.path ||
          "/modules/" +
            role.id.toLowerCase().replaceAll("_", "-") +
            "/" +
            title.toLowerCase().replace(/[^a-z]+/g, "-"),
      };
    }),
);
export function navigation(u) {
  const primary = modules.filter(
    (m) => u.roles.includes(m.role) && hasPermission(u, m.permission),
  );
  for (const m of modules)
    if (
      hasPermission(u, m.permission) &&
      !primary.some((n) => n.permission === m.permission)
    )
      primary.push(m);
  return [
    ...new Map(
      [...primary, ...links.filter((l) => hasPermission(u, l.permission))].map(
        (m) => [
          m.path,
          m.admin
            ? {
                ...m,
                title: primary.find((x) => x.path === m.path)?.title || m.title,
              }
            : m,
        ],
      ),
    ).values(),
  ];
}

export function authorizedReturn(u, path) {
  if (
    (path === "/accounts" && can(u, "view")) ||
    (path === "/dispensary" && pharmacy(u)) ||
    (path === "/laboratory" && labAccess(u)) ||
    ["/dashboard", "/profile", "/settings/change-password"].includes(path) ||
    navigation(u).some((x) => x.path === path)
  )
    return path;
  const match = path.match(
    /^\/administration\/users\/(new|HM[0-9]+)(\/edit)?$/,
  );
  if (
    match &&
    hasPermission(
      u,
      match[1] === "new"
        ? "users.create"
        : match[2]
          ? "users.update"
          : "users.read",
    ) &&
    !(match[2] && match[1] === u.id)
  )
    return path;
  return "/dashboard";
}
