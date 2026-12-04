import type { ReactNode } from "react";
import { cn } from "@/shared/utils/cn";
import { EmptyState } from "@/shared/ui/EmptyState";
import { SkeletonRows } from "@/shared/ui/Skeleton";

export type Column<T> = {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  /** Alineacion de la columna. */
  align?: "left" | "right";
  /** Ancho opcional (clase Tailwind). */
  className?: string;
};

type Props<T> = {
  columns: Column<T>[];
  rows: T[] | null;
  rowKey: (row: T, index: number) => string;
  /** true = cargando (skeleton), null/[] = vacio. */
  loading?: boolean;
  emptyMessage?: string;
  caption?: string;
  actions?: (row: T) => ReactNode;
  actionsLabel?: string;
};

/**
 * Tabla generica accesible: caption, scope=col, skeleton de carga,
 * estado vacio y responsive (scroll horizontal con min-width).
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  emptyMessage = "Sin resultados",
  caption,
  actions,
  actionsLabel = "Acciones",
}: Props<T>) {
  const colSpan = columns.length + (actions ? 1 : 0);
  const showLoading = loading || rows === null;
  const showEmpty = !showLoading && rows !== null && rows.length === 0;

  return (
    <div className="overflow-x-auto rounded-card border border-brand-200 bg-white">
      <table className="w-full min-w-[640px] text-label">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr className="border-b border-brand-200 bg-surface">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={cn(
                  "px-4 py-3 font-bold text-brand-900",
                  col.align === "right" ? "text-right" : "text-left",
                  col.className
                )}
              >
                {col.header}
              </th>
            ))}
            {actions && (
              <th scope="col" className="px-4 py-3 text-right font-bold text-brand-900">
                {actionsLabel}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {showLoading && <SkeletonRows rows={5} cols={colSpan} />}
          {showEmpty && (
            <tr>
              <td colSpan={colSpan}>
                <EmptyState message={emptyMessage} />
              </td>
            </tr>
          )}
          {rows?.map((row, index) => (
            <tr
              key={rowKey(row, index)}
              className="border-b border-brand-200/60 transition last:border-0 hover:bg-surface/70"
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={cn(
                    "px-4 py-3 text-brand-900",
                    col.align === "right" && "text-right",
                    col.className
                  )}
                >
                  {col.render(row)}
                </td>
              ))}
              {actions && (
                <td className="px-4 py-3 text-right">{actions(row)}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
