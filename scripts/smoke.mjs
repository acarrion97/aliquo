/**
 * Humo: login con Supabase Auth + llamada autenticada a aliquo-api.
 * Uso: node scripts/smoke.mjs
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

function env(name, fallback = "") {
  try {
    const text = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
    const match = text.match(new RegExp("^" + name + "=(.*)$", "m"));
    if (match) return match[1].trim();
  } catch {}
  return process.env[name] ?? fallback;
}

const url = env(
  "SUPABASE_URL",
  env("VITE_SUPABASE_URL", env("NEXT_PUBLIC_SUPABASE_URL", "http://localhost:54326"))
);
const key = env(
  "SUPABASE_ANON_KEY",
  env("VITE_SUPABASE_ANON_KEY", env("NEXT_PUBLIC_SUPABASE_ANON_KEY"))
);
const api = env(
  "API_URL",
  env("VITE_API_URL", env("NEXT_PUBLIC_API_URL", "http://localhost:8080"))
);
const email = process.env.SMOKE_EMAIL ?? "admin@aliquo.test";
const password = process.env.SMOKE_PASSWORD ?? "Demo1234!";

const supabase = createClient(url, key);

const { data, error } = await supabase.auth.signInWithPassword({ email, password });
if (error) {
  console.error("FAIL login:", error.message);
  process.exit(1);
}
console.log("OK  login:", data.session.user.email, "token", data.session.access_token.length, "chars");

const res = await fetch(api + "/api/v1/empresas", {
  headers: { Authorization: "Bearer " + data.session.access_token },
});
const body = await res.json();
if (res.status !== 200 || !Array.isArray(body.data)) {
  console.error("FAIL api:", res.status, JSON.stringify(body));
  process.exit(1);
}
console.log("OK  api 200, empresas:", body.data.length);

const noAuth = await fetch(api + "/api/v1/empresas");
if (noAuth.status !== 401) {
  console.error("FAIL sin token: esperaba 401, llego", noAuth.status);
  process.exit(1);
}
console.log("OK  api sin token -> 401");
console.log("SMOKE OK");
