import type { InputHTMLAttributes } from "react";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  hint?: string;
};

export function Input({ label, hint, className = "", ...rest }: Props) {
  return (
    <label className="flex flex-col gap-1.5 text-label">
      {label && <span className="font-semibold text-brand-900">{label}</span>}
      <input
        {...rest}
        className={
          "rounded-button border border-brand-200 bg-white px-3.5 py-2.5 text-body text-brand-900 outline-none transition placeholder:text-slate-brand/60 focus:border-brand-500 focus:ring-2 focus:ring-brand-200 " +
          className
        }
      />
      {hint && <span className="text-caption text-slate-brand">{hint}</span>}
    </label>
  );
}
