"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, Info, X, AlertCircle, TriangleAlert } from "lucide-react";
import { cn } from "@/shared/utils/cn";

export type ToastTone = "success" | "error" | "warning" | "info";

type Toast = { id: number; tone: ToastTone; message: string };

type ToastCtx = { push: (tone: ToastTone, message: string) => void };

const Context = createContext<ToastCtx | null>(null);

const TONES: Record<ToastTone, string> = {
  success: "border-brand-200 bg-brand-200/95 text-brand-900",
  error: "border-red-200 bg-red-50 text-red-700",
  warning: "border-amber-300 bg-amber-50 text-amber-900",
  info: "border-sky-200 bg-sky-50 text-sky-900",
};

const ICONS: Record<ToastTone, typeof Info> = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: TriangleAlert,
  info: Info,
};

/** Toasts efimeros con role=status/alert. Sin dependencias externas. */
/** Suscripcion vacia: el estado de montaje del portal nunca cambia. */
const subscribeNoop = () => () => {};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  // El portal solo existe en el cliente: sin este guard el server renderiza
  // null y el cliente un div, lo que provoca un error de hydration.
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );

  const push = useCallback((tone: ToastTone, message: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, tone, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const value = useMemo(() => ({ push }), [push]);

  const portal =
    mounted && typeof document !== "undefined"
      ? createPortal(
          <div
            aria-live="polite"
            className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2"
          >
            {toasts.map((toast) => {
              const Icon = ICONS[toast.tone];
              return (
                <div
                  key={toast.id}
                  role={toast.tone === "error" ? "alert" : "status"}
                  className={cn(
                    "pointer-events-auto flex items-start gap-3 rounded-card border px-4 py-3 text-label shadow-lg",
                    TONES[toast.tone]
                  )}
                >
                  <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span className="flex-1 break-words">{toast.message}</span>
                  <button
                    type="button"
                    aria-label="Cerrar aviso"
                    onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                    className="shrink-0 rounded p-1 opacity-70 transition hover:opacity-100"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>,
          document.body
        )
      : null;

  return (
    <Context.Provider value={value}>
      {children}
      {portal}
    </Context.Provider>
  );
}

export function useToast(): ToastCtx {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("useToast debe usarse dentro de ToastProvider");
  return ctx;
}
