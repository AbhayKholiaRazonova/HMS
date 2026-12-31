import { useEffect, useState } from "react";
import { doctorsFor } from "../operations/providers";
import { visible } from "../operations/engine";
import { PageHeader, Panel, StatusBadge } from "@/components/common";
import { Link, useParams } from "react-router-dom";
import { ArrowUpRight, Wallet, Pill } from "lucide-react";
import { dataset } from "../dashboard/services/dashboardService";
import { readState } from "../operations/service";
import { load, records } from "./service";
import { can } from "./access";
import { prescriptions, free, sum, rupees } from "./engine";
export default function Overview({ user }) {
  const [data, set] = useState(null);
  useEffect(() => {
    if (
      !can(user, "reports") &&
      !can(user, "handover") &&
      !user.roles.includes("DOCTOR")
    )
      return;
    let active = true;
    function sync() {
      dataset()
        .then((db) => {
          if (!active) return;
          if (user.roles.includes("DOCTOR")) {
            const s = readState(db, user.facility);
            const own = s.rows.filter(
              (x) =>
                x.data.Provider === user.name || x.data.Surgeon === user.name,
            );
            set({ clinical: true, own, s });
            return;
          }
          const state = load(db, user),
            rows = records(state);
          const s = state.s;
          if (!can(user, "reports")) {
            set({ desk: true, rows: rows.slice(0, 6) });
            return;
          }
          set({
            due: rupees(sum(rows, (r) => Math.max(0, r.data.Balance))),
            sales: rupees(
              sum(
                rows
                  .flatMap((r) => r.lines || [])
                  .filter((x) => x.rx && !x.cancelled),
                (x) => x.net,
              ),
            ),
            stock: s.settings.batches.filter(
              (b) => b.blocked || b.expiry < s.day || free(s, b) <= b.reorder,
            ).length,
            pending: prescriptions(s).filter((r) =>
              [
                "Partial",
                "Reserved",
                "Signed",
                "Correction requested",
              ].includes(r.status),
            ).length,
            handover: rows.filter(
              (r) =>
                r.invoice &&
                !r.lab &&
                r.lines &&
                !r.data.Balance &&
                !s.handover.some((x) => x.document === r.id),
            ).length,
          });
        })
        .catch(() => {
          if (active) set(null);
        });
    }
    sync();
    window.addEventListener("storage", sync);
    return () => {
      active = false;
      window.removeEventListener("storage", sync);
    };
  }, [user]);
  if (!data) return null;
  if (data.desk)
    return (
      <details className="rounded-2xl border bg-card p-4">
        <summary>Billing · Recent requests</summary>
        {data.rows.map((r) => (
          <Link className="block py-2" key={r.id} to={"/accounts?id=" + r.id}>
            {r.patient} · {r.id} · {r.status}{" "}
            {can(user, "balance") &&
              " · Paid " +
                rupees(r.data.Paid) +
                " · Outstanding " +
                rupees(r.data.Balance)}
          </Link>
        ))}
      </details>
    );
  if (data.clinical) return <DoctorView user={user} data={data} />;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {[
        [
          "Patient billing",
          Wallet,
          data.due + " outstanding · " + data.handover + " awaiting handover",
          "/accounts",
        ],
        [
          "Pharmacy",
          Pill,
          data.sales +
            " gross · " +
            data.pending +
            " pending · " +
            data.stock +
            " stock alerts",
          "/accounts?department=Pharmacy",
        ],
      ].map(([name, Icon, value, to]) => (
        <Link
          to={to}
          key={name}
          className="rounded-2xl border bg-card p-4 shadow-sm hover:border-teal-500"
        >
          <div className="flex items-center gap-2 font-semibold">
            <Icon className="size-5 text-teal-600" />
            {name}
            <ArrowUpRight className="ml-auto size-4" />
          </div>
          <div className="mt-2 text-sm text-muted-foreground">{value}</div>
        </Link>
      ))}
    </div>
  );
}

