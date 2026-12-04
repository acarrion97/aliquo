import type { ReactNode } from "react";
import { cn } from "@/shared/utils/cn";

type Props = {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
};

/**
 * Envoltorio estandar de campo: label + control + pista + error.
 * El error se asocia al control via aria-describedby en el propio control
 * (pasarle el id correspondiente) o aqui como fallback role=alert.
 */
export function FormField({
  label,
  htmlFor,
  required = false,
  hint,
  error,
  children,
  className,
}: Props) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-label font-semibold text-brand-900">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-0.5 text-red-600">
            *
          </span>
        )}
        {required && <span className="sr-only"> (obligatorio)</span>}
      </label>
      {children}
      {hint && !error && <p className="text-caption text-slate-brand">{hint}</p>}
      {error && (
        <p role="alert" className="flex items-center gap-1 text-caption font-medium text-red-600">
          <span aria-hidden="true">⚠</span> {error}
        </p>
      )}
    </div>
  );
}
