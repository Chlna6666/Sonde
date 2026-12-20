import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { BootScreen, Shell } from "./components/shell/Shell";
import { ToastProvider } from "./components/ui/Toast";
import { SESSION_EXPIRED_EVENT, api, setCsrfToken } from "./lib/api";
import type { CurrentUser } from "./lib/apiTypes";

const SetupPage = lazy(() => import("./pages/SetupPage").then((m) => ({ default: m.SetupPage })));
const LoginPage = lazy(() => import("./pages/LoginPage").then((m) => ({ default: m.LoginPage })));
const OverviewPage = lazy(() => import("./pages/OverviewPage").then((m) => ({ default: m.OverviewPage })));
const ApplicationsPage = lazy(() => import("./pages/ApplicationsPage").then((m) => ({ default: m.ApplicationsPage })));
const ApplicationDetailPage = lazy(() =>
  import("./pages/ApplicationDetailPage").then((m) => ({ default: m.ApplicationDetailPage })),
);
const DevicesPage = lazy(() => import("./pages/DevicesPage").then((m) => ({ default: m.DevicesPage })));
const ExplorerPage = lazy(() => import("./pages/ExplorerPage").then((m) => ({ default: m.ExplorerPage })));
const AlertsPage = lazy(() => import("./pages/AlertsPage").then((m) => ({ default: m.AlertsPage })));
const MigrationPage = lazy(() => import("./pages/MigrationPage").then((m) => ({ default: m.MigrationPage })));
const AccessPage = lazy(() => import("./pages/AccessPage").then((m) => ({ default: m.AccessPage })));
const BackupPage = lazy(() => import("./pages/BackupPage").then((m) => ({ default: m.BackupPage })));
const SettingsPage = lazy(() => import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage })));
const PublicAppPage = lazy(() => import("./pages/PublicAppPage").then((m) => ({ default: m.PublicAppPage })));

export function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </ToastProvider>
  );
}

export interface LocationState {
  from?: { pathname: string; search: string };
  reason?: "expired";
}

function AppRoutes() {
  const [ready, setReady] = useState(false);
  const [installed, setInstalled] = useState<boolean | null>(null);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const locationRef = useRef(location);
  locationRef.current = location;

  // Nothing renders until both checks have settled: deciding "installed" before the session is
  // known would bounce a signed-in visitor off a deep link (or a refresh) to the overview.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { installed: ready } = await api<{ installed: boolean }>("/api/v1/setup/status");
        let current: CurrentUser | null = null;
        if (ready) {
          try {
            current = await api<CurrentUser>("/api/v1/auth/me");
          } catch {
            // Not signed in: the sign-in route takes over.
          }
        }
        if (!active) return;
        setInstalled(ready);
        setUser(current);
        if (current) setCsrfToken(current.csrfToken);
      } catch {
        // The API is unreachable; sign-in will surface that when it is tried.
        if (active) setInstalled(true);
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // An expired session returns to sign-in instead of leaving a console that only errors.
  useEffect(() => {
    if (!user) return;
    const onExpired = () => {
      setCsrfToken("");
      setUser(null);
      navigate("/login", { replace: true, state: { from: locationRef.current, reason: "expired" } satisfies LocationState });
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [user, navigate]);

  if (!ready) return <BootScreen />;

  return (
    <Suspense fallback={<BootScreen />}>
      <Routes>
        <Route path="/p/:slug" element={<PublicAppPage />} />
        <Route
          path="/setup"
          element={
            installed ? (
              <Navigate to={user ? "/" : "/login"} replace />
            ) : (
              <SetupPage
                onComplete={() => {
                  setInstalled(true);
                  navigate("/login", { replace: true });
                }}
              />
            )
          }
        />
        <Route
          path="/login"
          element={
            !installed ? (
              <Navigate to="/setup" replace />
            ) : user ? (
              <Navigate to="/" replace />
            ) : (
              <LoginPage
                onLogin={(current) => {
                  setCsrfToken(current.csrfToken);
                  setUser(current);
                  navigate("/");
                }}
              />
            )
          }
        />
        <Route
          element={
            !installed ? (
              <Navigate to="/setup" replace />
            ) : !user ? (
              <Navigate to="/login" replace state={{ from: location } satisfies LocationState} />
            ) : (
              <Shell user={user} onLogout={() => setUser(null)} />
            )
          }
        >
          <Route index element={<OverviewPage />} />
          <Route path="applications" element={<ApplicationsPage />} />
          <Route path="applications/:applicationId" element={<ApplicationDetailPage />} />
          <Route path="devices" element={<DevicesPage />} />
          <Route path="explorer" element={<ExplorerPage />} />
          <Route path="logs" element={<ExplorerPage initialKind="logs" />} />
          <Route path="alerts" element={<AlertsPage />} />
          <Route path="migration" element={<MigrationPage />} />
          <Route path="access" element={<AccessPage />} />
          <Route path="backup" element={<BackupPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
