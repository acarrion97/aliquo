"use client";

import type { ReactNode } from "react";
import { QueryProvider } from "@/infrastructure/query/client";
import { ToastProvider } from "@/shared/ui/Toast";
import { LocaleProvider } from "@/lib/i18n";
import { AuthProvider } from "@/modules/core/application/auth-context";

/**
 * Composicion de providers globales. Orden importante:
 * Query > Toast > Locale > Auth (AuthProvider usa Toast y Locale).
 */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <ToastProvider>
        <LocaleProvider>
          <AuthProvider>{children}</AuthProvider>
        </LocaleProvider>
      </ToastProvider>
    </QueryProvider>
  );
}
