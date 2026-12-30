import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

function pickEnv(
  env: Record<string, string>,
  fallback: string,
  ...keys: string[]
): string {
  for (const key of keys) {
    const value = env[key]?.trim();
    if (value) return value;
  }
  return fallback;
}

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
        pickEnv(
          env,
          "",
          "SUPABASE_URL",
          "VITE_SUPABASE_URL",
          "NEXT_PUBLIC_SUPABASE_URL"
        )
      ),
      "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(
        pickEnv(
          env,
          "",
          "SUPABASE_ANON_KEY",
          "VITE_SUPABASE_ANON_KEY",
          "NEXT_PUBLIC_SUPABASE_ANON_KEY"
        )
      ),
      "import.meta.env.VITE_SUPABASE_STORAGE_BUCKET": JSON.stringify(
        pickEnv(
          env,
          "adjuntos",
          "SUPABASE_STORAGE_BUCKET",
          "VITE_SUPABASE_STORAGE_BUCKET",
          "NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET"
        )
      ),
      "import.meta.env.VITE_API_URL": JSON.stringify(
        pickEnv(
          env,
          "http://localhost:8080",
          "API_URL",
          "VITE_API_URL",
          "NEXT_PUBLIC_API_URL"
        )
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
