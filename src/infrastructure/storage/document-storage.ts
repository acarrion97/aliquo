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

export async function removeDocumentFile(path: string): Promise<void> {
  const { error } = await getSupabase()
    .storage.from(env.supabaseStorageBucket)
    .remove([path]);

  if (error) throw new Error(error.message);
}