function Facts({ values }) {
  return (
    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Object.entries(values).map(([key, value]) => (
        <div key={key}>
          <dt className="text-sm text-muted-foreground">{key}</dt>
          <dd className="font-medium">{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
function DoctorView({ user, data: { s, own } }) {
  const { section } = useParams();
  const profile = doctorsFor(s, user)[0];
  const contracts = s.settings.contracts.filter(
    (c) => c.provider === profile?.name,
  );
  const settlements = s.rows.filter(
    (x) => x.module === 17 && profile && x.data.Provider === profile.name,
  );
  const total = (status) =>
    rupees(
      sum(
        settlements.filter((x) => x.status === status),
        (x) => x.data.Net || 0,
      ),
    );
  const links = [
    [
      "OPD",
      "/doctor/opd",
      own.filter((x) => x.module === 4 && x.data.Date === s.day).length +
        " appointments today",
    ],
    [
      "Visits",
      "/doctor/visits",
      own.filter((x) => x.module === 7 && x.status === "Admitted").length +
        " admitted patients",
    ],
    [
      "Surgery",
      "/doctor/surgery",
      own.filter((x) => x.module === 9).length + " cases",
    ],
    ["My account", "/doctor/account", "Profile, contract & payouts"],
  ];
  const index = links.findIndex((x) => x[1] === "/doctor/" + section);
  if (index < 0)
    return (
      <nav className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {links.map(([label, to, info]) => (
          <Link
            key={to}
            to={to}
            className="rounded-xl border bg-card p-4 shadow-sm hover:border-primary"
          >
            <ArrowUpRight className="float-right size-4 text-primary" />
            <strong>{label}</strong>
            <p className="mt-1 text-sm text-muted-foreground">{info}</p>
          </Link>
        ))}
      </nav>
    );
  const m = [4, 7, 9, 0][index];
  const rows = m
    ? visible(s, user, m).filter(
        (x) =>
          (x.data.Provider === user.name || x.data.Surgeon === user.name) &&
          (m !== 4 || x.data.Date === s.day) &&
          (m !== 7 || x.status === "Admitted"),
      )
    : [];
  const visits = m === 4 ? visible(s, user, 5) : [];
  if (m === 4)
    rows.sort(
      (a, b) =>
        Number(b.status === "Ready") - Number(a.status === "Ready") ||
        Number(b.status === "In queue") - Number(a.status === "In queue") ||
        String(a.data.Time).localeCompare(String(b.data.Time)),
    );
  return (
    <div className="grid gap-4">
      <Link className="text-primary" to="/dashboard">
        ← Dashboard
      </Link>
      <PageHeader
        title={m === 4 ? "Today’s OPD" : links[index][0]}
        subtitle={s.facility + " · " + s.day}
      />
      {m ? (
        <Panel>
          {!rows.length && <p>No assigned records in this view.</p>}
          {rows.map((r) => {
            const patient = s.rows.find((x) => x.id === r.patient);
            const visit = visits.find((v) => v.parent === r.id);
            return (
              <Link
                key={r.id}
                className="flex flex-wrap items-center gap-4 border-b p-4 hover:bg-muted"
                to={"/work/" + (visit ? 5 : m) + "?record=" + (visit || r).id}
              >
                <div className="mr-auto">
                  <strong>{patient?.data["Full name"] || r.patient}</strong>
                  <p className="text-sm text-muted-foreground">
                    {[
                      r.patient,
                      r.data.Time,
                      r.data.Token && "Token " + r.data.Token,
                      r.data.Ward,
                      r.data.Bed,
                      r.data.Procedure,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <StatusBadge>{visit?.status || r.status}</StatusBadge>
                <span className="text-primary">
                  {visit ? "Open consultation" : "View details"} →
                </span>
              </Link>
            );
          })}
        </Panel>
      ) : !profile ? (
        <Panel>No linked doctor profile at this facility.</Panel>
      ) : (
        <>
          <Panel>
            <h2 className="text-xl font-semibold">{profile.name}</h2>
            <Facts
              values={{
                Department: profile.department,
                Speciality: profile.speciality,
                Qualification: profile.qualification,
                Registration: profile.registration,
                Experience: profile.experience + " years",
                Facility: s.facility,
                "Doctor ID": profile.id,
                "Patient consultation fee": rupees(profile.fee * 100),
                Status: profile.status,
              }}
            />
          </Panel>
          <Panel>
            <h2 className="text-lg font-semibold">My payouts</h2>
            <Facts
              values={{
                "Approved for payment": total("Payable"),
                Paid: total("Paid"),
              }}
            />
            {!settlements.length && <p>No settlement records yet.</p>}
            {settlements.map(({ id, status, data: d }) => (
              <div key={id} className="space-y-3 border-t py-4">
                <StatusBadge>{status}</StatusBadge>
                <Facts
                  values={{
                    Settlement: id,
                    Period: d.Period,
                    Contract: d.Version,
                    "Net amount":
                      d.Net == null ? "Pending calculation" : rupees(d.Net),
                    "Payment reference": d.Reference,
                  }}
                />
              </div>
            ))}
          </Panel>
          {contracts.map((c) => (
            <Panel key={c.version}>
              <h2 className="font-semibold">Contract · {c.version}</h2>
              <Facts
                values={{
                  "Contract fees": rupees(c.fees),
                  Adjustments: rupees(c.adjustments),
                  Deductions: rupees(c.deductions),
                }}
              />
            </Panel>
          ))}
        </>
      )}
    </div>
  );
}
