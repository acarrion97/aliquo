import { cn } from "@/shared/utils/cn";

/** Bloque de carga. Anunciar como "Cargando" via aria-busy en el contenedor. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("block animate-pulse rounded-button bg-brand-200/60", className)}
    />
  );
}

/** Skeleton de tabla: filas de carga para evitar saltos de layout. */
export function SkeletonRows({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r} className="border-b border-brand-200/60">
          {Array.from({ length: cols }).map((__, c) => (
            <td key={c} className="px-4 py-3">
              <Skeleton className="h-4 w-full" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
