"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/shared/utils/cn";

export type TabItem = { id: string; label: string; content: ReactNode };

type Props = {
  tabs: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  label: string;
};

/** Tabs WAI-ARIA: flechas izq/der cambian de pestana, Home/End saltan. */
export function Tabs({ tabs, activeId, onChange, label }: Props) {
  const listRef = useRef<HTMLDivElement>(null);

  function onKeyDown(event: KeyboardEvent) {
    const index = tabs.findIndex((t) => t.id === activeId);
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    onChange(tabs[next].id);
    listRef.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[next]?.focus();
  }

  const active = tabs.find((t) => t.id === activeId) ?? tabs[0];

  return (
    <div>
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="flex gap-1 overflow-x-auto border-b border-brand-200"
      >
        {tabs.map((tab) => {
          const selected = tab.id === active?.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={"tab-" + tab.id}
              aria-selected={selected}
              aria-controls={"panel-" + tab.id}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(tab.id)}
              className={cn(
                "whitespace-nowrap rounded-t-button px-4 py-2.5 text-label font-semibold transition",
                selected
                  ? "border-b-2 border-brand-700 text-brand-900"
                  : "text-slate-brand hover:text-brand-900"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {active && (
        <div
          role="tabpanel"
          id={"panel-" + active.id}
          aria-labelledby={"tab-" + active.id}
          tabIndex={0}
          className="pt-4"
        >
          {active.content}
        </div>
      )}
    </div>
  );
}
