import { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import {
  useLocation,
  Navigate,
  useNavigate,
  Link,
  Routes,
  Route,
  Outlet,
} from "react-router-dom";
import { ShieldAlert, Clock3, MapPin } from "lucide-react";
import { useAuth, refresh, run, store, usePermission } from "./app/store";
import { api } from "./services/mockApi";
import { links, modules } from "./config/navigation";
import AuthLayout from "./layouts/AuthLayout";
import MainLayout from "./layouts/MainLayout";
import Auth from "./modules/auth/Auth";
import { lazy, Suspense } from "react";
import { Skeleton } from "./components/ui/skeleton";
const Booking = lazy(() => import("./modules/operations/Booking"));
const Doctors = lazy(() => import("./modules/operations/Doctors"));
const PatientDetails = lazy(
  () => import("./modules/operations/PatientDetails"),
);
const Operations = lazy(() => import("./modules/operations/Operations"));
const DoctorSchedule = lazy(() => import("./modules/dashboard/DoctorSchedule"));
const Workspace = lazy(() => import("./modules/dashboard/Workspace"));
const Accounts = lazy(() => import("./modules/billing/Accounts"));
const DoctorPage = lazy(() => import("./modules/billing/Overview"));
const Laboratory = lazy(() => import("./modules/laboratory/Laboratory"));
function Dashboard() {
  const { user } = useAuth();
  if (user.roles.length === 1 && user.roles[0] === "LAB_ASSISTANT")
    return <Navigate to="/laboratory" replace />;
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Workspace />
    </Suspense>
  );
}
import { Profile, Facilities } from "./modules/dashboard/Dashboard";
const Users = lazy(() => import("./modules/users/Users"));
import Roles from "./modules/roles/Roles";
import History from "./modules/audit/History";
import { Button } from "./components/ui/button";
import { ConfirmDialog } from "./components/common";
export function ProtectedRoute() {
  const { user, pending, expired } = useAuth(),
    { pathname } = useLocation();
  useEffect(() => {
    if (expired && !sessionStorage.returnTo) sessionStorage.returnTo = pathname;
  }, [expired, pathname]);
  if (user) return <Outlet />;
  return (
    <Navigate
      replace
      to={
        expired
          ? "/session-expired"
          : pending === "mfa"
            ? "/verify-mfa"
            : pending
              ? "/select-facility"
              : "/login"
      }
    />
  );
}
function Denied() {
  const { pathname } = useLocation();
  useEffect(() => {
    run("deny", [pathname]);
  }, [pathname]);
  return <Navigate replace to="/403" />;
}
export function PermissionRoute({ permission, children }) {
  return usePermission(permission) ? children : <Denied />;
}
function Message({ code }) {
  const go = useNavigate(),
    expired = code === 401,
    Icon = expired ? Clock3 : code === 403 ? ShieldAlert : MapPin;
  return (
    <AuthLayout>
      <Icon className="mb-4 text-primary" size={42} />
      <h1>
        {expired
          ? "Session expired"
          : code === 403
            ? "403 · Access denied"
            : "404 · Page not found"}
      </h1>
      <p className="my-5">
        {expired
          ? "Your session ended. Sign in again to resume your work."
          : code === 403
            ? "Your account does not have the required permission."
            : "We couldn’t find the requested page."}
      </p>
      <Button asChild>
        <Link to={expired ? "/login" : "/dashboard"}>
          {expired ? "Sign in again" : "Go to dashboard"}
        </Link>
      </Button>
      {!expired && (
        <Button variant="ghost" onClick={() => go(-1)}>
          Back
        </Button>
      )}
    </AuthLayout>
  );
}
function SessionWarningDialog() {
  const { session } = useAuth(),
    [warn, set] = useState(false);
  useEffect(() => {
    let last = Date.now();
    function activity() {
      if (Date.now() - last > 30000 && store.getState().auth.session && !warn) {
        last = Date.now();
        api.extend().then(refresh, refresh);
      }
    }
    const i = setInterval(() => {
      const s = store.getState().auth.session;
      if (!s) return;
      const left = Math.min(s.idle, s.expires) - Date.now();
      if (left <= 0) refresh();
      set(left > 0 && left < 60000);
    }, 1000);
    window.addEventListener("storage", refresh);
    window.addEventListener("pointerdown", activity);
    window.addEventListener("keydown", activity);
    return () => {
      clearInterval(i);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("pointerdown", activity);
      window.removeEventListener("keydown", activity);
    };
  }, [warn]);
  return session && warn ? (
    <ConfirmDialog
      title="Continue session?"
      onClose={() => set(false)}
      onConfirm={() => run("extend")}
    >
      Your session ends in less than a minute. Confirm to continue.
    </ConfirmDialog>
  ) : null;
}
export default function App() {
  const { user, pending, session } = useAuth(),
    dark = useSelector((s) => s.preferences.dark);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
  }, [dark]);
  return (
    <>
      <SessionWarningDialog />
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        {["login", "forgot-password", "reset-password", "verify-mfa"].map(
          (path) => (
            <Route
              key={path}
              path={path}
              element={
                user ? (
                  <Navigate to={session.landing || "/dashboard"} replace />
                ) : path === "verify-mfa" && pending !== "mfa" ? (
                  <Navigate
                    to={pending === "facility" ? "/select-facility" : "/login"}
                    replace
                  />
                ) : (
                  <AuthLayout>
                    <Auth key={path} />
                  </AuthLayout>
                )
              }
            />
          ),
        )}
        <Route
          path="select-facility"
          element={
            user || pending === "facility" ? (
              <AuthLayout>
                <Facilities />
              </AuthLayout>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route path="session-expired" element={<Message code={401} />} />
        <Route path="403" element={<Message code={403} />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>
            <Route path="doctor/:section" element={<DoctorDetails />} />
            {["accounts", "dispensary"].map((path) => (
              <Route
                key={path}
                path={path}
                element={
                  <Suspense fallback={<Skeleton className="h-80" />}>
                    <Accounts rx={path === "dispensary"} />
                  </Suspense>
                }
              />
            ))}
            <Route
              path="laboratory"
              element={
                <Suspense fallback={<Skeleton className="h-80" />}>
                  <Laboratory />
                </Suspense>
              }
            />
            <Route
              path="booking"
              element={
                <Suspense fallback={<Skeleton className="h-80" />}>
                  <Booking />
                </Suspense>
              }
            />
            <Route
              path="doctors"
              element={
                <Suspense fallback={<Skeleton className="h-80" />}>
                  <Doctors />
                </Suspense>
              }
            />
            <Route
              path="patients/:uhid"
              element={
                <Suspense fallback={<Skeleton className="h-80" />}>
                  <PatientDetails />
                </Suspense>
              }
            />{" "}
            <Route path="services/:service" element={<Dashboard />} />{" "}
            <Route path="revenue" element={<Dashboard />} />
            <Route path="dashboard/admin" element={<Dashboard />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="profile" element={<Profile />} />
            <Route path="settings/change-password" element={<Auth />} />
            {["work", "work/:module"].map((path) => (
              <Route
                key={path}
                path={path}
                element={
                  <Suspense fallback={<Skeleton className="h-80" />}>
                    <Operations />
                  </Suspense>
                }
              />
            ))}
            {modules
              .filter((m) => m.path.startsWith("/modules"))
              .map((m) => (
                <Route
                  key={m.path}
                  path={m.path}
                  element={
                    <PermissionRoute permission={m.permission}>
                      {m.permission === "appointments.mine" ? (
                        <Suspense fallback={<Skeleton className="h-80" />}>
                          <DoctorSchedule />
                        </Suspense>
                      ) : (
                        <Suspense fallback={<Skeleton className="h-80" />}>
                          <Operations item={m} />
                        </Suspense>
                      )}
                    </PermissionRoute>
                  }
                />
              ))}
            {[
              ...links,
              { path: "/administration/users/new", permission: "users.create" },
              {
                path: "/administration/users/:id/edit",
                permission: "users.update",
              },
              { path: "/administration/users/:id", permission: "users.read" },
            ].map(({ path, permission }) => (
              <Route
                key={path}
                path={path}
                element={
                  <PermissionRoute permission={permission}>
                    {path.includes("/users") ? (
                      <Suspense fallback={<Skeleton className="h-80" />}>
                        <Users key={path} />
                      </Suspense>
                    ) : path.endsWith("roles") ||
                      path.endsWith("permissions") ? (
                      <Roles key={path} />
                    ) : (
                      <History key={path} />
                    )}
                  </PermissionRoute>
                }
              />
            ))}
          </Route>
        </Route>
        <Route path="404" element={<Message code={404} />} />
        <Route path="*" element={<Navigate replace to="/404" />} />
      </Routes>
    </>
  );
}
function DoctorDetails() {
  const { user } = useAuth();
  return user.roles.includes("DOCTOR") ? (
    <Suspense fallback={<Skeleton className="h-80" />}>
      <DoctorPage user={user} key={user.id + user.facility} />
    </Suspense>
  ) : (
    <Navigate to="/403" replace />
  );
}
