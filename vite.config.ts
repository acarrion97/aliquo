import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, rootDir, "");

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(rootDir, "src"),
      },
    },
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(
        env.VITE_SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL ?? ""
      ),
      "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(
        env.VITE_SUPABASE_ANON_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ""
      ),
      "import.meta.env.VITE_SUPABASE_STORAGE_BUCKET": JSON.stringify(
        env.VITE_SUPABASE_STORAGE_BUCKET ??
          env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET ??
          "adjuntos"
      ),
      "import.meta.env.VITE_API_URL": JSON.stringify(
        env.VITE_API_URL ?? env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080"
      ),
    },
    server: {
      port: 3000,
    },
    preview: {
      port: 3000,
    },
  };
});
