"use client";

import { useId, type ButtonHTMLAttributes } from "react";
import { cn } from "@/shared/utils/cn";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> & {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: string;
};

/** Interruptor accesible: role=switch + aria-checked + texto visible. */
export function Switch({
  checked,
  onCheckedChange,
  label,
  className,
  ...rest
}: Props) {
  const id = useId();
  return (
    <span className="flex items-center gap-3">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onCheckedChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition",
          checked ? "bg-brand-700" : "bg-brand-200",
          className
        )}
        {...rest}
      >
        <span
          aria-hidden="true"
          className={cn(
            "inline-block h-5 w-5 transform rounded-full bg-white shadow transition",
            checked ? "translate-x-5.5" : "translate-x-0.5"
          )}
        />
      </button>
      {label && (
        <label htmlFor={id} className="cursor-pointer text-label font-semibold text-brand-900">
          {label}
        </label>
      )}
    </span>
  );
}
