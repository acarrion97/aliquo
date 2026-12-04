import { cn } from "@/shared/utils/cn";

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Cargando"
      className={cn(
        "inline-block h-6 w-6 animate-spin rounded-full border-2 border-brand-200 border-t-brand-700",
        className
      )}
    />
  );
}
