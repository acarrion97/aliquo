import type { ButtonHTMLAttributes, ReactNode } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  loading?: boolean;
  children: ReactNode;
};

const VARIANTS: Record<NonNullable<Props["variant"]>, string> = {
  primary: "bg-brand-900 text-white hover:bg-brand-700",
  secondary:
    "bg-white text-brand-900 border border-brand-200 hover:border-brand-500",
  danger: "bg-red-600 text-white hover:bg-red-700",
  ghost: "text-brand-700 hover:bg-brand-200/40",
};

export function Button({
  variant = "primary",
  loading = false,
  className = "",
  disabled,
  children,
  ...rest
}: Props) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={
        "inline-flex items-center justify-center gap-2 rounded-button px-4 py-2.5 text-label font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 " +
        VARIANTS[variant] +
        " " +
        className
      }
    >
      {loading && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  );
}
