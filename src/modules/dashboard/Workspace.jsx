import { services } from "./clinicalServices";
import Services from "./components/Services";
import { useContext, lazy, Suspense } from "react";
import { labAccess } from "../laboratory/access";
const AccountSummary = lazy(() => import("../billing/Overview"));
const LabShortcut = lazy(() => import("../laboratory/Shortcut"));
import { createPortal } from "react-dom";
import { PreviewSidebar } from "@/layouts/preview";
import { BookingSummary } from "./components/BookingSummary";
import { UserActions } from "../users/UserActions";
import { useState, useEffect, useMemo, useRef } from "react";
import {
  Navigate,
  useLocation,
  useOutletContext,
  Link,
} from "react-router-dom";
import { useSelector } from "react-redux";
import { RefreshCw, ArrowUpRight, Eye } from "lucide-react";
import { toast } from "sonner";
import dayjs from "dayjs";
import { useAuth, selectNav } from "@/app/store";
import { api } from "@/services/mockApi";
import { definitions } from "@/config/roles";
import { hasRole } from "@/utils/authorization";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Pick, Panel } from "@/components/common";
import { getDashboardData } from "./services/dashboardService";
import { select, human } from "./services/calculations";
import { sections, adminActions, charts } from "./config";
import ChartCard from "./components/ChartCard";
import { KPIs, Summary, Feed, Beds } from "./components/Widgets";
import { RoleSelector, Filters, Export } from "./components/Controls";
import { Details } from "./components/Worklist";
import "./dashboard.css";
import Overview from "./components/Overview";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { Zap } from "lucide-react";
const admin = "HOSPITAL_ADMIN";
export default function Workspace() {
  const { user } = useAuth(),
    { pathname } = useLocation(),
    patient = useOutletContext();
  const [role, choose] = useState(""),
    allowed = hasRole(user, admin);
  const available = definitions.filter(
    (d) => user.roles.includes(d.id) && d.id !== "AI_SERVICE",
  );
  const service = services.find((item) => item.path === pathname);
  const current = service
    ? allowed
      ? admin
      : "DOCTOR"
    : role || available[0]?.id;
  const preview = allowed && current !== admin;
  useEffect(() => {
    if (!preview) return;
    api.preview(current, true).catch((e) => toast.error(e.message));
    return () => {
      api.preview(current, false).catch(() => {});
    };
  }, [preview, current]);
  if (["/dashboard/admin", "/revenue"].includes(pathname) && !allowed)
    return <Navigate to="/403" replace />;
  if (
    pathname.startsWith("/services/") &&
    (!service || (!allowed && !user.roles.includes("DOCTOR")))
  )
    return <Navigate to="/403" replace />;
  if (!available.length) return <Custom />;
  return (
    <Board
      service={service}
      key={[
        pathname,
        current,
        patient,
        user.id,
        user.facility,
        user.roles.join(),
      ].join("/")}
      {...{ user, allowed, available, choose, preview, patient }}
      role={current}
    />
  );
}
function Custom() {
  const nav = useSelector(selectNav);
  return (
    <Panel>
      <h1>My workspace</h1>
      {nav.map((n) => (
        <Link key={n.path} to={n.path}>
          {n.title}
        </Link>
      ))}
    </Panel>
  );
}
function Board({
  service,
  user,
  allowed,
  available,
  choose,
  preview,
  role,
  patient,
}) {
  const revenue = useLocation().pathname === "/revenue";
  const [filters, set] = useState({ range: "Today", facility: user.facility }),
    [section, tab] = useState("Overview"),
    [state, update] = useState({}),
    [version, reload] = useState(0),
    [detail, show] = useState(null);
  const refreshRequested = useRef(false);
  const request = useMemo(
    () => ({ filters, role, patient, preview, version }),
    [filters, role, patient, preview, version],
  );
  const def = definitions.find((d) => d.id === role),
    nav = useSelector(selectNav);
  useEffect(() => {
    let active = true;
    getDashboardData(request).then(
      (model) => {
        if (active) {
          update({ model, request });
          if (
            request.version &&
            request.version === version &&
            refreshRequested.current
          ) {
            refreshRequested.current = false;
            toast.success("Dashboard refreshed");
          }
        }
      },
      (error) => {
        if (active) update({ request, error: error.message });
      },
    );
    return () => {
      active = false;
    };
  }, [request, version]);
  function open(title, rows) {
    show({ title, rows });
  }
  function retry() {
    refreshRequested.current = true;
    show(null);
    reload((v) => v + 1);
  }
  const { model, error } = state;
  function change(v) {
    if (typeof v === "string")
      v = { ...filters, range: "Custom Date Range", start: v, end: v };
    show(null);
    set(
      v.range === "Custom Date Range"
        ? { ...v, start: v.start || model.today, end: v.end || model.today }
        : v,
    );
  }
  const ready = state.request === request && model;
  return (
    <div className="stack dashboard">
      {preview && (
        <Alert className="border-primary bg-primary/5">
          <Eye />
          <AlertTitle>Role preview · {def.name} · Read only</AlertTitle>
          <AlertDescription>
            Signed in as {user.name}. Sample navigation and data only.
            <Button onClick={() => choose(admin)}>Exit Role Preview</Button>
          </AlertDescription>
        </Alert>
      )}
      <div className="report-heading">
        <div>
          <h1>
            {service?.title ||
              (revenue ? "Revenue & collections" : def.name + " overview")}
          </h1>
          <p className="welcome">
            Welcome, {user.name} ·{" "}
            {filters.facility || "All authorized facilities"} ·{" "}
            {filters.department || user.departments.join(", ")}
          </p>
        </div>
        <div className="filters">
          {!preview && (
            <Button asChild variant="outline">
              <Link to="/work">Workspaces</Link>
            </Button>
          )}
          {!preview && !allowed && labAccess(user) && (
            <Suspense fallback={null}>
              <LabShortcut user={user} />
            </Suspense>
          )}
          {!preview && <UserActions />}
          {revenue || service ? (
            <Button asChild variant="outline">
              <Link to="/dashboard">Dashboard</Link>
            </Button>
          ) : allowed ? (
            <RoleSelector choose={choose} />
          ) : (
            available.length > 1 && (
              <Pick
                value={def.name}
                options={available.map((d) => d.name)}
                onChange={(name) =>
                  choose(available.find((d) => d.name === name).id)
                }
              />
            )
          )}
          <Button
            aria-label="Refresh"
            variant="outline"
            disabled={state.request !== request}
            onClick={retry}
          >
            <RefreshCw />
            <span>Refresh</span>
          </Button>
          {!service && ready && model.canExport && <Export request={request} />}
        </div>
      </div>
      {ready ? (
        <>
          <div className="report-controls">
            <Filters filters={filters} set={change} options={model.options} />
            <small title={model.period.from + " – " + model.period.to}>
              Updated {dayjs(model.updated).format("HH:mm")}
            </small>
          </div>
          {service ? (
            <Services service={service} rows={model.rows} />
          ) : revenue ? (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                {[model.metrics[4], model.metrics[7]].map((x) => (
                  <Button
                    className="h-20 text-lg"
                    key={x.title}
                    variant="outline"
                    onClick={() => open(x.title, x.records)}
                  >
                    {x.title} ·{" "}
                    {new Intl.NumberFormat("en-IN", {
                      style: "currency",
                      currency: "INR",
                    }).format(x.value)}
                  </Button>
                ))}
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {charts.payments.map((g) => (
                  <ChartCard
                    key={g[0]}
                    definition={g}
                    model={model}
                    open={open}
                  />
                ))}
              </div>
            </>
          ) : (
            <>
              {["DOCTOR_PA", "DOCTOR", "RECEPTIONIST", "CALL_CENTRE"].includes(
                role,
              ) && <BookingSummary {...{ user, model, filters, change }} />}
              <Content
                {...{ model, open, def, section, tab, nav, user, change }}
              />
              {model.admin && section === "Overview" && (
                <BookingSummary {...{ user, model, filters, change }} />
              )}
            </>
          )}
          <Details detail={detail} close={() => show(null)} />
        </>
      ) : state.request === request && error ? (
        <Alert>
          <AlertTitle>Dashboard unavailable</AlertTitle>
          <AlertDescription>
            {error}
            <Button onClick={retry}>Retry</Button>
            <Button variant="outline" onClick={() => set({ range: "Today" })}>
              Clear filters
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <div className="stack" aria-label="Loading dashboard">
          {["h-24", "h-48", "h-72", "h-64"].map((c) => (
            <Skeleton key={c} className={c} />
          ))}
        </div>
      )}
    </div>
  );
}
function Content({ model, open, def, section, tab, nav, user, change }) {
  const { config, rows, profile, preview, portal } = model;
  const sources = model.admin ? sections[section] : config.sources;
  const overview = model.admin && section === "Overview";
  const graphs = sources
    .flatMap((k) => charts[k] || [])
    .filter((c) => c.slice(3).every((spec) => rows[spec.split(":")[0]]));
  const ChartGroup = model.role === "DOCTOR" ? "details" : "div";
  const actions = model.admin ? adminActions : config.actions;
  const feeds = overview
    ? ["criticalAlerts"]
    : ["criticalAlerts", "recentActivities"];
  const target = useContext(PreviewSidebar);
  function inspect(title, p) {
    const targets = [
      [/booking|appointment|doctor schedule/i, "appointments"],
      [/bill|deposit|refund|invoice/i, "invoices"],
      [/payment|receipt|bank/i, "payments"],
      [/report|lab/i, "labResults"],
      [/prescri|dispens/i, "prescriptions"],
      [/integration|backup|health/i, "systemHealth"],
      [/account|user|role/i, "accounts"],
      [/session/i, "sessions"],
      [/audit/i, "auditEvents"],
      [/stock|medicin/i, "medicines"],
      [/inventor/i, "inventory"],
      [/purchas|receipt|transfer/i, "purchaseOrders"],
      [/surg|theatre|schedule/i, "surgeries"],
      [/vital|nursing|handover|medication/i, "nursingTasks"],
      [/admission|discharge|assigned/i, "admissions"],
      [/report|lab/i, "labOrders"],
      [/consultation|worklist/i, "encounters"],
      [/imaging/i, "imagingOrders"],
    ];
    const source =
      targets.find(([pattern, key]) => rows[key] && pattern.test(title))?.[1] ||
      config.sources.find((x) =>
        x.toLowerCase().includes(p.split(".")[0].slice(0, 4)),
      ) ||
      config.sources[0];
    open(title + " · " + human(source), rows[source]);
  }
  return (
    <>
      {model.role === "DOCTOR" && !preview && (
        <nav aria-label="Doctor shortcuts" className="flex flex-wrap gap-2">
          {[
            [4, "My appointments"],
            [3, "My patients"],
            [5, "Consultations"],
            [10, "Lab reports"],
            [12, "Prescriptions"],
          ].map(([id, label]) => (
            <Button key={id} asChild variant={id === 4 ? "default" : "outline"}>
              <Link to={"/work/" + id}>{label}</Link>
            </Button>
          ))}
        </nav>
      )}

      {preview &&
        target &&
        createPortal(
          <div className="grid gap-1">
            <small className="p-2 text-muted-foreground">
              {def.name} · Read only
            </small>
            {def.nav.map((n) => (
              <Button
                variant="ghost"
                className="justify-start whitespace-normal h-auto py-3 text-left"
                key={n.title}
                onClick={() => inspect(n.title, n.permission)}
              >
                {n.title}
              </Button>
            ))}
          </div>,
          target,
        )}
      {preview && !target && (
        <div className="filters">
          <strong>Navigation preview</strong>
          {def.nav.map((n) => (
            <Button
              variant="ghost"
              size="sm"
              key={n.title}
              onClick={() => inspect(n.title, n.permission)}
            >
              {n.title}
            </Button>
          ))}
        </div>
      )}
      {portal && (
        <Panel>
          <h2>
            {profile.name} · {profile.patient}
          </h2>
          <p>
            {profile.relationship} · Consent {profile.consent} ·{" "}
            {profile.preferences}
          </p>
          {rows.appointments
            .filter((a) => a.status === "Confirmed")
            .slice(0, 1)
            .map((a) => (
              <Button
                variant="outline"
                key={a.id}
                onClick={() => open("Upcoming appointment", [a])}
              >
                {a.doctor} · {a.date} · {a.time}
              </Button>
            ))}
          {rows.labResults.slice(0, 3).map((a) => (
            <Button
              variant="outline"
              key={a.id}
              onClick={() => open("Released report", [a])}
            >
              {a.test} · {a.date}
            </Button>
          ))}
        </Panel>
      )}
      <div className="section-row">
        {model.admin && (
          <>
            <div className="section-select">
              <Pick
                options={Object.keys(sections)}
                value={section}
                onChange={tab}
              />
            </div>
            <div className="section-tabs">
              {Object.keys(sections).map((x) => (
                <Button
                  key={x}
                  variant={x === section ? "default" : "ghost"}
                  onClick={() => tab(x)}
                >
                  {x}
                </Button>
              ))}
            </div>
          </>
        )}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" className="quick-button">
              <Zap />
              <span>Quick access</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="grid gap-1 max-h-[65vh] overflow-auto"
          >
            {actions.map(([title, p, destination]) => {
              const target = nav.find(
                (n) =>
                  n.permission === p &&
                  (!destination || n.title === destination),
              );
              if (preview)
                return (
                  <Button
                    key={title}
                    variant="outline"
                    size="sm"
                    onClick={() => inspect(title, p)}
                  >
                    {title}
                    <Eye />
                  </Button>
                );
              if (p === "appointments.create" && def.id === "DOCTOR_PA")
                return (
                  <Button key={title} asChild variant="outline">
                    <Link to="/booking">{title}</Link>
                  </Button>
                );
              if (target)
                return (
                  <Button key={title} variant="outline" size="sm" asChild>
                    <Link to={target.path}>
                      {title}
                      <ArrowUpRight />
                    </Link>
                  </Button>
                );
              if (rows[p.split(":")[0]])
                return (
                  <Button
                    key={title}
                    variant="outline"
                    size="sm"
                    onClick={() => open(title, select(rows, p).records)}
                  >
                    {title}
                  </Button>
                );
              return null;
            })}
          </PopoverContent>
        </Popover>
      </div>
      {overview ? (
        <Overview model={model} open={open} tab={tab} change={change}>
          {labAccess(user) && (
            <Suspense fallback={null}>
              <LabShortcut user={user} card />
              <AccountSummary user={user} />
            </Suspense>
          )}
        </Overview>
      ) : (
        <>
          <KPIs model={model} open={open} />
          {!preview && ["DOCTOR", "RECEPTIONIST"].includes(model.role) && (
            <Suspense fallback={null}>
              <AccountSummary user={user} />
            </Suspense>
          )}
          <ChartGroup>
            {model.role === "DOCTOR" && (
              <summary className="cursor-pointer py-3 text-sm font-medium">
                View trends and charts
              </summary>
            )}
            <div className="grid gap-4 xl:grid-cols-2 min-w-0">
              {graphs.map((g) => (
                <ChartCard
                  definition={g}
                  key={g[0]}
                  model={model}
                  open={open}
                />
              ))}
            </div>
          </ChartGroup>
          {rows.beds && sources.includes("beds") && (
            <Beds rows={rows.beds} open={open} />
          )}
        </>
      )}
      {(overview || !model.admin || section === "Alerts") && (
        <div
          className={
            overview ? "grid grid-cols-1" : "grid gap-4 xl:grid-cols-2"
          }
        >
          {feeds.map((source) => (
            <Feed
              key={source}
              source={source}
              model={model}
              open={open}
              owner={user.id}
            />
          ))}
        </div>
      )}
      {portal && (
        <Feed
          source="notifications"
          model={model}
          open={open}
          owner={user.id}
        />
      )}
      {(overview ? [] : sources)
        .filter((k) => !feeds.includes(k))
        .map((k) => (
          <Summary key={k} source={k} model={model} open={open} />
        ))}
    </>
  );
}
