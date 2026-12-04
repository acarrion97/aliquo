import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/shared/utils/cn";

type Props = {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  /** Total de registros (para el resumen). */
  total?: number;
  pageSize?: number;
  labels?: { of: string; page: string; previous: string; next: string };
};

const DEFAULT_LABELS = {
  of: "de",
  page: "Página",
  previous: "Anterior",
  next: "Siguiente",
};

/** Paginacion accesible. El backend aun no pagina: se pagina en cliente por ahora. */
export function Pagination({
  page,
  pageCount,
  onPageChange,
  total,
  pageSize,
  labels,
}: Props) {
  const l = labels ?? DEFAULT_LABELS;
  if (pageCount <= 1) {
    return total !== undefined ? (
      <p className="text-caption text-slate-brand">{total} {l.of} {total}</p>
    ) : null;
  }

  const summary =
    l.page + " " + page + " " + l.of + " " + pageCount +
    (total !== undefined && pageSize ? " · " + total + " registros" : "");

  return (
    <nav aria-label="Paginación" className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-caption text-slate-brand">{summary}</p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label={l.previous}
          className="rounded-button border border-brand-200 p-2 text-brand-900 transition hover:border-brand-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        {Array.from({ length: pageCount }).map((_, i) => {
          const n = i + 1;
          const current = n === page;
          const visible = n === 1 || n === pageCount || Math.abs(n - page) <= 1;
          if (!visible) {
            const isGap =
              (n === 2 && page > 3) || (n === pageCount - 1 && page < pageCount - 2);
            return isGap ? (
              <span key={n} className="px-1 text-slate-brand" aria-hidden="true">
                …
              </span>
            ) : null;
          }
          return (
            <button
              key={n}
              type="button"
              onClick={() => onPageChange(n)}
              aria-current={current ? "page" : undefined}
              aria-label={l.page + " " + n}
              className={cn(
                "min-w-9 rounded-button px-2.5 py-1.5 text-label font-semibold transition",
                current
                  ? "bg-brand-900 text-white"
                  : "border border-brand-200 text-brand-900 hover:border-brand-500"
              )}
            >
              {n}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= pageCount}
          aria-label={l.next}
          className="rounded-button border border-brand-200 p-2 text-brand-900 transition hover:border-brand-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
