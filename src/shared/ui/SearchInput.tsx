"use client";

import { Search, X } from "lucide-react";
import { forwardRef, useId, type InputHTMLAttributes } from "react";
import { cn } from "@/shared/utils/cn";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label?: string;
};

/** Buscador con icono y boton de limpiar accesible. */
export const SearchInput = forwardRef<HTMLInputElement, Props>(function SearchInput(
  { label, className, onChange, value, ...rest },
  ref
) {
  const id = useId();
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        {label ?? "Buscar"}
      </label>
      <Search
        size={16}
        aria-hidden="true"
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-brand"
      />
      <input
        ref={ref}
        id={id}
        type="search"
        value={value}
        onChange={onChange}
        className={cn(
          "w-full rounded-button border border-brand-200 bg-white py-2.5 pl-10 pr-9 text-label text-brand-900 outline-none transition",
          "placeholder:text-slate-brand/60 focus:border-brand-500 focus:ring-2 focus:ring-brand-200",
          "[&::-webkit-search-cancel-button]:hidden",
          className
        )}
        {...rest}
      />
      {value && String(value).length > 0 && (
        <button
          type="button"
          aria-label="Limpiar búsqueda"
          onClick={() => {
            const input = document.getElementById(id) as HTMLInputElement | null;
            if (input) {
              const setter = Object.getOwnPropertyDescriptor(
                HTMLInputElement.prototype,
                "value"
              )?.set;
              setter?.call(input, "");
              input.dispatchEvent(new Event("input", { bubbles: true }));
            }
          }}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-brand transition hover:bg-surface"
        >
          <X size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
});
