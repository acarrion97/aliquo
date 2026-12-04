import { cn } from "@/shared/utils/cn";

/** Avatar con iniciales. Sin fotos por defecto (privacidad). */
export function Avatar({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const sizes = {
    sm: "h-8 w-8 text-caption",
    md: "h-10 w-10 text-label",
    lg: "h-14 w-14 text-body",
  };

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex items-center justify-center rounded-full bg-brand-700 font-bold text-white",
        sizes[size],
        className
      )}
    >
      {initials || "?"}
    </span>
  );
}
