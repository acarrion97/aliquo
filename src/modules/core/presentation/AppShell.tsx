import { useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronDown, LogOut, Menu } from "lucide-react";
import { useAuth } from "@/modules/core/application/auth-context";
import { useLocale, type Lang } from "@/lib/i18n";
import { visibleSections } from "@/modules/core/application/permissions";
import { Drawer } from "@/shared/ui/Drawer";
import { Dropdown, DropdownItem } from "@/shared/ui/Dropdown";
import { Avatar } from "@/shared/ui/Avatar";
import { CommunitySelector } from "@/modules/core/presentation/CommunitySelector";
import { BrandLogo } from "@/shared/ui/BrandLogo";

/**
 * Shell de la aplicacion: sidebar con menu DINAMICO por rol/permisos,
 * selector de comunidad activa y menu de usuario. El contenido de cada
 * seccion se filtra con la matriz de acceso (seccion 04 del documento).
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useLocale();
  const { session, signOut, role, roleLabel, permissions } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  const email = session?.user?.email ?? "";
  const sections = visibleSections(role, permissions);

  const nav = (
    <nav className="flex flex-col gap-5 p-4" aria-label={t.nav.menu}>
      <Link
        to="/dashboard"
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

      {role === "guardia" ? (
        <Link
          to="/dashboard/garita"
          onClick={() => setOpen(false)}
          className={
            "rounded-button px-3 py-2 text-label font-semibold transition " +
            (pathname === "/dashboard/garita"
              ? "bg-brand-900 text-white"
              : "text-brand-900 hover:bg-brand-200/50")
          }
        >
          {t.nav.gatehouse}
        </Link>
      ) : null}

      {sections.map((section) => (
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
                  to={href}
                  onClick={() => setOpen(false)}
                  className={
                    "rounded-button px-3 py-2 text-label transition " +
                    (active
                      ? "bg-brand-700 text-white"
                      : "text-brand-900 hover:bg-brand-200/50")
                  }
                >
                  {slug === "roles"
                    ? t.nav.rolesAndPermissions
                    : t.entities[slug as keyof typeof t.entities] ?? slug}
                </Link>
              );
            })}
          </div>
        </div>
      ))}

      {sections.length === 0 && (
        <p className="rounded-button bg-surface p-3 text-caption leading-relaxed text-slate-brand">
          {t.nav.pendingModules}
        </p>
      )}
    </nav>
  );

  return (
    <div className="flex min-h-dvh">
      {/* Sidebar escritorio */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-brand-200 bg-white lg:flex">
        <Link
          to="/dashboard"
          className="flex items-center px-6 py-5"
        >
          <BrandLogo className="h-auto w-44" />
        </Link>
        <div className="flex-1 overflow-y-auto">{nav}</div>
        <div className="border-t border-brand-200 px-4 py-3">
          <p className="truncate text-caption font-semibold text-brand-900">
            {email}
          </p>
          <p className="truncate text-caption text-slate-brand">{roleLabel}</p>
        </div>
      </aside>

      {/* Drawer movil */}
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="ALIQUO"
        titleContent={<BrandLogo className="h-auto w-36" />}
        side="left"
        className="lg:hidden"
      >
        {nav}
      </Drawer>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-brand-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label={t.nav.menu}
              className="rounded-button p-2 text-brand-900 hover:bg-surface lg:hidden"
            >
              <Menu size={20} aria-hidden="true" />
            </button>
            <BrandLogo className="h-auto w-28 lg:hidden" />
            <div className="hidden sm:block">
              <CommunitySelector />
            </div>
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

            <Dropdown
              label={email}
              trigger={(props) => (
                <button
                  {...props}
                  type="button"
                  className="flex items-center gap-2 rounded-button border border-brand-200 bg-white px-2 py-1.5 transition hover:border-brand-500"
                >
                  <Avatar name={email} size="sm" />
                  <span className="hidden max-w-40 truncate text-label font-semibold text-brand-900 sm:block">
                    {email}
                  </span>
                  <ChevronDown
                    size={14}
                    aria-hidden="true"
                    className="text-slate-brand"
                  />
                </button>
              )}
            >
              <div className="border-b border-brand-200 px-3 py-2">
                <p className="truncate text-label font-semibold text-brand-900">
                  {email}
                </p>
                <p className="text-caption text-slate-brand">{roleLabel}</p>
              </div>
              <DropdownItem onClick={() => void signOut()}>
                <LogOut size={15} aria-hidden="true" />
                {t.auth.signOut}
              </DropdownItem>
            </Dropdown>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
