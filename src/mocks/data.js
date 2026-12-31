import seed from "./startup.js";
import { definitions } from "../config/roles.js";
export const brand = "Hospital Management System",
  password = "Demo@123",
  otp = "123456";
export const facilities = [
  "Meridian Hospital · Bengaluru",
  "Lakeside Centre · Mysuru",
  "East Clinic · Bengaluru",
];
const accountDepartments =
  "Administration|Cardiology|General Medicine|Reception|Contact Centre|Pharmacy|Stores|Pathology|Radiology|Finance|Billing|Admissions|General Surgery|Anaesthesia|Theatre|Compliance|Technology|Family Medicine".split(
    "|",
  );
export const departments = [
  ...new Set([...accountDepartments, ...seed.operations.departments]),
];
const names =
  "Abhay Kholia|Dr Arjun Menon|Anika Das|Sara Singh|Dev Kapoor|Priya Sen|Kabir Shah|Reena Paul|Dr Zoya Ali|Arun Roy|Dr Isha Patel|Neil Bose|Kiran Jain|Vani Shah|Dr Jai Nair|Dr Alia Roy|Jaya Gupta|Tara Mehta|Vikram Rao|Mira Anand|Ravi Anand|Sam Lal|Rhea Das|Dr Rani Dev|Amar Kumar|Nina Patel".split(
    "|",
  );
export const users = names.map((name, i) => {
  const k = i < 21 ? i : [3, 4, 1, 1, 2][i - 21],
    role = definitions[k];
  return {
    name,
    id: "HM" + (1201 + i),
    email:
      i < 21
        ? role.email
        : ["suspended", "deactivated", "multi", "dual", "restricted"][i - 21] +
          "@hms.demo",
    mobile: "90000000" + String(i).padStart(2, "0"),
    designation: role.name,
    roles: i === 24 ? ["DOCTOR", "SURGEON"] : [role.id],
    departments: [
      departments[
        [
          0, 1, 2, 3, 4, 5, 6, 7, 7, 8, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17,
          17,
        ][k]
      ],
    ],
    facilities: [0, 18, 23].includes(i)
      ? facilities.slice(0, 2)
      : facilities.slice(0, 1),
    status: i === 21 ? "Suspended" : i === 22 ? "Deactivated" : "Active",
    mfa: [0, 11, 18].includes(k),
    notifications: true,
    own: k === 19 ? "UH-2041" : null,
    dependents: k === 20 ? ["UH-2041", "UH-2042"] : [],
    assigned: [1, 2, 5, 7, 8, 9, 10, 14, 15, 16].includes(k) ? ["UH-2041"] : [],
  };
});
for (const a of seed.operations.assistants)
  users.push({
    ...users[3],
    id: a.id,
    name: a.name,
    email: a.email,
    mobile: "900001" + a.id.slice(2).padStart(4, "0"),
    roles: ["DOCTOR_PA"],
    designation: "Doctor Personal Assistant",
    provider: a.provider,
    departments: [a.department],
    facilities: [a.facility],
  });
users.push({
  ...users[7],
  id: "HM8701",
  name: "Nisha Verma",
  email: "labassistant@hms.demo",
  mobile: "9000087001",
  designation: "Lab Assistant",
  roles: ["LAB_ASSISTANT"],
  assigned: [],
});
export const statuses = ["Active", "Suspended", "Deactivated"];
