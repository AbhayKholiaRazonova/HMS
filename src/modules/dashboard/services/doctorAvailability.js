import { availability } from "../../operations/advanced.js";
import {
  clockLabel,
  sessionLabel,
  sessions,
  times,
  weeklyHours,
} from "../../operations/providers.js";
export function doctorAvailability(state, doctor, date) {
  const p = state.settings.providers.find(
    (x) => x.facility === doctor.facility && x.name === doctor.doctor,
  );
  if (!p)
    return {
      ...doctor,
      shift: "Schedule unavailable",
      availability: "Unconfirmed",
      next: "—",
    };
  const leave = p.leaves.some((l) => l.from <= date && l.to >= date);
  const closed =
    p.status !== "Active"
      ? p.status
      : leave
        ? "On leave"
        : p.paused
          ? "Paused"
          : date < p.effective
            ? "Starts " + p.effective
            : !sessions(p, date).length
              ? "Day off"
              : "";
  const slots = closed
    ? []
    : times(p, date).filter(
        (t) => availability(state, p.name, date, t) === "Available",
      );
  return {
    ...doctor,
    shift: closed || sessionLabel(sessions(p, date)),
    weeklySchedule: weeklyHours(p),
    availability:
      closed || (slots.length ? "Slots available" : "No open slots"),
    next: slots.length ? clockLabel(slots[0]) : "—",
    openSlots: slots.length,
    scheduleDate: date,
  };
}
