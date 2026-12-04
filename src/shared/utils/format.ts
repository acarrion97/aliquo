/**
 * Formatos para el mercado inicial: Ecuador.
 * Moneda USD; presentacion en America/Guayaquil; persistencia en UTC (backend).
 * Los importes mostrados deben provenir de datos calculados por el backend:
 * aqui solo se formatea, nunca se recalcula dinero.
 */

const LOCALES = { es: "es-EC", en: "en-US" } as const;
const TIME_ZONE = "America/Guayaquil";

type Lang = "es" | "en";

const moneyFormatters = new Map<Lang, Intl.NumberFormat>();

function moneyFormatter(lang: Lang): Intl.NumberFormat {
  let fmt = moneyFormatters.get(lang);
  if (!fmt) {
    fmt = new Intl.NumberFormat(LOCALES[lang], {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    moneyFormatters.set(lang, fmt);
  }
  return fmt;
}

/** Monto en dolares estadounidenses: $1,234.56 */
export function formatMoney(amount: number, lang: Lang = "es"): string {
  if (!Number.isFinite(amount)) return "—";
  return moneyFormatter(lang).format(amount);
}

/** Fecha legible para usuarios ecuatorianos: 3 dic 2026 */
export function formatDate(
  iso: string | Date | null | undefined,
  lang: Lang = "es"
): string {
  const date = toDate(iso);
  if (!date) return "—";
  return new Intl.DateTimeFormat(LOCALES[lang], {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: TIME_ZONE,
  }).format(date);
}

/** Fecha y hora en America/Guayaquil: 3 dic 2026, 14:30 */
export function formatDateTime(
  iso: string | Date | null | undefined,
  lang: Lang = "es"
): string {
  const date = toDate(iso);
  if (!date) return "—";
  return new Intl.DateTimeFormat(LOCALES[lang], {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  }).format(date);
}

/** Numero entero con separadores de miles. */
export function formatInteger(value: number, lang: Lang = "es"): string {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat(LOCALES[lang]).format(value);
}

function toDate(value: string | Date | null | undefined): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
