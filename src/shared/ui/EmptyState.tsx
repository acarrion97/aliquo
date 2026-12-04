import type { ReactNode } from "react";
import { Inbox } from "lucide-react";
import { cn } from "@/shared/utils/cn";

export function EmptyState({
  message,
  action,
  className,
}: {
  message: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 py-16 text-center",
        className
      )}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-200 text-brand-900">
        <Inbox size={22} aria-hidden="true" />
      </span>
      <p className="text-label text-slate-brand">{message}</p>
      {action}
    </div>
  );
}
