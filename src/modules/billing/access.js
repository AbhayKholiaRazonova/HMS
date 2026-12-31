import { hasRole, hasPermission } from "../../utils/authorization.js";
export const grants = {
  view: "View billing accounts",
  balance: "View balances",
  receive: "Receive requests",
  accept: "Accept and verify requests",
  add: "Post services",
  invoice: "Generate invoices",
  pay: "Collect payments",
  advance: "Collect advances",
  receipt: "Generate receipts",
  download: "Download invoices",
  history: "Payment history",
  discount: "Request discounts",
  approveDiscount: "Approve discounts",
  refund: "Request refunds",
  approveRefund: "Approve refunds",
  cancel: "Request cancellation",
  approveCancel: "Approve cancellations and deferrals",
  catalog: "Manage prices",
  reports: "Financial reports",
  reconcile: "Reconcile collections",
  handover: "Document handover",
  manage: "Reassign work",
};
export const cashier =
  "view balance receive accept add invoice pay advance receipt download history discount refund cancel".split(
    " ",
  );
export function defaults(roles) {
  const a = new Set();
  const give = (list) => list.forEach((x) => a.add(x));
  if (roles.includes("CASHIER")) give(cashier);
  if (roles.includes("RECEPTIONIST"))
    give("view balance receive download handover".split(" "));
  if (roles.includes("ACCOUNTANT"))
    give(
      "view balance history download reports reconcile approveRefund approveDiscount approveCancel manage".split(
        " ",
      ),
    );
  if (roles.includes("HOSPITAL_ADMIN"))
    give(
      "view balance history download reports catalog manage approveCancel".split(
        " ",
      ),
    );
  return [...a];
}
export const staff = (u) =>
  u?.status === "Active" &&
  u.facilities.includes(u.facility) &&
  !u.roles.some((r) => ["PATIENT", "CAREGIVER", "AI_SERVICE"].includes(r));
export function can(u, k) {
  if (!staff(u)) return false;
  const rights = u.accounts ?? defaults(u.roles);
  return rights.includes("view") && rights.includes(k);
}
export const pharmacy = (u) =>
  staff(u) &&
  hasRole(u, "PHARMACIST") &&
  hasPermission(u, "prescriptions.dispense");
