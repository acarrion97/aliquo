import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/shared/utils/cn";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  titleContent?: ReactNode;
  children: ReactNode;
  side?: "left" | "right";
  className?: string;
};

/** Panel lateral (mobile navigation, filtros). Mismos accesos que Dialog. */
export function Drawer({
  open,
  onClose,
  title,
  titleContent,
  children,
  side = "right",
  className,
}: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    previouslyFocused.current = document.activeElement as HTMLElement | null;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onCloseRef.current();
    }
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.querySelector<HTMLElement>(
      "a:not([aria-hidden='true']), input:not([disabled]), button:not([disabled])"
    )?.focus();

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused.current?.focus();
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-brand-900/40" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "absolute top-0 flex h-dvh w-72 max-w-[85vw] flex-col bg-white shadow-xl",
          side === "right" ? "right-0" : "left-0",
          className
        )}
      >
        <div className="flex items-center justify-between border-b border-brand-200 px-4 py-4">
          <h2 className="text-label font-bold text-brand-900">
            {titleContent ?? title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-button p-2 text-slate-brand transition hover:bg-surface"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body
  );
}
