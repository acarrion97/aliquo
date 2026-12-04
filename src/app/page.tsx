"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/modules/core/application/auth-context";
import { useLocale } from "@/lib/i18n";
import { Spinner } from "@/shared/ui/Spinner";

export default function Home() {
  const { session, loading } = useAuth();
  const { t, lang, setLang } = useLocale();
  const router = useRouter();

  useEffect(() => {
    if (!loading && session) router.replace("/dashboard");
  }, [loading, session, router]);

  if (loading) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        <Spinner />
      </main>
    );
  }

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-brand-900">
      <Image
        src="/images/urbanizacion-bg.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover object-center"
      />
      {/* Degradado lateral + vertical para contraste nitido sin tapar la urbanizacion */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(100deg, rgba(5, 62, 52, 0.92) 0%, rgba(5, 62, 52, 0.72) 48%, rgba(5, 62, 52, 0.22) 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(5, 62, 52, 0.45) 0%, rgba(5, 62, 52, 0) 30%, rgba(5, 62, 52, 0.85) 100%)",
        }}
      />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-between gap-12 px-6 py-6 sm:px-10 sm:py-8">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="h-3 w-3 rounded-full bg-brand-500 shadow-sm" />
            <span className="font-display text-title font-extrabold tracking-tight text-white">
              ALIQUO
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-button bg-white p-1 shadow-md">
            <button
              type="button"
              onClick={() => setLang("es")}
              className={
                "rounded-button px-3 py-1 text-label font-semibold transition " +
                (lang === "es"
                  ? "bg-brand-900 text-white"
                  : "text-slate-brand hover:text-brand-900")
              }
            >
              ES
            </button>
            <button
              type="button"
              onClick={() => setLang("en")}
              className={
                "rounded-button px-3 py-1 text-label font-semibold transition " +
                (lang === "en"
                  ? "bg-brand-900 text-white"
                  : "text-slate-brand hover:text-brand-900")
              }
            >
              EN
            </button>
          </div>
        </header>

        <section className="my-auto flex max-w-xl flex-col items-start text-left">
          <span
            className="inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-caption font-semibold"
            style={{
              backgroundColor: "rgba(5, 62, 52, 0.78)",
              borderColor: "rgba(162, 236, 209, 0.45)",
              color: "#A2ECD1",
            }}
          >
            {t.landing.tagline}
          </span>

          <h1
            className="mt-5 font-display text-3xl leading-tight font-extrabold sm:text-5xl"
            style={{ color: "#FFFFFF" }}
          >
            {t.landing.title}
          </h1>

          <p
            className="mt-4 max-w-lg text-body leading-relaxed sm:text-lg"
            style={{ color: "#E6F6F0" }}
          >
            {t.landing.subtitle}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-button bg-brand-500 px-6 py-3.5 text-label font-bold text-brand-900 shadow-lg transition hover:bg-brand-200"
            >
              <span>{t.landing.cta}</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </section>

        <section className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {t.landing.features.map((feature) => (
            <div
              key={feature}
              className="flex items-center gap-3 rounded-card border border-brand-200/70 px-5 py-4 shadow-lg"
              style={{ backgroundColor: "rgba(255, 255, 255, 0.94)" }}
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full bg-brand-700"
              />
              <span className="text-label font-semibold text-brand-900">
                {feature}
              </span>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
