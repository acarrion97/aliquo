import { forwardRef, useId, type InputHTMLAttributes } from "react";
import { cn } from "@/shared/utils/cn";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label?: string;
  hint?: string;
  error?: string;
};

/**
 * Selector de fecha nativo (input type=date): accesible, sin librerias.
 * El valor se envia como ISO YYYY-MM-DD; el backend persiste en UTC.
 */
export const DatePicker = forwardRef<HTMLInputElement, Props>(function DatePicker(
  { label, hint, error, className, id, ...rest },
  ref
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error
    ? inputId + "-error"
    : hint
      ? inputId + "-hint"
      : undefined;

  return (
    <label htmlFor={inputId} className="flex flex-col gap-1.5 text-label">
      {label && <span className="font-semibold text-brand-900">{label}</span>}
      <input
        ref={ref}
        id={inputId}
        type="date"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          "rounded-button border bg-white px-3.5 py-2.5 text-body text-brand-900 outline-none transition",
          "focus:border-brand-500 focus:ring-2 focus:ring-brand-200",
          error ? "border-red-400" : "border-brand-200",
          className
        )}
        {...rest}
      />
      {error && (
        <span id={inputId + "-error"} role="alert" className="flex items-center gap-1 text-caption font-medium text-red-600">
          <span aria-hidden="true">⚠</span> {error}
        </span>
      )}
      {!error && hint && (
        <span id={inputId + "-hint"} className="text-caption text-slate-brand">
          {hint}
        </span>
      )}
    </label>
  );
});
