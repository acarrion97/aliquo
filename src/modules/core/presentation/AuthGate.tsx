import { useEffect, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/modules/core/application/auth-context";
import { ScreenState } from "@/shared/ui/ScreenState";
import { Button } from "@/shared/ui/Button";
import { useLocale } from "@/lib/i18n";

/**
 * Protege el area autenticada del lado del cliente:
 * carga -> sin sesion -> /login; error de red -> reintento;
 * sesion sin usuario ALIQUO -> estado explicativo (nunca pantalla en blanco).
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { session, loading, error, configError, offline, missingProfile, reloadProfile, signOut } =
    useAuth();
  const { t } = useLocale();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!loading && !session && !error) {
      const next = encodeURIComponent(location.pathname + location.search);
      navigate("/login?next=" + next, { replace: true });
    }
  }, [loading, session, error, location.pathname, location.search, navigate]);

  if (loading && !error) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4">
        <ScreenState variant="loading" message={t.common.loading} />
      </div>
    );
  }

  if (configError) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4">
        <ScreenState variant="error" title={t.states.error} message={configError} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4">
        <ScreenState
          variant={offline ? "offline" : "error"}
          title={offline ? t.states.offline : t.states.error}
          message={error}
          action={
            offline ? (
              <Button onClick={reloadProfile}>{t.common.retry}</Button>
            ) : undefined
          }
        />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4">
        <ScreenState variant="loading" message={t.common.loading} />
      </div>
    );
  }

  if (missingProfile) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4">
        <ScreenState
          variant="missing-profile"
          title={t.states.missingProfile}
          message={t.states.missingProfileBody}
          action={
            <Button variant="secondary" onClick={() => void signOut()}>
              {t.auth.signOut}
            </Button>
          }
        />
      </div>
    );
  }

  return <>{children}</>;
}
