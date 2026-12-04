import { forwardRef, useId, type InputHTMLAttributes } from "react";
import { cn } from "@/shared/utils/cn";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label?: string;
  error?: string;
};

export const Checkbox = forwardRef<HTMLInputElement, Props>(function Checkbox(
  { label, error, className, id, ...rest },
  ref
) {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <span className="flex flex-col gap-1">
      <label
        htmlFor={inputId}
        className="flex cursor-pointer items-center gap-3 text-label font-semibold text-brand-900"
      >
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          aria-invalid={error ? true : undefined}
          className={cn(
            "h-4 w-4 shrink-0 rounded accent-[#118C69]",
            error && "outline outline-1 outline-red-400",
            className
          )}
          {...rest}
        />
        {label}
      </label>
      {error && (
        <span role="alert" className="flex items-center gap-1 text-caption font-medium text-red-600">
          <span aria-hidden="true">⚠</span> {error}
        </span>
      )}
    </span>
  );
});
