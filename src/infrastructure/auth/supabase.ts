import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/infrastructure/configuration/env";

let client: SupabaseClient | null = null;

/**
 * Cliente unico del navegador sobre Supabase Auth (GoTrue via Kong).
 * Usa cookies (@supabase/ssr) para que src/proxy.ts pueda proteger rutas.
 * Es el UNICO sistema de autenticacion del producto: no existe un segundo.
 *
 * Lanza un error claro si faltan variables de entorno (evita fallas crypticas).
 */
export function getSupabase(): SupabaseClient {
  if (!client) {
    if (!env.supabaseUrl || !env.supabaseAnonKey) {
      throw new Error(
        "Falta NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY (copia .env.example a .env.local)"
      );
    }
    client = createBrowserClient(env.supabaseUrl, env.supabaseAnonKey);
  }
  return client;
}
