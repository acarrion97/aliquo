import type { ReactNode } from "react";
import {
  AlertCircle,
  Clock,
  Construction,
  Inbox,
  Lock,
  ShieldAlert,
  UserX,
  WifiOff,
} from "lucide-react";
import { Spinner } from "@/shared/ui/Spinner";
import { cn } from "@/shared/utils/cn";

export type ScreenStateVariant =
  | "loading"
  | "empty"
  | "error"
  | "forbidden"
  | "unauthorized"
  | "offline"
  | "expired"
  | "missing-profile"
  | "no-membership"
  | "pending";

type Props = {
  variant: ScreenStateVariant;
  title?: string;
  message?: string;
  action?: ReactNode;
  className?: string;
};

const CONFIG: Record<
  ScreenStateVariant,
  { Icon: typeof Inbox; tone: string; ring: string }
> = {
  loading: { Icon: Inbox, tone: "text-slate-brand", ring: "bg-brand-200" },
  empty: { Icon: Inbox, tone: "text-slate-brand", ring: "bg-brand-200" },
  error: { Icon: AlertCircle, tone: "text-red-700", ring: "bg-red-100" },
  forbidden: { Icon: ShieldAlert, tone: "text-red-700", ring: "bg-red-100" },
  unauthorized: { Icon: Lock, tone: "text-amber-900", ring: "bg-amber-100" },
  offline: { Icon: WifiOff, tone: "text-amber-900", ring: "bg-amber-100" },
  expired: { Icon: Clock, tone: "text-amber-900", ring: "bg-amber-100" },
  "missing-profile": { Icon: UserX, tone: "text-slate-brand", ring: "bg-brand-200" },
  "no-membership": { Icon: UserX, tone: "text-slate-brand", ring: "bg-brand-200" },
  pending: { Icon: Construction, tone: "text-slate-brand", ring: "bg-brand-200" },
};

/**
 * Estado centralizado de pantalla: loading / empty / error / forbidden /
 * unauthorized / offline / expired / sin perfil / sin membresia / pendiente.
 * Siempre icono + texto (manual de identidad: nunca solo color).
 */
export function ScreenState({
  variant,
  title,
  message,
  action,
  className,
}: Props) {
  const { Icon, tone, ring } = CONFIG[variant];
  const isAlert = variant === "error" || variant === "forbidden";

  return (
    <div
      role={variant === "loading" ? "status" : isAlert ? "alert" : "status"}
      aria-live={variant === "loading" ? "polite" : undefined}
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-card border border-brand-200 bg-white px-6 py-16 text-center",
        className
      )}
    >
      {variant === "loading" ? (
        <Spinner />
      ) : (
        <span
          aria-hidden="true"
          className={cn(
            "flex h-12 w-12 items-center justify-center rounded-full",
            ring,
            tone
          )}
        >
          <Icon size={22} />
        </span>
      )}
      {title && (
        <p className="text-title font-bold text-brand-900">{title}</p>
      )}
      {message && (
        <p className="max-w-md text-label text-slate-brand">{message}</p>
      )}
      {action}
    </div>
  );
}
