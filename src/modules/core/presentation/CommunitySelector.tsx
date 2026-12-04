"use client";

import { useAuth } from "@/modules/core/application/auth-context";
import { useLocale } from "@/lib/i18n";
import { Select } from "@/shared/ui/Select";

/**
 * Selector de la comunidad activa. El rol mostrado/activo depende de la
 * membresia vigente de esta comunidad (seccion "Relaciones y autorizacion").
 */
export function CommunitySelector({ className }: { className?: string }) {
  const { communities, activeCommunity, setActiveCommunity } = useAuth();
  const { t } = useLocale();

  if (communities.length === 0) return null;

  return (
    <Select
      aria-label={t.nav.community}
      value={String(activeCommunity?.comunidad_id ?? "")}
      onChange={(event) => setActiveCommunity(Number(event.target.value))}
      options={communities.map((community) => ({
        value: String(community.comunidad_id),
        label: community.nombre,
      }))}
      className={className}
    />
  );
}
