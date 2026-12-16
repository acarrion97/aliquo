import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/shared/utils/cn";

export type Crumb = { label: string; href?: string };

/** Ruta de navegacion. El ultimo elemento es la pagina actual (aria-current). */
export function Breadcrumb({ items, className }: { items: Crumb[]; className?: string }) {
  if (items.length === 0) return null;
  return (
    <nav aria-label="Migas de pan" className={cn("text-caption text-slate-brand", className)}>
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={index} className="flex items-center gap-1.5">
              {index > 0 && <ChevronRight size={12} aria-hidden="true" />}
              {item.href && !isLast ? (
                <Link
                  to={item.href}
                  className="rounded transition hover:text-brand-700 hover:underline"
                >
                  {item.label}
                </Link>
              ) : (
                <span aria-current={isLast ? "page" : undefined} className="font-semibold text-brand-900">
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
