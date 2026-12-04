/**
 * Wrapper seguro de localStorage: solo se guardan preferencias de interfaz
 * NO sensibles (idioma, comunidad activa). Prohibido guardar tokens,
 * credenciales o datos financieros aqui (los gestiona Supabase Auth).
 */
export function readPreference(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writePreference(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* almacenamiento no disponible: la app sigue funcionando sin el valor */
  }
}

export function removePreference(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* no-op */
  }
}
