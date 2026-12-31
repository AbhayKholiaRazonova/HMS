import { arrival, enrichDashboard } from "../../operations/patientIndex.js";
import { doctorAvailability } from "./doctorAvailability.js";
import { overlay, readState } from "../../operations/service.js";
import { snapshot } from "../../../services/mockApi.js";
import { calculate, format } from "./calculations.js";
export async function dataset() {
  if (import.meta.env?.MODE)
    return (await import("../../../mocks/dashboardSeed.js")).default;
  return (
    await import("../../../mocks/dashboardData.json", {
      with: { type: "json" },
    })
  ).default;
}
export async function getDashboardData(request) {
  await new Promise((resolve) => setTimeout(resolve, 180));
  const db = await dataset();
  const user = snapshot().auth.user;
  const data = overlay(db, user?.facility);
  const model = calculate(data, user, request);
  if (model.admin && !model.preview)
    enrichDashboard(model, data, readState(db, user.facility));
  if (model.admin && model.rows.doctors) {
    const sites = new Map();
    for (const d of model.rows.doctors) {
      if (!sites.has(d.facility))
        sites.set(d.facility, readState(db, d.facility));
      const scheduled = sites
        .get(d.facility)
        .rows.filter(
          (r) =>
            r.module === 4 &&
            r.data.Provider === d.doctor &&
            r.data.Date === model.today &&
            r.data.Time &&
            !["Cancelled", "Waiting", "Follow-up requested"].includes(r.status),
        );
      const arrived = scheduled.filter(
        (r) => arrival(r.status) === "Arrived",
      ).length;
      Object.assign(
        d,
        doctorAvailability(sites.get(d.facility), d, model.today),
        {
          appointments: scheduled.length,
          arrived,
          notArrived: scheduled.filter(
            (r) => arrival(r.status) === "Not arrived",
          ).length,
        },
      );
    }
  }
  return model;
}
export const getRoleDashboard = getDashboardData;
export const getAdminDashboard = (request) =>
  getDashboardData({ ...request, role: "HOSPITAL_ADMIN" });
export async function exportDashboardReport(request) {
  const data = await getDashboardData(request);
  if (!data.canExport) throw Error("Report export not authorized");
  const { period, metrics, role } = data;
  return [
    ["Dashboard", role],
    ["From", period.from],
    ["Through", period.to],
    ...Object.entries(request.filters),
    ...[...metrics, ...data.secondary].map((m) => [
      m.title,
      format(m.value, m.key),
    ]),
  ];
}

export async function getMyAppointments() {
  const user = snapshot().auth.user;
  const db = overlay(await dataset(), user?.facility);
  if (!user?.permissions.includes("appointments.mine"))
    throw Error("Schedule access denied");
  const dates = db.appointments.map((r) => r.date).sort();
  const { rows, today } = calculate(db, user, {
    role: "DOCTOR",
    filters: {
      facility: user.facility,
      range: "Custom Date Range",
      start: dates[0],
      end: dates.at(-1),
    },
  });
  const names = new Map(db.registry.map((r) => [r.patient, r.name]));
  return {
    today,
    appointments: rows.appointments.map((r) => ({
      ...r,
      name: names.get(r.patient) || r.patient,
    })),
  };
}
