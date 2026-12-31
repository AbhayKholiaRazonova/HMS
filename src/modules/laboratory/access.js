import { can } from "../billing/access.js";
import { hasPermission, hasRole } from "../../utils/authorization.js";
export const teams = {
  Desk: ["RECEPTIONIST", "patients.create", "Front Desk"],
  Billing: ["CASHIER", "billing.collect", "Billing"],
  Collection: ["LAB_ASSISTANT", "lab.specimens.collect", "Lab Assistant"],
  Testing: ["LAB_TECHNICIAN", "lab.results.enter", "Lab Technician"],
  Verification: ["LAB_VERIFIER", "lab.results.verify", "Pathologist"],
  Imaging: ["RADIOLOGY_TECHNICIAN", "imaging.studies.perform", "Radiology"],
  Reading: ["RADIOLOGIST", "imaging.reports.sign", "Radiologist"],
  Doctor: ["DOCTOR", "lab.reports", "Doctor"],
  Admin: ["HOSPITAL_ADMIN", "operations.read", "Hospital Admin"],
  Patient: ["PATIENT", "patientPortal.self.read", "Patient"],
};
export function eligible(user, team) {
  if (team === "Billing")
    return can(user, "accept") && can(user, "pay") && can(user, "invoice");
  const [role, permission] = teams[team];
  return (
    hasRole(user, role) &&
    hasPermission(user, permission) &&
    user.facilities.includes(user.facility)
  );
}
export const labAccess = (user) =>
  Object.keys(teams).some((k) => eligible(user, k));
export const label = (key) => teams[key][2];
