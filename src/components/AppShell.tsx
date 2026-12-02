"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useLocale, type Lang } from "@/lib/i18n";
import { NAV_SECTIONS } from "@/lib/api/entities";

export function AppShell({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useLocale();
  const { session, signOut } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const email = session?.user?.email ?? "";

  const nav = (
    <nav className="flex flex-col gap-5 p-4">
      <Link
        href="/dashboard"
        onClick={() => setOpen(false)}
        className={
          "rounded-button px-3 py-2 text-label font-semibold transition " +
          (pathname === "/dashboard"
            ? "bg-brand-900 text-white"
            : "text-brand-900 hover:bg-brand-200/50")
        }
      >
        {t.nav.dashboard}
      </Link>

      {NAV_SECTIONS.map((section) => (
        <div key={section.labelKey}>
          <div className="px-3 pt-1 pb-1 text-caption font-bold tracking-wider text-slate-brand uppercase">
            {t.nav[section.labelKey]}
          </div>
          <div className="flex flex-col">
            {section.slugs.map((slug) => {
              const href = "/dashboard/" + slug;
              const active = pathname === href;
              return (
                <Link
                  key={slug}
                  href={href}
                  onClick={() => setOpen(false)}
                  className={
                    "rounded-button px-3 py-2 text-label transition " +
                    (active
                      ? "bg-brand-700 text-white"
                      : "text-brand-900 hover:bg-brand-200/50")
                  }
                >
                  {t.entities[slug as keyof typeof t.entities] ?? slug}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-dvh">
      {/* Sidebar escritorio */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-brand-200 bg-white lg:flex">
        <div className="px-6 py-5 text-title font-extrabold text-brand-900">
          ALIQUO
        </div>
        <div className="flex-1 overflow-y-auto">{nav}</div>
        <div className="truncate border-t border-brand-200 px-4 py-3 text-caption text-slate-brand">
          {email}
        </div>
      </aside>

      {/* Drawer movil */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-brand-900/40"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute top-0 left-0 h-dvh w-64 bg-white shadow-xl">
            <div className="flex items-center justify-between px-6 py-5">
              <span className="text-title font-extrabold text-brand-900">
                ALIQUO
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.common.close}
                className="rounded-button p-2 text-slate-brand hover:bg-surface"
              >
                ✕
              </button>
            </div>
            <div className="overflow-y-auto">{nav}</div>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-brand-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label={t.nav.menu}
              className="rounded-button p-2 text-brand-900 hover:bg-surface lg:hidden"
            >
              ☰
            </button>
            <span className="text-label font-bold text-brand-900 lg:hidden">
              ALIQUO
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div
              className="flex items-center gap-1 rounded-button bg-surface p-1"
              role="group"
              aria-label={t.nav.language}
            >
              {(["es", "en"] as Lang[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  aria-pressed={lang === code}
                  className={
                    "rounded-button px-2.5 py-1 text-caption font-semibold uppercase transition " +
                    (lang === code
                      ? "bg-brand-900 text-white"
                      : "text-slate-brand")
                  }
                >
                  {code}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => signOut()}
              className="rounded-button border border-brand-200 bg-white px-3 py-2 text-label font-semibold text-brand-900 transition hover:border-brand-500"
            >
              {t.auth.signOut}
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
