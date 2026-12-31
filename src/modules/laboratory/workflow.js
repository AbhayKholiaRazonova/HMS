import { can } from "../billing/access.js";
import { eligible, teams } from "./access.js";
import {
  active,
  bill,
  live,
  round,
  canTake,
  canRead,
  catalogue,
  overall,
} from "./model.js";
import { hasPermission } from "../../utils/authorization.js";
import { validateConfig } from "./settings.js";
import { moveSupply, sampleSupply } from "../supplies.js";
export function check(
  v,
  message = "Action unavailable for this role or stage",
) {
  if (!v) throw Error(message);
}
function text(value, name) {
  check(typeof value === "string" && value.trim(), name + " is required");
  return value.trim();
}
function attachment(f) {
  if (!f) return;
  check(
    f.name &&
      /\.(pdf|png|jpe?g)$/i.test(f.name) &&
      /^data:(application\/pdf|image\/(png|jpeg));base64,[a-z0-9+/]+=*$/i.test(
        f.data,
      ) &&
      f.data.length < 350000,
    "Choose a demo PDF or image up to 250 KB",
  );
  return { name: f.name, data: f.data };
}
export function reference(param, patient) {
  const age = String(patient.age);
  return (
    param.rules?.find(
      (rule) =>
        (!rule.gender || rule.gender === patient.gender) &&
        /^\d+$/.test(age) &&
        Number(age) >= rule.min &&
        Number(age) <= rule.max,
    )?.range ||
    param.range ||
    "Not configured"
  );
}
// Also restore pending pickup for walk-ins released before this workflow existed.
export function queuePickup(r, previous, now) {
  if (r.doctorId || !["Direct", "External"].includes(r.source) || r.cancelled)
    return;
  const tests = live(r);
  if (!tests.length || !tests.every((x) => x.report)) return;
  const reports = tests.map((x) => x.report.id);
  const last = r.tasks.findLast((t) => t.pickup);
  if (last && reports.every((id) => last.pickup.includes(id))) return;
  const received =
    now ?? Math.max(r.updated, ...tests.map((x) => x.report.time));
  if (last && !last.end) {
    last.end = received;
    last.response = "Superseded";
  }
  r.tasks.push({
    id: r.id + "-T" + (r.tasks.length + 1),
    team: "Desk",
    codes: tests.map((x) => x.code),
    pickup: reports,
    phase: "Ready for pickup",
    received,
    previous,
  });
}
const routes = {
  Desk: ["Generate", "Submit to billing", "Save draft"],
  Billing: [
    "Generate invoice",
    "Record payment",
    "Request exception",
    "Complete billing and forward",
    "Return for correction",
  ],
  Collection: ["Generate checklist", "Collect", "Forward collected"],
  Testing: [
    "Confirm receipt",
    "Start test",
    "Save result draft",
    "Submit for verification",
    "Request recollection",
  ],
  Imaging: [
    "Confirm screening",
    "Start test",
    "Save result draft",
    "Submit for verification",
  ],
  Verification: [
    "Save remarks",
    "Approve",
    "Authorize",
    "Release",
    "Return for correction",
    "Request retest",
  ],
  Reading: [
    "Save remarks",
    "Approve",
    "Authorize",
    "Release",
    "Return for correction",
    "Request retest",
  ],
  Doctor: ["Save observation", "Mark reviewed"],
};
export function actions(t, u, c) {
  if (t.end || !canTake(u, t, c) || (t.owner && t.owner !== u.id)) return [];
  if (!t.accepted)
    return t.hold
      ? []
      : [
          t.team === "Doctor" && !t.intake
            ? "Acknowledge report"
            : "Accept request",
        ];
  if (t.hold) return ["Resume"];
  return [
    ...(!t.started
      ? ["Start processing"]
      : t.pickup
        ? ["Confirm patient handover"]
        : routes[t.team]),
    "Hold",
    "Escalate",
  ];
}
function amount(value) {
  check(
    Number.isFinite(+value) && +value > 0 && round(+value) === +value,
    "Enter a positive amount with up to two decimals",
  );
  return +value;
}
function editRequest(r, u, p, ctx, config, draft) {
  const internal =
    !!r.doctorId || (eligible(u, "Doctor") && !eligible(u, "Desk"));
  const patient = ctx.patients.find((x) => x.id === p.patient);
  check(patient, "Select an existing patient");
  const source = internal ? "Internal" : p.source;
  check(
    ["Internal", "Direct", "External"].includes(source) &&
      (internal || source !== "Internal"),
  );
  if (internal) {
    const visit = ctx.encounters.find(
      (x) => x.id === p.encounter && x.patient === patient.id,
    );
    check(visit, "Select an authorized encounter");
    check(
      !r.doctorId ||
        r.doctorId === u.id ||
        r.tasks.some((a) => a.intake && !a.end && a.owner === u.id),
    );
    r.doctorId = u.id;
    r.encounter = visit.id;
    r.inpatient = visit.type === "IPD";
    r.prescription = visit.prescription;
    r.doctor = u.name;
  } else
    r.doctor =
      source === "External" && !draft
        ? text(p.doctor, "External doctor")
        : source === "External"
          ? p.doctor
          : undefined;
  if (!internal && p.billingVisit)
    check(
      ctx.billingVisits?.some(
        (x) => x.id === p.billingVisit && x.patient === p.patient,
      ),
      "Choose a valid billing visit",
    );
  r.billingVisit = internal ? r.encounter : p.billingVisit;
  const list = catalogue(config);
  const codes = [...new Set(p.codes || [])];
  check(draft || codes.length, "Select at least one test");
  const tests = codes.map((code) => {
    const def =
      r.tests.find((x) => !x.cancelled && x.code === code) ||
      list.find((x) => x.code === code);
    check(
      def && (source !== "Direct" || def.direct),
      "Unavailable test or prescription required",
    );
    return {
      ...structuredClone(def),
      status: "Requested",
      versions: [],
      samples: [],
    };
  });
  check(
    ["Routine", "Urgent", "Emergency"].includes(p.priority),
    "Select priority",
  );
  Object.assign(r, {
    patient: {
      id: patient.id,
      name: patient.name,
      gender: patient.gender,
      age: patient.age,
      mobile: patient.mobile,
    },
    tests,
    source,
    priority: p.priority,
    notes: p.notes,
    instructions: p.instructions,
    attachment: attachment(p.attachment),
    stage: draft ? "Draft" : "Generated",
  });
}
export function transition(state, u, cmd, ctx, now = Date.now()) {
  if (cmd.action === "Verify & pay") {
    const request = state.requests.find(r => r.id === cmd.id);
    const task = request?.tasks.find(t => t.id === cmd.task);
    check(task?.team === "Billing" && !request.exception && !request.pendingException);
    let next = state;
    const step = (action, data = {}) => {
      next = transition(next, u, { ...cmd, action, data }, ctx, now);
    };
    if (!task.owner) step("Accept request");
    if (!task.started) step("Start processing");
    if (!request.invoice) step("Generate invoice");
    step("Record payment", cmd.data);
    if (bill(next.requests.find(r => r.id === cmd.id)).balance === 0)
      step("Complete billing and forward");
    return next;
  }
  const s = structuredClone(state),
    { action, id, task, code, data: p = {} } = cmd,
    c = s.config;
  check(
    u.status === "Active" &&
      u.facility === ctx.facility &&
      u.facilities.includes(ctx.facility),
  );
  if (action === "Record supply movement") {
    moveSupply(s,u,p,now);
    return s;
  }
  const admin = eligible(u, "Admin"),
    reason = () => text(p.reason, "Reason");
  const event = {
    id: crypto.randomUUID(),
    time: now,
    actor: u.id,
    name: u.name,
    roles: u.roles,
    action,
    task,
    code,
    reason: p.reason,
  };
  if (action === "Resolve failure") {
    check(admin && s.failures?.some((x) => x.id === p.failure));
    s.failures = s.failures.filter((x) => x.id !== p.failure);
    s.audit.unshift({ ...event, response: p.failure });
    return s;
  }
  if (action === "Configure") {
    check(admin && hasPermission(u, "facilities.manage"));
    validateConfig(p.config);
    s.audit.unshift({ ...event, before: c, after: p.config });
    s.config = structuredClone(p.config);
    return s;
  }
  let r = s.requests.find((x) => x.id === id);
  function open(team, codes = [], reason, assigned) {
    const t = {
      id: r.id + "-T" + (r.tasks.length + 1),
      team,
      codes,
      received: now,
      reason,
      assigned,
      previous: event.task,
    };
    r.tasks.push(t);
    return t;
  }
  function claim(t) {
    t.owner = u.id;
    t.employee = u.name;
    t.accepted = now;
    t.role = teams[t.team][0];
  }
  if (!id) {
    check(!c.unavailable.includes(u.id), "Your account is marked on leave");
    check(
      ["Save draft", "Generate", "Submit to billing"].includes(action) &&
        (eligible(u, "Desk") ||
          (eligible(u, "Doctor") && hasPermission(u, "orders.create"))),
    );
    r = {
      id:
        "LAB-" +
        new Date(now).getFullYear() +
        "-" +
        String(s.requests.length + 1).padStart(5, "0"),
      created: now,
      facility: u.facility,
      creator: u.id,
      tests: [],
      tasks: [],
      history: [],
      payments: [],
    };
    editRequest(r, u, p, ctx, c, action === "Save draft");
    const first = open(r.doctorId ? "Doctor" : "Desk");
    claim(first);
    first.started = now;
    first.intake = true;
    event.task = first.id;
    s.requests.unshift(r);
  } else
    check(
      r &&
        canRead(r, u) &&
        (!r.cancelled || ["Refund", "Retry notifications"].includes(action)),
    );
  const t = r.tasks.find((x) => x.id === event.task);
  const item = r.tests.find((x) => x.code === code);
  const taskTests = t
    ? r.tests.filter((x) => t.codes.includes(x.code) && !x.cancelled)
    : [];
  const x = taskTests[0];
  function finish(response = "Completed") {
    t.end = now;
    t.response = response;
    t.completedBy = u.id;
  }
  function forward(team, codes, why, assigned) {
    finish(why ? "Returned" : "Completed");
    t.forwarded = now;
    return open(team, codes, why, assigned);
  }
  function log() {
    queuePickup(r, event.task, now);
    const after = active(r).map((a) => ({
      task: a.id,
      team: a.team,
      to: a.owner || a.assigned,
    }));
    const entry = {
      ...event,
      team: t?.team,
      code: code || t?.codes.join(", "),
      after,
      stage: overall(r),
      response: p.remarks || p.notes || event.response,
    };
    r.history.unshift(entry);
    if (s.failures)
      s.failures = s.failures.filter(
        (a) => a.request !== r.id || a.action !== action || a.actor !== u.id,
      );
    r.updated = now;
    if (
      c.notifications ||
      action === "Remind" ||
      action === "Release" ||
      action === "Escalate"
    ) {
      const queue = c.pauseDelivery ? "undelivered" : "messages";
      r[queue] = (r[queue] || []).concat({
        id: event.id,
        time: now,
        action,
        actor: u.id,
        task: t?.id,
        after,
      });
    }
    return s;
  }
  if (action === "Retry notifications") {
    check(
      admin && !c.pauseDelivery && r.undelivered?.length,
      "Resume demo delivery in Configuration first",
    );
    r.messages = [...(r.messages || []), ...r.undelivered];
    r.undelivered = [];
    return log();
  }
  if (action === "Amend report") {
    check(
      item?.report &&
        item.report.actor === u.id &&
        eligible(u, item.kind === "Lab" ? "Verification" : "Reading"),
    );
    check(item.kind !== "Lab" || hasPermission(u, "lab.results.release"));
    reason();
    const past = item.report;
    const version = past.version + 1;
    item.archive = [...(item.archive || []), past];
    item.report = {
      ...past,
      id: r.id + "-" + item.code + "-V" + version,
      version,
      by: u.name,
      time: now,
      remarks: text(p.remarks, "Amended interpretation"),
    };
    if (r.doctorId) {
      for (const a of active(r))
        if (a.team === "Doctor" && a.codes.includes(item.code)) {
          a.end = now;
          a.response = "Superseded";
        }
      delete item.acknowledged;
      delete item.reviewed;
      open("Doctor", [item.code], undefined, r.doctorId).urgent = past.critical;
    }
    return log();
  }
  if (action === "Settle balance") {
    const b = bill(r);
    check(
      eligible(u, "Billing") &&
        r.invoice &&
        r.exception &&
        r.exception !== "Waiver" &&
        b.balance > 0 &&
        !active(r).some((a) => a.team === "Billing") &&
        r.tasks.some(
          (a) =>
            a.team === "Billing" &&
            a.owner === u.id &&
            a.response === "Completed",
        ),
    );
    const ref = text(p.ref, "Payment reference");
    check(!r.payments.some((y) => y.ref === ref), "Duplicate reference");
    r.payments.push({
      id: r.id + "-P" + (r.payments.length + 1),
      amount: b.balance,
      method: "Mock settlement",
      ref,
      time: now,
      by: u.id,
    });
    return log();
  }
  if (action === "Refund") {
    check(eligible(u, "Billing") && bill(r).balance < 0 && can(u, "refund"));
    r.payments.push({
      id: r.id + "-P" + (r.payments.length + 1),
      amount: bill(r).balance,
      method: "Mock refund",
      ref: reason(),
      time: now,
      by: u.id,
    });
    return log();
  }
  if (action === "Cancel" || action === "Cancel test") {
    check(
      admin || (t?.intake && !t.end && t.owner === u.id && canTake(u, t, c)),
    );
    reason();
    const targets = action === "Cancel" ? live(r) : [item];
    check(
      targets.every((y) => y && !y.report && !y.cancelled),
      "Released reports cannot be cancelled",
    );
    for (const y of targets) {
      y.cancelled = true;
      y.status = "Cancelled";
    }
    for (const a of active(r)) {
      if (
        (a.codes.length &&
          a.codes.every((k) => r.tests.find((y) => y.code === k)?.cancelled)) ||
        !live(r).length
      ) {
        a.end = now;
        a.response = "Cancelled";
      }
    }
    for (const a of active(r))
      if (
        a.team === "Collection" &&
        a.codes.every((k) =>
          r.tests.some((y) => y.code === k && (y.sent || y.cancelled)),
        )
      ) {
        a.end = now;
        a.response = "Completed";
      }
    if (!live(r).length) r.cancelled = true;
    return log();
  }
  check(t && !t.end, "Task changed. Refresh the request.");
  if (
    admin &&
    [
      "Reassign",
      "Escalate",
      "Remind",
      "Hold",
      "Resume",
      "Approve exception",
      "Decline exception",
    ].includes(action)
  ) {
    if (action !== "Remind" && action !== "Resume") reason();
    if (action === "Reassign") {
      const employee = ctx.staff.find((a) => a.id === p.employee);
      check(
        !p.employee ||
          (employee &&
            eligible(employee, t.team) &&
            !c.unavailable.includes(employee.id)),
        "Choose an available employee",
      );
      if (t.team === "Doctor")
        check(
          employee &&
            (employee.id === r.doctorId ||
              employee.assigned.includes(r.patient.id)),
          "Select the prescribing doctor or an assigned care team doctor",
        );
      finish("Reassigned");
      const next = open(t.team, t.codes, t.reason, p.employee || undefined);
      Object.assign(next, {
        intake: t.intake,
        pickup: t.pickup,
        urgent: t.urgent,
        previousPhase: t.phase,
        checklist: t.checklist,
        confirmed: t.confirmed,
        testing: t.testing,
      });
      event.response = employee?.name || "Department queue";
    } else if (
      action === "Approve exception" ||
      action === "Decline exception"
    ) {
      check(t.team === "Billing" && r.pendingException);
      if (action === "Approve exception") {
        check(c.exceptions.includes(r.pendingException));
        if (r.pendingException === "Partial")
          check(bill(r).paid > 0, "Record a partial payment first");
        if (r.pendingException === "Emergency")
          check(r.priority === "Emergency");
        r.exception = r.pendingException;
      }
      event.response = r.pendingException;
      delete r.pendingException;
    } else if (action === "Hold") {
      check(!t.hold);
      t.hold = p.reason;
    } else if (action === "Resume") {
      check(t.hold);
      delete t.hold;
    } else if (action === "Escalate") t.escalation = p.reason;
    return log();
  }
  const valid =
    t.intake && t.started && !t.hold
      ? [...routes.Desk, "Hold", "Escalate"]
      : actions(t, u, c);
  check(
    valid.includes(action) &&
      canTake(u, t, c) &&
      (!t.owner || t.owner === u.id),
  );
  if (["Accept request", "Acknowledge report"].includes(action)) {
    claim(t);
    if (t.team === "Doctor" && !t.intake) {
      x.acknowledged = now;
      t.started = now;
    }
  } else if (action === "Start processing") {
    t.started = now;
    t.phase = t.previousPhase || "In progress";
  } else if (action === "Hold") t.hold = reason();
  else if (action === "Resume") delete t.hold;
  else if (action === "Escalate") t.escalation = reason();
  else if (t.pickup) {
    check(
      action === "Confirm patient handover" &&
        t.team === "Desk" &&
        taskTests.every((y) => y.report && t.pickup.includes(y.report.id)),
    );
    event.response = "Handed to patient · " + t.pickup.join(", ");
    finish();
  } else if (t.intake) {
    if (id) editRequest(r, u, p, ctx, c, action === "Save draft");
    if (action === "Submit to billing") {
      r.stage = "Active";
      forward("Billing");
      if (r.inpatient) {
        const labs = live(r).filter((y) => y.kind === "Lab");
        if (labs.length)
          open(
            "Collection",
            labs.map((x) => x.code),
          );
        for (const y of live(r)) {
          y.status = "Pending acceptance";
          if (y.kind === "Imaging") open("Imaging", [y.code]);
        }
      }
    }
  } else if (t.team === "Billing") {
    const b = bill(r);
    if (action === "Return for correction") {
      check(!r.inpatient && !b.paid, "Check inpatient processing or payments");
      event.previous = {
        patient: r.patient,
        tests: r.tests,
        invoice: r.invoice,
      };
      delete r.invoice;
      delete r.discount;
      delete r.exception;
      delete r.pendingException;
      forward(r.doctorId ? "Doctor" : "Desk", [], reason(), r.doctorId).intake =
        true;
    } else if (action === "Generate invoice") {
      check(!r.invoice && can(u, "invoice"));
      const discount = Number(p.discount || 0);
      check(
        discount >= 0 && discount <= c.maxDiscount,
        "Discount exceeds configured limit",
      );
      if (discount) reason();
      r.discount = discount;
      r.invoice = r.id + "-INV" + r.tasks.length;
      t.phase = "Payment pending";
    } else {
      check(r.invoice, "Generate the invoice first");
      if (action === "Record payment") {
        const value = amount(p.amount);
        check(
          value <= b.balance && !r.exception,
          "Check the outstanding balance",
        );
        check(["Cash", "Card", "UPI", "Transfer"].includes(p.method));
        const ref =
          p.method === "Cash" ? p.ref : text(p.ref, "Payment reference");
        check(
          !ref || !r.payments.some((y) => y.ref === ref),
          "Duplicate payment reference",
        );
        r.payments.push({
          id: r.id + "-P" + (r.payments.length + 1),
          amount: value,
          method: p.method,
          ref,
          time: now,
          by: u.id,
        });
        event.response = p.method + " " + value;
        t.phase = bill(r).cleared ? "Paid" : "Payment pending";
      } else if (action === "Request exception") {
        check(c.exceptions.includes(p.exception) && !b.cleared);
        reason();
        r.pendingException = p.exception;
        event.response = p.exception;
      } else {
        check(
          b.cleared && b.balance >= 0,
          "Collect payment or obtain an approved exception",
        );
        delete r.pendingException;
        if (!r.inpatient) {
          const labs = live(r).filter((y) => y.kind === "Lab");
          if (labs.length)
            open(
              "Collection",
              labs.map((y) => y.code),
            );
          for (const y of live(r)) {
            y.status = "Pending acceptance";
            if (y.kind === "Imaging") open("Imaging", [y.code]);
          }
        }
        finish();
        t.forwarded = now;
      }
    }
  } else if (t.team === "Collection") {
    if (action === "Generate checklist") {
      check(!t.checklist);
      t.checklist = true;
      t.phase = "Pending collection";
      for (const y of taskTests) if (!y.sample) y.status = "Pending collection";
    } else if (action === "Collect") {
      check(
        t.checklist && taskTests.includes(item) && !item.sample && !item.sent,
      );
      const shared = taskTests.find(
        (y) => y.sample?.id === p.shared && y.sample,
      );
      const sample = {
        id: r.id + "-S" + (r.sequence = (r.sequence || 0) + 1),
        time: now,
        by: u.name,
        actor: u.id,
        notes: p.notes,
        previous: item.samples.at(-1)?.id,
      };
      if (p.shared)
        check(
          shared &&
            shared.sample.type === item.sampleKind &&
            item.compatibility &&
            item.compatibility === shared.compatibility,
          "Incompatible sample",
        );
      item.sample = p.shared
        ? { ...shared.sample }
        : { ...sample, type: item.sampleKind };
      const supply = sampleSupply(item.sampleKind);
      if (!p.shared && supply)
        moveSupply(s,u,{item:supply,area:"Laboratory",quantity:1,reference:sample.id},now,true);
      item.samples.push(item.sample);
      item.status = "Collected";
      t.phase = "Samples collected";
    } else {
      const ready = taskTests.filter((y) => y.sample && !y.sent);
      check(ready.length, "Collect a sample first");
      for (const y of ready) {
        y.sent = true;
        y.status = "Pending technician acceptance";
        open("Testing", [y.code]);
      }
      t.forwarded = now;
      event.response = ready.map((y) => y.code).join(", ");
      if (taskTests.every((y) => y.sent)) finish();
      else {
        t.forwardedCodes = [
          ...(t.forwardedCodes || []),
          ...ready.map((y) => y.code),
        ];
        t.codes = taskTests.filter((y) => !y.sent).map((y) => y.code);
        t.phase = "Pending collection";
      }
    }
  } else if (["Testing", "Imaging"].includes(t.team)) {
    if (action === "Request recollection") {
      const why = reason();
      x.sample.rejected = why;
      x.samples = x.samples.map((a) =>
        a.id === x.sample.id ? { ...a, rejected: why } : a,
      );
      delete x.sample;
      delete x.sent;
      delete x.draft;
      x.status = "Recollection required";
      forward("Collection", [x.code], "Recollection: " + why);
    } else if (action === "Confirm receipt" || action === "Confirm screening") {
      check(!t.confirmed);
      t.confirmed = now;
      t.phase =
        t.team === "Testing" ? "Sample received" : "Screening confirmed";
    } else if (action === "Start test") {
      check(t.confirmed && !t.testing, "Confirm receipt or screening first");
      t.testing = now;
      t.phase = x.status = "In progress";
    } else {
      check(t.testing, "Start the test first");
      const file = attachment(p.machine);
      const values = x.params.map((param, i) => {
        const value = String(p.values?.[i] ?? "").trim();
        if (action === "Submit for verification") {
          if (param.type === "Attachment") check(file, "Attach a demo report");
          else text(value, param.name);
          if (param.type === "Numeric")
            check(
              Number.isFinite(Number(value)),
              "Enter a number for " + param.name,
            );
        }
        return { ...param, value, reference: reference(param, r.patient) };
      });
      x.draft = {
        values,
        file,
        observations: p.observations,
        critical: !!p.critical,
        by: u.name,
        actor: u.id,
        time: now,
        sample: x.sample?.id,
      };
      t.phase = x.status = "Draft results";
      if (action === "Submit for verification") {
        x.versions.push(x.draft);
        delete x.draft;
        x.status = "Awaiting verification";
        forward(t.team === "Testing" ? "Verification" : "Reading", [x.code]);
      }
    }
  } else if (["Verification", "Reading"].includes(t.team)) {
    const v = x.versions.at(-1);
    if (["Return for correction", "Request retest"].includes(action)) {
      v.returned = reason();
      x.status =
        action === "Request retest"
          ? "Retest required"
          : "Returned for correction";
      forward(
        t.team === "Verification" ? "Testing" : "Imaging",
        [x.code],
        x.status + ": " + p.reason,
      );
    } else if (action === "Save remarks") {
      check(!v.approved);
      v.remarks = text(p.remarks, "Remarks");
    } else if (action === "Approve") {
      check(!v.approved && v.actor !== u.id);
      v.remarks = text(p.remarks || v.remarks, "Review remarks");
      v.approved = now;
      v.approver = u.name;
      t.phase = "Approved";
    } else if (action === "Authorize") {
      check(v.approved && !v.authorized);
      v.authorized = now;
      v.signer = u.name;
      t.phase = "Authorized";
    } else {
      check(
        v.authorized &&
          (!eligible(u, "Verification") ||
            hasPermission(u, "lab.results.release")),
        "Authorize the report first",
      );
      x.report = {
        id: r.id + "-" + x.code + "-V" + x.versions.length,
        version: x.versions.length,
        time: now,
        by: u.name,
        actor: u.id,
        file: v.values.some((a) => a.type === "Attachment")
          ? v.file
          : undefined,
        values: v.values,
        remarks: v.remarks,
        critical: v.critical,
        template: x.template,
      };
      x.status = "Report released";
      finish();
      if (r.doctorId)
        open("Doctor", [x.code], undefined, r.doctorId).urgent = v.critical;
    }
  } else if (t.team === "Doctor") {
    x.observation = text(p.notes, "Clinical observation");
    if (action === "Mark reviewed") {
      x.reviewed = now;
      finish();
    }
  } else check(false);
  return log();
}
