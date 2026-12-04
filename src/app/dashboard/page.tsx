"use client";

import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/modules/core/application/auth-context";
import { useLocale } from "@/lib/i18n";
import { api } from "@/infrastructure/api/client";
import { visibleSections } from "@/modules/core/application/permissions";
import { ScreenState } from "@/shared/ui/ScreenState";
import { Alert } from "@/shared/ui/Alert";
import { Skeleton } from "@/shared/ui/Skeleton";

const COUNTED = [
  "empresas",
  "comunidades",
  "personas",
  "unidades",
  "usuarios",
] as const;

export default function DashboardPage() {
  const { session, role, roleLabel, activeCommunity, communities, can } =
    useAuth();
  const { t } = useLocale();

  const visibleCounted = COUNTED.filter((slug) => can(slug));
  const sections = visibleSections(role);
  const noMembership =
    communities.length === 0 && role === "desconocido";

  const counts = useQuery({
    queryKey: ["dashboard-counts", role],
    enabled: !!session && visibleCounted.length > 0,
    queryFn: async () => {
      const entries = await Promise.all(
        visibleCounted.map(async (slug) => {
          try {
            const rows = await api.list(slug, session?.access_token ?? null);
            return [slug, rows.length] as const;
          } catch {
            return [slug, null] as const;
          }
        })
      );
      return Object.fromEntries(entries) as Record<string, number | null>;
    },
  });

  const allFailed =
    counts.data !== undefined &&
    Object.values(counts.data).every((value) => value === null);

  return (
    <>
      {/* Fondo atmosferico de la urbanizacion para la vista principal */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden lg:left-64"
      >
        <Image
          src="/images/urbanizacion-bg.jpg"
          alt=""
          fill
          sizes="100vw"
          className="scale-105 object-cover object-center opacity-30 blur-[2px]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-surface/65 via-surface/80 to-surface/95" />
      </div>

      <div className="relative z-10 flex flex-col gap-8">
        <header className="relative overflow-hidden rounded-card border border-brand-200/40 bg-brand-900 shadow-lg">
          <Image
            src="/images/urbanizacion-bg.jpg"
            alt=""
            fill
            priority
            sizes="(min-width: 1024px) 1152px, 100vw"
            className="object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-brand-900/95 via-brand-900/75 to-brand-900/20"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-brand-900/80 via-transparent to-transparent sm:hidden"
          />

          <div className="relative z-10 flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-end sm:p-8 lg:min-h-[240px]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-brand-500/40 bg-brand-900/60 px-3.5 py-1 text-caption font-semibold text-brand-200 backdrop-blur-sm">
                <span className="h-2 w-2 rounded-full bg-brand-500" />
                {activeCommunity
                  ? activeCommunity.nombre
                  : t.nav.noCommunity}
              </span>
              <h1 className="mt-3 text-display font-extrabold text-white drop-shadow-sm">
                {t.dashboard.title}
              </h1>
              <p className="mt-1.5 text-body text-brand-200/95">
                {roleLabel}
                {session?.user?.email ? " · " + session.user.email : ""}
              </p>
            </div>

            {sections.length > 0 && sections[0].slugs[0] && (
              <Link
                href={"/dashboard/" + sections[0].slugs[0]}
                className="inline-flex w-fit items-center gap-2 rounded-button bg-brand-500 px-5 py-2.5 text-label font-bold text-brand-900 shadow-md transition hover:bg-brand-200"
              >
                {t.entities[sections[0].slugs[0] as keyof typeof t.entities] ??
                  sections[0].slugs[0]}{" "}
                →
              </Link>
            )}
          </div>
        </header>

        {counts.isError && (
          <Alert tone="warning" title={t.states.offline}>
            {t.dashboard.connectionError}
          </Alert>
        )}
        {allFailed && !counts.isFetching && (
          <Alert tone="warning" title={t.states.offline}>
            {t.dashboard.connectionError}
          </Alert>
        )}

        {noMembership && (
          <ScreenState
            variant="no-membership"
            title={t.states.noMembership}
            message={t.states.noMembershipBody}
          />
        )}

        {!noMembership && counts.isPending && visibleCounted.length > 0 && (
          <section
            aria-busy="true"
            aria-label={t.common.loading}
            className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5"
          >
            {visibleCounted.map((slug) => (
              <div
                key={slug}
                className="rounded-card border border-white/80 bg-white/90 p-5 shadow-sm backdrop-blur-md"
              >
                <Skeleton className="h-8 w-16" />
                <Skeleton className="mt-2 h-4 w-24" />
              </div>
            ))}
          </section>
        )}

        {!noMembership && counts.data && !allFailed && (
          <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {visibleCounted.map((slug) => (
              <Link
                key={slug}
                href={"/dashboard/" + slug}
                className="rounded-card border border-white/80 bg-white/90 p-5 shadow-sm backdrop-blur-md transition hover:border-brand-500 hover:bg-white hover:shadow-md"
              >
                <div className="text-title font-extrabold text-brand-900">
                  {counts.data[slug] === null ? "—" : counts.data[slug]}
                </div>
                <div className="mt-1 text-label text-slate-brand">
                  {t.entities[slug as keyof typeof t.entities] ?? slug}
                </div>
                <div className="mt-2 text-caption text-slate-brand/70">
                  {t.dashboard.records}
                </div>
              </Link>
            ))}
          </section>
        )}

        {!noMembership && (
          <section>
            <h2 className="text-title font-bold text-brand-900">
              {t.dashboard.sectionsTitle}
            </h2>
            {sections.length === 0 ? (
              <div className="mt-4">
                <ScreenState
                  variant="pending"
                  title={t.states.pending}
                  message={t.nav.pendingModules}
                />
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {sections.map((section) => (
                  <div
                    key={section.labelKey}
                    className="rounded-card border border-white/80 bg-white/90 p-5 shadow-sm backdrop-blur-md"
                  >
                    <h3 className="text-label font-bold tracking-wide text-brand-700 uppercase">
                      {t.nav[section.labelKey]}
                    </h3>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {section.slugs.map((slug) => (
                        <Link
                          key={slug}
                          href={"/dashboard/" + slug}
                          className="rounded-button bg-surface px-3 py-2 text-label font-medium text-brand-900 transition hover:bg-brand-200"
                        >
                          {t.entities[slug as keyof typeof t.entities] ?? slug}
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </>
  );
}
