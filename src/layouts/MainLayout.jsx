import { services } from "@/modules/dashboard/clinicalServices";
import { Siren, FlaskConical, Pill } from "lucide-react";
import { PreviewSidebar } from "./preview";
import { modulesFor, names, match } from "@/modules/operations/flows";
import { WorkspaceEntries } from "@/modules/operations/Context";
import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  Bell,
  Search,
  Building2,
  ChevronDown,
  LayoutDashboard,
  CalendarDays,
  UsersRound,
  ClipboardList,
  BedDouble,
  Hospital,
  Network,
  ContactRound,
  ArrowUpRight,
  ChartColumn,
  Stethoscope,
  FileText,
  ShieldCheck,
  Settings,
  Activity,
} from "lucide-react";
import {
  Sidebar,
  SidebarProvider,
  SidebarInset,
  SidebarHeader,
  SidebarFooter,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandItem,
  CommandEmpty,
} from "@/components/ui/command";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbSeparator,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Brand, ConfirmDialog, Theme, Pick } from "@/components/common";
import { useAuth, selectNav, run } from "@/app/store";
import { hasAnyPermission } from "@/utils/authorization";
import { can, pharmacy } from "../modules/billing/access.js";
import { labAccess } from "@/modules/laboratory/access";
function AppSidebar({ items, mount }) {
  const { user } = useAuth();
  const { setOpenMobile, state } = useSidebar();
  function list(entries) {
    return (
      <SidebarMenu>
        {entries.map(({ path, title }, i) => {
          const Icon =
            {
              Dashboard: LayoutDashboard,
              Emergency: Siren,
              Laboratory: FlaskConical,
              "Lab workflow": FlaskConical,
              "Pharmacy stock": Pill,
              Patients: UsersRound,
              Appointments: CalendarDays,
              "Hospital Operations": Hospital,
              "Admission & Beds": BedDouble,
              Departments: Network,
              "Staff Management": ContactRound,
              "Reports & Analytics": ChartColumn,
              Administration: Settings,
              Audit: ShieldCheck,
            }[title] ||
            [
              LayoutDashboard,
              UsersRound,
              CalendarDays,
              Stethoscope,
              ClipboardList,
              Activity,
              ChartColumn,
              FileText,
              Settings,
              ShieldCheck,
            ][i % 10];
          return (
            <SidebarMenuItem key={path}>
              <SidebarMenuButton asChild tooltip={title} className="h-10">
                <NavLink to={path} onClick={() => setOpenMobile(false)}>
                  <Icon />
                  <span>{title}</span>
                </NavLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    );
  }
  return (
    <Sidebar collapsible="icon" className="hospital-nav">
      <SidebarHeader className="h-16 justify-center px-3">
        {state === "expanded" ? <Brand /> : <Activity />}
      </SidebarHeader>
      <SidebarContent className="px-2.5">
        <div ref={mount} className="peer empty:hidden" />
        <div className="hidden peer-empty:block">
          {state === "expanded" && (
            <small className="px-3 pt-3 pb-1 tracking-widest text-[10px] text-muted-foreground font-semibold">
              WORKSPACE
            </small>
          )}
          {list(items.filter((x) => !x.admin))}
          {items.some((x) => x.admin) && (
            <details open>
              <summary className="flex items-center gap-2 px-2 py-3">
                <ShieldCheck size={16} />
                {state === "expanded" && (
                  <>
                    Identity & access
                    <ChevronDown size={15} />
                  </>
                )}
              </summary>
              {list(items.filter((x) => x.admin))}
            </details>
          )}
        </div>
      </SidebarContent>
      <SidebarFooter>
        <NavLink
          to="/profile"
          onClick={() => setOpenMobile(false)}
          className="account-tile"
          title="My profile"
        >
          <Avatar>
            <AvatarFallback>
              {user.name
                .split(" ")
                .map((n) => n[0])
                .slice(-2)}
            </AvatarFallback>
          </Avatar>
          {state === "expanded" && (
            <>
              <span className="min-w-0">
                <b>{user.name}</b>
                <small className="block truncate">
                  {user.roleNames.join(", ")}
                </small>
              </span>
              <ArrowUpRight size={15} />
            </>
          )}
        </NavLink>
      </SidebarFooter>
    </Sidebar>
  );
}
function AppHeader({ items, portal }) {
  const { user: u } = useAuth(),
    go = useNavigate(),
    [dialog, set] = useState(""),
    { pathname } = useLocation();
  const title =
    items.find((x) => x.path === pathname)?.title ||
    pathname.split("/").pop().replaceAll("-", " ");
  return (
    <>
      <header className="hospital-header">
        {portal ? <Brand /> : <SidebarTrigger />}
        <div className="hidden lg:block">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>{u.departments.join(", ")}</BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbPage className="capitalize">{title}</BreadcrumbPage>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
        <Button
          variant="ghost"
          className="search-command"
          aria-label="Search workspace"
          onClick={() => set("search")}
        >
          <Search />
          <span className="hidden lg:inline">Search workspace</span>
        </Button>

        <Button
          variant="ghost"
          className="facility-button"
          onClick={() => go("/select-facility")}
        >
          <Building2 />
          <span className="truncate">{u.facility.split(" ·")[0]}</span>
          <ChevronDown />
        </Button>
        <div className="flex items-center gap-1">
          <Theme />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Notifications">
                <Bell />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>Notifications</DropdownMenuLabel>
              {u.notifications && <WorkspaceEntries user={u} alerts />}
              <DropdownMenuItem>
                {u.notifications
                  ? "Signed in at " + new Date(u.last).toLocaleTimeString()
                  : "Notifications paused"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2 text-left">
              <Avatar>
                <AvatarFallback className="bg-accent text-accent-foreground">
                  {u.name
                    .split(" ")
                    .map((x) => x[0])
                    .slice(-2)}
                </AvatarFallback>
              </Avatar>
              <div className="hidden xl:block">
                <b>{u.name}</b>
                <p className="text-xs">{u.roleNames.join(", ")}</p>
              </div>
              <ChevronDown size={14} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>
                {u.name} · {u.roleNames.join(", ")}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => go("/profile")}>
                My profile
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => go("/settings/change-password")}>
                Change password
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => run("expire")}>
                Expire session (demo)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => set("logout")}>
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <CommandDialog open={dialog === "search"} onOpenChange={() => set("")}>
        <CommandInput placeholder="Find a page or patient" />
        <CommandList>
          <CommandEmpty>No results</CommandEmpty>
          {items.map((x) => (
            <CommandItem
              key={x.path}
              value={x.title + x.path}
              onSelect={() => {
                set("");
                go(x.path);
              }}
            >
              {x.title}
            </CommandItem>
          ))}
          {dialog === "search" && (
            <WorkspaceEntries user={u} close={() => set("")} />
          )}
        </CommandList>
      </CommandDialog>
      {dialog === "logout" && (
        <ConfirmDialog
          title="Log out of this workspace?"
          onClose={() => set("")}
          onConfirm={() => run("logout", [], () => go("/login"))}
        />
      )}
    </>
  );
}
export default function MainLayout() {
  const { user } = useAuth(),
    nav = useSelector(selectNav),
    [dependent, set] = useState(""),
    [target, mount] = useState(null);
  const portal = hasAnyPermission(user, [
    "patientPortal.self.read",
    "patientPortal.dependent.read",
  ]);
  const items = [
    {
      title: portal ? (user.own ? "Home" : "Dependent Overview") : "Dashboard",
      path: "/dashboard",
    },
    {
      title: portal ? "My records" : "Workspaces",
      path: portal ? "/work/18" : "/work",
    },
    ...(can(user, "view") ? [{ title: "Billing", path: "/accounts" }] : []),
    ...(pharmacy(user) ? [{ title: "Pharmacy", path: "/dispensary" }] : []),
    ...(labAccess(user)
      ? [
          {
            title: portal ? "My lab reports" : "Lab workflow",
            path: "/laboratory",
          },
        ]
      : []),
    ...(match(user, "A")
      ? [{ title: "Doctor Management", path: "/doctors" }]
      : []),
    ...(match(user, "AD") && !portal ? services : []),
    ...modulesFor(user)
      .filter(
        (n) =>
          !portal &&
          n !== 18 &&
          !(n === 14 && can(user, "view")) &&
          !(n === 12 && pharmacy(user)),
      )
      .map((n) => ({
        title:
          {
            3: match(user, "Q") ? "Patient Registration" : "Patient Management",
            4: "Booking Management",
            5: "OPD & EMR",
            6: match(user, "AD") ? "Emergency care" : names[6],
            10: match(user, "AD") ? "Lab orders" : names[10],
            16: "Finance & Accounting",
            19: "Reports & Analytics",
            21: "Administration & Settings",
          }[n] || names[n],
        path: "/work/" + n,
      })),
    ...(match(user, "A") ? [{ title: "Revenue", path: "/revenue" }] : []),
    ...(match(user, "Q")
      ? [
          { title: "Doctor schedule", path: "/work/4?view=schedule" },
          { title: "Today's appointments", path: "/work/4?view=today" },
          { title: "Upcoming appointments", path: "/work/4?view=upcoming" },
          { title: "Follow-up appointments", path: "/work/4?view=followup" },
          { title: "My profile", path: "/profile" },
        ]
      : nav.filter(
          (x) =>
            (x.admin ||
              portal ||
              x.permission === "appointments.mine" ||
              !modulesFor(user).length) &&
            x.role !== "LAB_ASSISTANT",
        )),
  ];
  const patient =
    user.own ||
    (user.dependents.includes(dependent) ? dependent : user.dependents[0]);
  const content = (
    <div className="hospital-content mx-auto w-full max-w-[1800px]">
      <PreviewSidebar.Provider value={target}>
        <Outlet context={patient} />
      </PreviewSidebar.Provider>
    </div>
  );
  if (portal)
    return (
      <div className="min-h-screen bg-muted/40">
        <AppHeader portal items={items} />
        <div className="p-5 filters">
          <strong>{user.name} · UHID</strong>
          {user.dependents.length ? (
            <Pick options={user.dependents} value={patient} onChange={set} />
          ) : (
            patient || "No shared record"
          )}
        </div>
        <nav className="portal flex overflow-auto px-5">
          {[...items, { title: "My Profile", path: "/profile" }].map((x) => (
            <NavLink
              className="whitespace-nowrap rounded-lg px-4 py-3"
              key={x.path}
              to={x.path}
            >
              {x.title}
            </NavLink>
          ))}
        </nav>
        {content}
      </div>
    );
  return (
    <SidebarProvider style={{ "--sidebar-width": "clamp(224px,16.5vw,260px)" }}>
      <AppSidebar items={items} mount={mount} />
      <SidebarInset className="min-w-0 bg-background">
        <AppHeader items={items} />
        {content}
      </SidebarInset>
    </SidebarProvider>
  );
}
