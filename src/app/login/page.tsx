"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function LoginPage() {
  const { signIn, signUp } = useAuth();
  const { t, lang, setLang } = useLocale();
  const router = useRouter();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (mode === "signin") {
        await signIn(email, password);
        router.replace("/dashboard");
      } else {
        await signUp(email, password);
        setNotice(t.auth.signedUp);
        setMode("signin");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 py-10">
      <div className="absolute top-4 right-4 flex items-center gap-1 rounded-button bg-white p-1">
        <button
          type="button"
          onClick={() => setLang("es")}
          className={
            "rounded-button px-3 py-1 text-caption font-semibold transition " +
            (lang === "es" ? "bg-brand-900 text-white" : "text-slate-brand")
          }
        >
          ES
        </button>
        <button
          type="button"
          onClick={() => setLang("en")}
          className={
            "rounded-button px-3 py-1 text-caption font-semibold transition " +
            (lang === "en" ? "bg-brand-900 text-white" : "text-slate-brand")
          }
        >
          EN
        </button>
      </div>

      <div className="w-full max-w-md">
        <Link href="/" className="mb-8 block text-center">
          <span className="font-display text-title font-extrabold text-brand-900">
            ALIQUO
          </span>
        </Link>

        <div className="rounded-card border border-brand-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-title font-extrabold text-brand-900">
            {mode === "signin" ? t.auth.signInTitle : t.auth.signUpTitle}
          </h1>
          <p className="mt-1 text-label text-slate-brand">{t.auth.subtitle}</p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-button border border-red-200 bg-red-50 px-4 py-3 text-label text-red-700"
            >
              {error}
            </div>
          )}
          {notice && (
            <div
              role="status"
              className="mt-4 rounded-button border border-brand-200 bg-brand-200/40 px-4 py-3 text-label text-brand-900"
            >
              {notice}
            </div>
          )}

          <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
            <Input
              label={t.auth.email}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
            <Input
              label={t.auth.password}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={
                mode === "signin" ? "current-password" : "new-password"
              }
              minLength={8}
              required
            />
            <Button type="submit" loading={busy} className="mt-2">
              {busy
                ? t.auth.signingIn
                : mode === "signin"
                  ? t.auth.enter
                  : t.auth.signUp}
            </Button>
          </form>

          <button
            type="button"
            onClick={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setError(null);
              setNotice(null);
            }}
            className="mt-6 w-full text-label text-brand-700 hover:underline"
          >
            {mode === "signin" ? t.auth.noAccount : t.auth.haveAccount}
          </button>
        </div>

        <p className="mt-6 text-center text-caption text-slate-brand">
          {t.auth.demoHint}
        </p>
      </div>
    </main>
  );
}
