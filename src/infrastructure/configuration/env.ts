function isLegacyServiceRoleKey(key: string): boolean {
  const payload = key.split(".")[1];
  if (!payload) return false;
  try {
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
    return JSON.parse(decoded).role === "service_role";
  } catch {
    return false;
  }
}

const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? "";
const supabaseBrowserKeyError =
  /^sb_secret_/i.test(supabaseAnonKey) || isLegacyServiceRoleKey(supabaseAnonKey)
    ? "VITE_SUPABASE_ANON_KEY contiene una clave secreta. Configura una clave publishable o anon pública de Supabase."
    : null;

/**
 * Acceso centralizado a variables de entorno publicas.
 * En produccion solo cambian credenciales: el codigo no cambia.
 * Los valores por defecto apuntan al stack local de desarrollo.
 */
export const env = {
  /** URL base de Supabase Auth (Kong). */
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || "http://localhost:54326",
  /** Clave anonima publica firmada con el JWT_SECRET del stack. */
  supabaseAnonKey,
  /** Evita enviar claves secret o service_role desde el navegador. */
  supabaseBrowserKeyError,
  /** Bucket de Supabase Storage para documentos y adjuntos. */
  // En local es publico (supabase/init/008-storage-rls.sql de aliquo-api);
  // en produccion debe ser privado y servirse con URLs firmadas.
  supabaseStorageBucket:
    import.meta.env.VITE_SUPABASE_STORAGE_BUCKET || "adjuntos",
  /** URL base de la API ALIQUO (Gin). */
  apiUrl: import.meta.env.VITE_API_URL || "http://localhost:8080",
  isProduction: import.meta.env.PROD,
} as const;
