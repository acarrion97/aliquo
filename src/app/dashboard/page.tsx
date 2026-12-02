"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/lib/i18n";
import { api, ApiError } from "@/lib/api/client";
import { NAV_SECTIONS } from "@/lib/api/entities";
import { Spinner } from "@/components/ui/Spinner";

const COUNTED = [
  "empresas",
  "comunidades",
  "personas",
  "unidades",
  "usuarios",
] as const;

export default function DashboardPage() {
  const { session } = useAuth();
  const { t } = useLocale();
  const [counts, setCounts] = useState<Record<string, number | null> | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = session?.access_token ?? null;
    let alive = true;

    (async () => {
      try {
        const entries = await Promise.all(
          COUNTED.map(async (slug) => {
            try {
              const rows = await api.list(slug, token);
              return [slug, rows.length] as const;
            } catch {
              return [slug, null] as const;
            }
          })
        );
        if (!alive) return;
        const map = Object.fromEntries(entries);
        setCounts(map);
        if (Object.values(map).every((v) => v === null)) {
          setError(t.dashboard.connectionError);
        }
      } catch (e) {
        if (!alive) return;
        setError(
          e instanceof ApiError ? e.message : t.dashboard.connectionError
        );
      }
    })();

    return () => {
      alive = false;
    };
  }, [session, t]);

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
                {t.landing.tagline}
              </span>
              <h1 className="mt-3 text-display font-extrabold text-white drop-shadow-sm">
                {t.dashboard.title}
              </h1>
              <p className="mt-1.5 text-body text-brand-200/95">
                {t.dashboard.subtitle}
                {session?.user?.email ? " · " + session.user.email : ""}
              </p>
            </div>

            <Link
              href="/dashboard/comunidades"
              className="inline-flex w-fit items-center gap-2 rounded-button bg-brand-500 px-5 py-2.5 text-label font-bold text-brand-900 shadow-md transition hover:bg-brand-200"
            >
              {t.entities.comunidades} →
            </Link>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="rounded-card border border-amber-300 bg-amber-50/95 px-4 py-3 text-label text-amber-900 backdrop-blur-sm"
          >
            {error}
          </div>
        )}

        {!counts && !error && (
          <div className="flex items-center justify-center rounded-card bg-white/80 py-20 backdrop-blur-sm">
            <Spinner />
          </div>
        )}

        {counts && (
          <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {COUNTED.map((slug) => (
              <Link
                key={slug}
                href={"/dashboard/" + slug}
                className="rounded-card border border-white/80 bg-white/90 p-5 shadow-sm backdrop-blur-md transition hover:border-brand-500 hover:bg-white hover:shadow-md"
              >
                <div className="text-title font-extrabold text-brand-900">
                  {counts[slug] === null ? "—" : counts[slug]}
                </div>
                <div className="mt-1 text-label text-slate-brand">
                  {t.entities[slug]}
                </div>
                <div className="mt-2 text-caption text-slate-brand/70">
                  {t.dashboard.records}
                </div>
              </Link>
            ))}
          </section>
        )}

        <section>
          <h2 className="text-title font-bold text-brand-900">
            {t.dashboard.sectionsTitle}
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {NAV_SECTIONS.map((section) => (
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
        </section>
      </div>
    </>
  );
}
