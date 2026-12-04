import type { ReactNode } from "react";
import { AuthGate } from "@/modules/core/presentation/AuthGate";
import { AppShell } from "@/modules/core/presentation/AppShell";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGate>
      <AppShell>{children}</AppShell>
    </AuthGate>
  );
}
