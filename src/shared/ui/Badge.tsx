import { cn } from "@/shared/utils/cn";

export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";

const TONES: Record<BadgeTone, string> = {
  success: "bg-brand-200 text-brand-900",
  warning: "bg-amber-100 text-amber-900",
  danger: "bg-red-100 text-red-700",
  info: "bg-sky-100 text-sky-900",
  neutral: "bg-gray-100 text-slate-brand",
};

/** Iconos por tono: el estado nunca se comunica solo con color (manual de identidad). */
const TONE_ICONS: Record<BadgeTone, string> = {
  success: "✓",
  warning: "!",
  danger: "✕",
  info: "i",
  neutral: "•",
};

const SUCCESS = ["activo", "activa", "confirmado", "confirmada", "completado", "completada", "vigente", "ok", "valido", "válido", "autorizado", "pagado", "pagada"];
const DANGER = ["inactivo", "inactiva", "rechazado", "rechazada", "error", "fallido", "revocado", "revocada", "denegado"];
const WARNING = ["pendiente", "en_revision", "en revision", "en revisión", "procesando", "reportado", "espera", "expirado", "expirada", "vencido", "vencida", "usado", "usada"];

/** Color + texto + icono siempre juntos (manual de identidad: nunca solo color). */
export function toneFor(value: string): BadgeTone {
  const v = value.trim().toLowerCase();
  if (SUCCESS.includes(v)) return "success";
  if (DANGER.includes(v)) return "danger";
  if (WARNING.includes(v)) return "warning";
  return "neutral";
}

export function Badge({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  const tone = toneFor(value);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-caption font-semibold",
        TONES[tone],
        className
      )}
    >
      <span aria-hidden="true">{TONE_ICONS[tone]}</span>
      {value}
    </span>
  );
}
