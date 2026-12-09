import { getSupabase } from "@/infrastructure/auth/supabase";
import { env } from "@/infrastructure/configuration/env";

export async function uploadDocumentFile(
  path: string,
  file: File,
  contentType: string
): Promise<void> {
  const { error } = await getSupabase()
    .storage.from(env.supabaseStorageBucket)
    .upload(path, file, { contentType, upsert: false });

  if (error) throw new Error(error.message);
}

/** MIME que el navegador abre en una pestana nueva en vez de descargar. */
const VIEWABLE_MIME = /^(image|video|audio|text)\//;
/** Extensiones que se visualizan aunque el MIME venga generico. */
const VIEWABLE_EXT =
  /\.(pdf|png|jpe?g|gif|webp|svg|bmp|txt|md|csv|json|xml|html?|mp3|mp4|webm|ogg|wav)$/i;

/**
 * true si el navegador sabe mostrar el fichero (imagen, PDF, texto, audio
 * o video) y se abre en pestana nueva; false si conviene descargarlo.
 */
export function isViewableFile(mime: string, name: string): boolean {
  if (mime && mime !== "application/octet-stream") {
    return VIEWABLE_MIME.test(mime) || mime === "application/pdf";
  }
  return VIEWABLE_EXT.test(name);
}

/**
 * URL absoluta de un objeto del bucket para abrirlo en el navegador.
 *
 * El bucket `adjuntos` es publico en local (ver
 * `supabase/init/008-storage-rls.sql` de aliquo-api), asi que no hace
 * falta token. Con `download` se anade `.download`, que el API de
 * Storage responde con `Content-Disposition: attachment` para guardar el
 * fichero en vez de mostrarlo.
 */
export function objectUrl(storagePath: string, download = false): string {
  const base =
    env.supabaseUrl +
    "/storage/v1/object/" +
    env.supabaseStorageBucket +
    "/" +
    storagePath;
  return download ? base + "?download" : base;
}

export async function removeDocumentFile(path: string): Promise<void> {
  const { error } = await getSupabase()
    .storage.from(env.supabaseStorageBucket)
    .remove([path]);

  if (error) throw new Error(error.message);
}
