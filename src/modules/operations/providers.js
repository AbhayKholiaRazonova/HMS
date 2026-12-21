import dayjs from "dayjs";
export const assignedOn = (u, date) =>
  u.assignmentStatus !== "Paused" &&
  (!u.assignmentStart || u.assignmentStart <= date) &&
  (!u.assignmentEnd || date <= u.assignmentEnd);
export const doctorsFor = (s, u) =>
  s.settings.providers.filter(
    (p) =>
      p.facility === s.facility &&
      (!u.roles.includes("DOCTOR_PA") ||
        (p.id === u.provider && assignedOn(u, s.day))) &&
      (!u.roles.includes("DOCTOR") ||
        p.account === u.id ||
        (!p.account && p.name === u.name)),
  );
export const asMinutes = (v) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3));
const at = (n) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");

export function weekly(p) {
  return (
    p.weekly ??
    Object.fromEntries(
      p.days.map((day) => [
        day,
        [
          {
            start: p.start,
            end: p.end,
            capacity: p.capacity,
            duration: p.duration,
            mode: p.mode,
          },
        ],
      ]),
    )
  );
}
export function sessions(p, date) {
  if (!p || date < p.effective || p.paused) return [];
  return weekly(p)[dayjs(date).day()] ?? [];
}
export const hours = (p, date) =>
  sessions(p, date)
    .map((x) => x.start + " – " + x.end)
    .join(", ") || "Closed";
export function generate(x) {
  const valid = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
  if (!valid(x.start) || !valid(x.end) || x.start >= x.end)
    throw Error("End time must follow start time");
  const windows = [[asMinutes(x.start), asMinutes(x.end)]];
  if (x.from || x.to) {
    if (
      !valid(x.from) ||
      !valid(x.to) ||
      x.from <= x.start ||
      x.from >= x.to ||
      x.to >= x.end
    )
      throw Error("Break must be inside consultation hours");
    windows.push([asMinutes(x.to), windows[0][1]]);
    windows[0][1] = asMinutes(x.from);
  }
  const total = windows.reduce((n, [a, b]) => n + b - a, 0);
  if (
    !Number.isInteger(x.capacity) ||
    x.capacity < 1 ||
    x.capacity > Math.min(200, total)
  )
    throw Error("Check patient capacity");
  if (x.mode === "Capacity") {
    return Array.from({ length: x.capacity }, (_, i) => {
      const delta = Math.floor((i * total) / x.capacity);
      return at(
        windows[0][0] +
          delta +
          (windows.length > 1 && delta >= windows[0][1] - windows[0][0]
            ? windows[1][0] - windows[0][1]
            : 0),
      );
    });
  }
  if (x.mode !== "Duration" || !Number.isInteger(x.duration) || x.duration < 1)
    throw Error("Enter a positive consultation duration");
  const result = [];
  for (const [a, b] of windows)
    for (
      let i = a;
      i + x.duration <= b && result.length < x.capacity;
      i += x.duration
    )
      result.push(at(i));
  if (!result.length) throw Error("Duration exceeds available time");
  return result;
}
export function times(p, date) {
  if (!p) return [];
  try {
    return (date ? sessions(p, date) : [p]).flatMap(generate).sort();
  } catch {
    return [];
  }
}
export function validateWeek(p) {
  const days = [];
  for (const [day, items] of Object.entries(weekly(p))) {
    if (!/^[0-6]$/.test(day)) throw Error("Invalid weekday");
    if (!items.length) continue;
    days.push(Number(day));
    let end = "";
    for (const item of [...items].sort((a, b) =>
      a.start.localeCompare(b.start),
    )) {
      generate(item);
      if (item.start < end) throw Error("Consultation sessions overlap");
      end = item.end;
    }
  }
  if (!days.length) throw Error("Select a working day");
  return days;
}
export function restriction(p, date, slot) {
  if (!p || p.status !== "Active") return "Inactive";
  if (p.leaves.some((x) => date >= x.from && date <= x.to)) return "Leave";
  if (!times(p, date).includes(slot)) return "Closed";
  return "";
}
export function directory(s) {
  const list = s.settings.providers.filter((p) => p.facility === s.facility);
  s.directory = list.map((p) => ({
    doctor: p.name,
    department: p.department,
    speciality: p.speciality,
  }));
  s.providers = list.map((x) => x.name);
}
export function editProvider(s, user, input) {
  if (!user.roles.includes("HOSPITAL_ADMIN"))
    throw Error("Administrator required");
  const list = s.settings.providers;
  const existing = list.find(
    (x) => x.id === input.id && x.facility === s.facility,
  );
  if (input.id && !existing) throw Error("Unknown doctor");
  const p = {
    ...input,
    id: existing?.id || "DR-" + s.seq,
    facility: s.facility,
    account: existing?.account || "",
    name: existing?.name || input.name.trim(),
  };
  p.days = validateWeek(p);
  if (
    !p.name ||
    !p.speciality.trim() ||
    !p.department ||
    !p.registration.trim() ||
    !p.qualification.trim() ||
    p.followFee < 0 ||
    p.fee < 0 ||
    p.experience < 0 ||
    !["Active", "Inactive", "Suspended"].includes(p.status)
  )
    throw Error("Complete profile and check schedule or capacity");
  if (
    list.some(
      (x) =>
        x !== existing &&
        x.facility === s.facility &&
        (x.name.toLowerCase() === p.name.toLowerCase() ||
          x.registration.toLowerCase() === p.registration.toLowerCase()),
    )
  )
    throw Error("Duplicate doctor or registration");
  if (p.leaves.some((x) => !x.from || x.to < x.from))
    throw Error("Check leave dates");
  if (existing) Object.assign(existing, p);
  else list.push(p);
  directory(s);
  return p.id;
}

export function clockLabel(time) {
  const [h, m] = time.split(":");
  return (Number(h) % 12 || 12) + ":" + m + (Number(h) < 12 ? " AM" : " PM");
}
export function sessionLabel(items) {
  return [...items]
    .sort((a, b) => a.start.localeCompare(b.start))
    .map(
      (x) =>
        clockLabel(x.start) +
        " – " +
        clockLabel(x.end) +
        (x.from && x.to
          ? " (break " + clockLabel(x.from) + " – " + clockLabel(x.to) + ")"
          : ""),
    )
    .join(" · ");
}
export function weeklyHours(p) {
  const groups = new Map(),
    week = weekly(p);
  for (const day of [1, 2, 3, 4, 5, 6, 0]) {
    const label = sessionLabel(week[day] || []);
    if (!label) continue;
    if (!groups.has(label)) groups.set(label, []);
    groups
      .get(label)
      .push(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][day]);
  }
  return Array.from(
    groups,
    ([time, days]) => days.join(", ") + " · " + time,
  ).join("\n");
}
