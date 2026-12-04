import { forwardRef, useId, type SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/shared/utils/cn";

export type SelectOption = { value: string; label: string };

type Props = SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
  hint?: string;
  error?: string;
  options: SelectOption[];
  placeholder?: string;
};

/** Select nativo estilizado: accesible y sin libreria externa. */
export const Select = forwardRef<HTMLSelectElement, Props>(function Select(
  { label, hint, error, options, placeholder, className, id, ...rest },
  ref
) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const describedBy = error
    ? selectId + "-error"
    : hint
      ? selectId + "-hint"
      : undefined;

  return (
    <label htmlFor={selectId} className="flex flex-col gap-1.5 text-label">
      {label && <span className="font-semibold text-brand-900">{label}</span>}
      <span className="relative">
        <select
          ref={ref}
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "w-full appearance-none rounded-button border bg-white px-3.5 py-2.5 pr-10 text-body text-brand-900 outline-none transition",
            "focus:border-brand-500 focus:ring-2 focus:ring-brand-200",
            error ? "border-red-400" : "border-brand-200",
            className
          )}
          {...rest}
        >
          {placeholder !== undefined && (
            <option value="">{placeholder}</option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-brand"
        />
      </span>
      {error && (
        <span
          id={selectId + "-error"}
          role="alert"
          className="flex items-center gap-1 text-caption font-medium text-red-600"
        >
          <span aria-hidden="true">⚠</span> {error}
        </span>
      )}
      {!error && hint && (
        <span id={selectId + "-hint"} className="text-caption text-slate-brand">
          {hint}
        </span>
      )}
    </label>
  );
});
