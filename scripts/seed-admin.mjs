/**
 * Bootstrap del primer administrador: crea persona, usuario, rol y
 * membresia vigente para admin@aliquo.test usando la propia API.
 * Idempotente: si el usuario ya existe, solo asegura rol y membresia.
 *
 * Uso: node scripts/seed-admin.mjs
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

const URL_SB = env(
  "SUPABASE_URL",
  env("VITE_SUPABASE_URL", env("NEXT_PUBLIC_SUPABASE_URL", "http://localhost:54326"))
);
const KEY = env(
  "SUPABASE_ANON_KEY",
  env("VITE_SUPABASE_ANON_KEY", env("NEXT_PUBLIC_SUPABASE_ANON_KEY"))
);
const API = env(
  "API_URL",
  env("VITE_API_URL", env("NEXT_PUBLIC_API_URL", "http://localhost:8080"))
);
const EMAIL = process.env.SEED_EMAIL ?? "admin@aliquo.test";
const ROL = "Administrador";

const supabase = createClient(URL_SB, KEY);
const { data, error } = await supabase.auth.signInWithPassword({
  email: EMAIL,
  password: process.env.SEED_PASSWORD ?? "Demo1234!",
});
if (error) {
  console.error("FAIL login Supabase:", error.message);
  process.exit(1);
}
const token = data.session.access_token;

async function list(entity) {
  const res = await fetch(API + "/api/v1/" + entity, {
    headers: { Authorization: "Bearer " + token },
  });
  const body = await res.json();
  if (!res.ok) throw new Error(entity + ": " + res.status + " " + JSON.stringify(body));
  return body.data ?? [];
}

async function create(entity, payload) {
  const res = await fetch(API + "/api/v1/" + entity, {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  if (!res.ok) throw new Error("POST " + entity + ": " + res.status + " " + text);
  return text ? JSON.parse(text) : null;
}

const empresas = await list("empresas");
const comunidades = await list("comunidades");
if (!empresas.length || !comunidades.length) {
  console.error("FAIL: hace falta al menos 1 empresa y 1 comunidad en la BD.");
  process.exit(1);
}
const empresa = empresas.find((e) => e.estado === "activo") ?? empresas[0];
const comunidad =
  comunidades.find((c) => c.empresa_id === empresa.empresa_id) ?? comunidades[0];
console.log("empresa:", empresa.empresa_id, empresa.nombre_comercial);
console.log("comunidad:", comunidad.comunidad_id, comunidad.nombre);

// 1) persona
let personas = await list("personas");
let persona = personas.find((p) => (p.email ?? "").toLowerCase() === EMAIL);
if (!persona) {
  await create("personas", {
    nombres: "Admin",
    apellidos: "Demo",
    genero: "otro",
    tipo_identificacion: "CI",
    numero_identificacion: "1799999999",
    email: EMAIL,
    empresa_id: empresa.empresa_id,
    telefono: "0999999999",
    estado: "activo",
  });
  personas = await list("personas");
  persona = personas.find((p) => (p.email ?? "").toLowerCase() === EMAIL);
  console.log("OK persona creada:", persona?.persona_id);
} else {
  console.log("persona ya existia:", persona.persona_id);
}

// 2) usuario
let usuarios = await list("usuarios");
let usuario = usuarios.find((u) => (u.email ?? "").toLowerCase() === EMAIL);
if (!usuario) {
  await create("usuarios", {
    nombre_usuario: "admin",
    email: EMAIL,
    empresa_id: empresa.empresa_id,
    persona_id: persona.persona_id,
    password_temporal_hasta: "2027-12-31",
    estado: "activo",
  });
  usuarios = await list("usuarios");
  usuario = usuarios.find((u) => (u.email ?? "").toLowerCase() === EMAIL);
  console.log("OK usuario creado:", usuario?.usuario_id);
} else {
  console.log("usuario ya existia:", usuario.usuario_id);
}

// 3) rol
let roles = await list("roles");
let rol = roles.find((r) => r.nombre === ROL);
if (!rol) {
  await create("roles", { nombre: ROL, estado: "activo" });
  roles = await list("roles");
  rol = roles.find((r) => r.nombre === ROL);
  console.log("OK rol creado:", rol?.rol_id);
} else {
  console.log("rol ya existia:", rol.rol_id);
}

// 4) membresia vigente
const membresias = await list("membresias");
const hoy = new Date().toISOString().slice(0, 10);
const membresia = membresias.find(
  (m) =>
    m.usuario_id === usuario.usuario_id &&
    m.comunidad_id === comunidad.comunidad_id &&
    m.rol_id === rol.rol_id &&
    m.estado === "activo"
);
if (!membresia) {
  await create("membresias", {
    usuario_id: usuario.usuario_id,
    comunidad_id: comunidad.comunidad_id,
    rol_id: rol.rol_id,
    estado: "activo",
    vigente_desde: "2026-01-01",
  });
  console.log("OK membresia creada (vigente desde 2026-01-01, hoy=" + hoy + ")");
} else {
  console.log("membresia ya existia:", membresia.membresia_id);
}

console.log("SEED OK ->", EMAIL, "| rol", ROL, "| comunidad", comunidad.nombre);
