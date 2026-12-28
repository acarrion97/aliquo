import { lazy, Suspense, type ReactNode } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AppShell } from "@/modules/core/presentation/AppShell";
import { AuthGate } from "@/modules/core/presentation/AuthGate";
import { Spinner } from "@/shared/ui/Spinner";

const DashboardView = lazy(() => import("@/presentation/pages/DashboardPage"));
const EntityView = lazy(() => import("@/presentation/pages/EntityPage"));
const HomePage = lazy(() => import("@/presentation/pages/HomePage"));
const LoginView = lazy(() => import("@/presentation/pages/LoginPage"));
const QRPassView = lazy(() => import("@/presentation/pages/QRPassPage"));
const GuardAccessView = lazy(() => import("@/presentation/pages/GuardAccessPage"));
const ChannelSettingsView = lazy(() => import("@/presentation/pages/ChannelSettingsPage"));

function PageBoundary({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center">
          <Spinner />
        </main>
      }
    >
      {children}
    </Suspense>
  );
}

function DashboardLayout() {
  return (
    <AuthGate>
      <AppShell>
        <Outlet />
      </AppShell>
    </AuthGate>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<PageBoundary><HomePage /></PageBoundary>} />
        <Route path="/login" element={<PageBoundary><LoginView /></PageBoundary>} />
        <Route path="/qr" element={<PageBoundary><QRPassView /></PageBoundary>} />
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<PageBoundary><DashboardView /></PageBoundary>} />
          <Route path="garita" element={<PageBoundary><GuardAccessView /></PageBoundary>} />
          <Route path="configuracion-canales" element={<PageBoundary><ChannelSettingsView /></PageBoundary>} />
          <Route path=":entity" element={<PageBoundary><EntityView /></PageBoundary>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
