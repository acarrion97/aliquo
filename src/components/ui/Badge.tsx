export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";

const TONES: Record<BadgeTone, string> = {
  success: "bg-brand-200 text-brand-900",
  warning: "bg-amber-100 text-amber-900",
  danger: "bg-red-100 text-red-700",
  info: "bg-sky-100 text-sky-900",
  neutral: "bg-gray-100 text-slate-brand",
};

const SUCCESS = ["activo", "activa", "confirmado", "confirmada", "completado", "completada", "vigente", "ok"];
const DANGER = ["inactivo", "inactiva", "rechazado", "rechazada", "error", "fallido"];
const WARNING = ["pendiente", "en_revision", "en revision", "en revisión", "procesando", "reportado", "espera"];

/** Color + texto siempre juntos (manual de identidad: nunca solo color). */
export function toneFor(value: string): BadgeTone {
  const v = value.trim().toLowerCase();
  if (SUCCESS.includes(v)) return "success";
  if (DANGER.includes(v)) return "danger";
  if (WARNING.includes(v)) return "warning";
  return "neutral";
}

export function Badge({ value }: { value: string }) {
  const tone = toneFor(value);
  return (
    <span
      className={
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-caption font-semibold " +
        TONES[tone]
      }
    >
      {value}
    </span>
  );
}
