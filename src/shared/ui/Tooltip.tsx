"use client";

import { useId, useState, type ReactNode } from "react";
import { cn } from "@/shared/utils/cn";

type Props = {
  content: string;
  children: ReactNode;
  className?: string;
};

/** Tooltip simple: hover + focus (accesible por teclado), aria-describedby. */
export function Tooltip({ content, children, className }: Props) {
  const [visible, setVisible] = useState(false);
  const id = useId();

  return (
    <span
      className={cn("relative inline-flex", className)}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      <span aria-describedby={visible ? id : undefined}>{children}</span>
      {visible && (
        <span
          id={id}
          role="tooltip"
          className="absolute bottom-full left-1/2 z-40 mb-2 w-max max-w-56 -translate-x-1/2 rounded-button bg-brand-900 px-3 py-1.5 text-caption font-medium text-white shadow"
        >
          {content}
        </span>
      )}
    </span>
  );
}
