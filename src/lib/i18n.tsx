"use client";

import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { es, en, type Dict } from "@/lib/i18n/dictionaries";
import { STORAGE_KEYS } from "@/shared/constants/storage-keys";

export type Lang = "es" | "en";
const STORAGE_KEY = STORAGE_KEYS.language;

type LocaleCtx = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: Dict;
};

const LocaleContext = createContext<LocaleCtx | null>(null);

/* Almacenamiento externo: localStorage + evento storage (otras pestanas). */
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(onStoreChange: () => void) {
  listeners.add(onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function readLang(): Lang {
  const saved = window.localStorage.getItem(STORAGE_KEY);
  return saved === "en" ? "en" : "es";
}

function getServerLang(): Lang {
  return "es";
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(subscribe, readLang, getServerLang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  function setLang(next: Lang) {
    window.localStorage.setItem(STORAGE_KEY, next);
    emit();
  }

  const value: LocaleCtx = {
    lang,
    setLang,
    t: lang === "en" ? en : es,
  };

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale(): LocaleCtx {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useLocale debe usarse dentro de LocaleProvider");
  return ctx;
}
