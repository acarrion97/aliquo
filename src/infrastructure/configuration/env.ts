/**
 * Acceso centralizado a variables de entorno publicas.
 * En produccion solo cambian credenciales: el codigo no cambia.
 * Los valores por defecto apuntan al stack local de desarrollo.
 */
export const env = {
  /** URL base de Supabase Auth (Kong). */
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://localhost:54326",
  /** Clave anonima publica firmada con el JWT_SECRET del stack. */
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  /** Bucket de Supabase Storage para documentos y adjuntos. */
  // En local es publico (supabase/init/008-storage-rls.sql de aliquo-api);
  // en produccion debe ser privado y servirse con URLs firmadas.
  supabaseStorageBucket:
    process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET ?? "adjuntos",
  /** URL base de la API ALIQUO (Gin). */
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080",
  isProduction: process.env.NODE_ENV === "production",
} as const;
