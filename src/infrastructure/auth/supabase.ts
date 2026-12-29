import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/infrastructure/configuration/env";

let client: SupabaseClient | null = null;

/**
 * Cliente unico del navegador sobre Supabase Auth (GoTrue via Kong).
 * La sesion usa cookies (@supabase/ssr); AuthGate protege las rutas en cliente.
 * Es el UNICO sistema de autenticacion del producto: no existe un segundo.
 *
 * Lanza un error claro si faltan variables de entorno (evita fallas crypticas).
 */
export function getSupabase(): SupabaseClient {
  if (!client) {
    if (!env.supabaseUrl || !env.supabaseAnonKey) {
      throw new Error(
        "Falta VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY (copia .env.example a .env.local)"
      );
    }
    if (env.supabaseBrowserKeyError) {
      throw new Error(env.supabaseBrowserKeyError);
    }
    client = createBrowserClient(env.supabaseUrl, env.supabaseAnonKey);
  }
  return client;
}
