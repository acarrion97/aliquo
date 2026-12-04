import type { ReactNode } from "react";
import { cn } from "@/shared/utils/cn";

export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-card border border-brand-200 bg-white p-6", className)}>
      {children}
    </div>
  );
}
