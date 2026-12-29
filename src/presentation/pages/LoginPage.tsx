import { Suspense, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { BrandLogo } from "@/shared/ui/BrandLogo";
import { useAuth } from "@/modules/core/application/auth-context";
import type { RoleCode } from "@/modules/core/domain/roles";
import { getSupabase } from "@/infrastructure/auth/supabase";
import { useLocale } from "@/lib/i18n";
import { Button } from "@/shared/ui/Button";
import { Input } from "@/shared/ui/Input";
import { Alert } from "@/shared/ui/Alert";
import { ScreenState } from "@/shared/ui/ScreenState";

type Mode = "signin" | "signup" | "recover" | "update";

function buildSchemas(t: ReturnType<typeof useLocale>["t"]) {
  const email = z.email({ message: t.validation.email });
  const password = z.string().min(8, { message: t.validation.passwordMin });

  return {
    credentials: z.object({
      email,
      password,
    }),
    recover: z.object({ email }),
    update: z.object({
      password,
      confirm: password,
    }),
  };
}

function loginDestination(
  rawNext: string | null,
  role: RoleCode,
  can: (slug: string) => boolean
): string {
  const home = role === "guardia" ? "/dashboard/garita" : "/dashboard";
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return home;
  }

  const path = rawNext.split(/[?#]/, 1)[0];
  if (path === "/dashboard") return path;
  if (path === "/dashboard/garita") {
    return role === "guardia" ? path : home;
  }

  const entity = path.match(/^\/dashboard\/([^/]+)\/?$/)?.[1];
  return entity && can(entity) ? rawNext : home;
}

function LoginInner() {
  const { t, lang, setLang } = useLocale();
  const {
    session,
    loading,
    configError,
    usuario,
    missingProfile,
    role,
    can,
    signIn,
    signUp,
    resetPassword,
    updatePassword,
  } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [mode, setMode] = useState<Mode>("signin");
  const [recovery, setRecovery] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const schemas = buildSchemas(t);

  const credentialsForm = useForm<z.infer<typeof schemas.credentials>>({
    resolver: zodResolver(schemas.credentials),
    defaultValues: { email: "", password: "" },
  });
  const recoverForm = useForm<z.infer<typeof schemas.recover>>({
    resolver: zodResolver(schemas.recover),
    defaultValues: { email: "" },
  });
  const updateForm = useForm<z.infer<typeof schemas.update>>({
    resolver: zodResolver(schemas.update),
    defaultValues: { password: "", confirm: "" },
  });

  /* Ruta de regreso tras iniciar sesion. */
  const rawNext = searchParams.get("next");
  const next = loginDestination(rawNext, role, can);

  /* Sesion de recuperacion de contraseña (evento de Supabase). */
  useEffect(() => {
    let alive = true;
    let unsubscribe: (() => void) | undefined;
    try {
      const { data } = getSupabase().auth.onAuthStateChange((event) => {
        if (!alive) return;
        if (event === "PASSWORD_RECOVERY") {
          setRecovery(true);
          setMode("update");
        }
      });
      unsubscribe = () => data.subscription.unsubscribe();
    } catch {
      /* sin configuracion: el Alert de configError lo muestra abajo */
    }
    return () => {
      alive = false;
      unsubscribe?.();
    };
  }, []);

  /* Si ya hay sesion valida, entrar directo al dashboard. */
  useEffect(() => {
    if (
      loading ||
      !session ||
      recovery ||
      busy ||
      (!usuario && !missingProfile)
    ) {
      return;
    }
    if (mode === "signin" && !notice) navigate(next, { replace: true });
  }, [
    loading,
    session,
    recovery,
    busy,
    usuario,
    missingProfile,
    mode,
    notice,
    next,
    navigate,
  ]);

  async function onCredentialsSubmit(
    values: z.infer<typeof schemas.credentials>
  ) {
    setBusy(true);
    setFormError(null);
    setNotice(null);
    try {
      if (mode === "signin") {
        await signIn(values.email, values.password);
      } else {
        await signUp(values.email, values.password);
        setNotice(t.auth.signedUp);
        setMode("signin");
        credentialsForm.reset({ email: values.email, password: "" });
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t.auth.error);
    } finally {
      setBusy(false);
    }
  }

  async function onRecoverSubmit(values: z.infer<typeof schemas.recover>) {
    setBusy(true);
    setFormError(null);
    setNotice(null);
    try {
      await resetPassword(values.email);
      setNotice(t.auth.resetSent);
      setMode("signin");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t.auth.error);
    } finally {
      setBusy(false);
    }
  }

  async function onUpdateSubmit(values: z.infer<typeof schemas.update>) {
    if (values.password !== values.confirm) {
      updateForm.setError("confirm", { message: t.auth.passwordMismatch });
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await updatePassword(values.password);
      setNotice(t.auth.passwordUpdated);
      setRecovery(false);
      setMode("signin");
      updateForm.reset({ password: "", confirm: "" });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t.auth.error);
    } finally {
      setBusy(false);
    }
  }

  if (loading && !configError) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-4">
        <ScreenState variant="loading" message={t.common.loading} />
      </main>
    );
  }

  const isRecover = mode === "recover";
  const isUpdate = mode === "update";
  const isSignup = mode === "signup";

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
        <Link to="/" className="mb-8 flex justify-center">
          <BrandLogo className="h-auto w-56" />
        </Link>

        <div className="rounded-card border border-brand-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-title font-extrabold text-brand-900">
            {isUpdate
              ? t.auth.recoveryTitle
              : isRecover
                ? t.auth.recover
                : isSignup
                  ? t.auth.signUpTitle
                  : t.auth.signInTitle}
          </h1>
          <p className="mt-1 text-label text-slate-brand">{t.auth.subtitle}</p>

          {configError && (
            <Alert tone="danger" title={t.states.error} className="mt-4">
              {configError}
            </Alert>
          )}
          {formError && (
            <Alert tone="danger" className="mt-4">
              {formError}
            </Alert>
          )}
          {notice && (
            <Alert tone="success" className="mt-4">
              {notice}
            </Alert>
          )}

          {isUpdate ? (
            <form
              onSubmit={updateForm.handleSubmit(onUpdateSubmit)}
              className="mt-6 flex flex-col gap-4"
              noValidate
            >
              <Input
                label={t.auth.newPassword}
                type="password"
                autoComplete="new-password"
                error={updateForm.formState.errors.password?.message}
                {...updateForm.register("password")}
              />
              <Input
                label={t.auth.confirmPassword}
                type="password"
                autoComplete="new-password"
                error={updateForm.formState.errors.confirm?.message}
                {...updateForm.register("confirm")}
              />
              <Button type="submit" loading={busy} className="mt-2">
                {t.auth.updatePassword}
              </Button>
            </form>
          ) : isRecover ? (
            <form
              onSubmit={recoverForm.handleSubmit(onRecoverSubmit)}
              className="mt-6 flex flex-col gap-4"
              noValidate
            >
              <Input
                label={t.auth.email}
                type="email"
                autoComplete="email"
                error={recoverForm.formState.errors.email?.message}
                {...recoverForm.register("email")}
              />
              <Button type="submit" loading={busy} className="mt-2">
                {t.auth.recover}
              </Button>
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setFormError(null);
                  setNotice(null);
                }}
                className="text-label text-brand-700 hover:underline"
              >
                {t.auth.backToSignIn ?? t.auth.enter}
              </button>
            </form>
          ) : (
            <form
              onSubmit={credentialsForm.handleSubmit(onCredentialsSubmit)}
              className="mt-6 flex flex-col gap-4"
              noValidate
            >
              <Input
                label={t.auth.email}
                type="email"
                autoComplete="email"
                error={credentialsForm.formState.errors.email?.message}
                {...credentialsForm.register("email")}
              />
              <Input
                label={t.auth.password}
                type="password"
                autoComplete={isSignup ? "new-password" : "current-password"}
                error={credentialsForm.formState.errors.password?.message}
                {...credentialsForm.register("password")}
              />
              <Button type="submit" loading={busy} className="mt-2">
                {busy
                  ? t.auth.signingIn
                  : isSignup
                    ? t.auth.signUp
                    : t.auth.enter}
              </Button>

              {!isSignup && (
                <button
                  type="button"
                  onClick={() => {
                    setMode("recover");
                    setFormError(null);
                    setNotice(null);
                  }}
                  className="text-label text-brand-700 hover:underline"
                >
                  {t.auth.forgotPassword}
                </button>
              )}
            </form>
          )}

          {!isUpdate && !isRecover && (
            <button
              type="button"
              onClick={() => {
                setMode(isSignup ? "signin" : "signup");
                setFormError(null);
                setNotice(null);
              }}
              className="mt-6 w-full text-label text-brand-700 hover:underline"
            >
              {isSignup ? t.auth.haveAccount : t.auth.noAccount}
            </button>
          )}
        </div>

        <p className="mt-6 text-center text-caption text-slate-brand">
          {t.auth.demoHint}
        </p>
      </div>
    </main>
  );
}

export default function LoginView() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center" />
      }
    >
      <LoginInner />
    </Suspense>
  );
}
