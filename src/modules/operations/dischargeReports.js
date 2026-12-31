import { allowed, match } from "./flows.js";
import { visible } from "./engine.js";

export function dischargeReports(db, state, user, id) {
  if (
    state.facility !== user.facility ||
    !allowed(user, 3) ||
    !visible(state, user, 3).some((r) => r.id === id)
  )
    return [];

  const reports = [];
  const admin = match(user, "A");
  for (const [module, source, type] of [
    [10, "labResults", "Lab"],
    [11, "imagingReports", "Imaging"],
  ]) {
    const access = allowed(user, module);
    const clinical = access && match(user, "DNG");
    const assigned = clinical && user.assigned.includes(id);
    if (admin || assigned) {
      for (const r of db[source]) {
        if (
          r.patient !== id ||
          r.facility !== state.facility ||
          r.date > state.day
        )
          continue;
        reports.push({
          id: r.id,
          type,
          name: r.test || r.modality,
          date: [r.date, r.time].filter(Boolean).join(" "),
          status: r.status,
          details:
            assigned && ["Signed", "Released"].includes(r.status)
              ? {
                  Result: r.result,
                  Units: r.units,
                  Findings: r.findings || r.finding,
                  Impression: r.impression,
                }
              : {},
        });
      }
    }
    if (!access && !admin) continue;
    const rows = access
      ? visible(state, user, module)
      : state.rows.filter((r) => r.module === module);
    for (const r of rows) {
      if (
        r.patient !== id ||
        !["Verified", "Signed", "Released", "Acknowledged"].includes(r.status)
      )
        continue;
      const d = r.data;
      reports.push({
        id: r.id,
        type,
        name: d.Test || d.Modality,
        date: r.history[0]?.time || d.Date,
        status: r.status,
        details:
          clinical && r.status !== "Verified"
            ? {
                Result: d.Result,
                Units: d.Units,
                "Reference range": d["Reference range"],
                Findings: d.Findings,
                Impression: d.Impression,
                Addendum: d.Addendum,
              }
            : {},
      });
    }
  }
  return reports.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}
