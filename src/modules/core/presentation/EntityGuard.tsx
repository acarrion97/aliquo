"use client";

import type { ReactNode } from "react";
import { useAuth } from "@/modules/core/application/auth-context";
import { ScreenState } from "@/shared/ui/ScreenState";
import { useLocale } from "@/lib/i18n";

/**
 * Bloquea pantallas CRUD cuyo modulo no corresponde al rol activo (§04).
 * Se evaluta antes de montar la vista: no se piden datos sin permiso.
 * El backend debe autorizar igualmente (defensa en profundidad).
 */
export function EntityGuard({
  slug,
  children,
}: {
  slug: string;
  children: ReactNode;
}) {
  const { can, loading } = useAuth();
  const { t } = useLocale();

  if (loading) return <ScreenState variant="loading" message={t.common.loading} />;

  if (!can(slug)) {
    return (
      <ScreenState
        variant="forbidden"
        title={t.states.forbidden}
        message={t.states.forbiddenBody}
      />
    );
  }

  return <>{children}</>;
}
