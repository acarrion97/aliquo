/**
 * Roles segun el Documento Maestro v2.0, seccion 04 (Perfiles y matriz de permisos).
 *
 * Los roles se crean en la tabla `roles` por administradores, por lo que el
 * nombre es libre. Aqui se normaliza el nombre al codigo canonico. Un rol que
 * no coincide con ningun codigo se clasifica como "desconocido" y no recibe
 * acceso a pantallas sensibles (defensa por defecto).
 */
export type RoleCode =
  | "superadmin"
  | "administrador"
  | "tesoreria"
  | "directiva"
  | "propietario"
  | "inquilino"
  | "guardia"
  | "desconocido";

/** Etiquetas en espanol para mostrar en interfaz. */
export const ROLE_LABELS: Record<RoleCode, string> = {
  superadmin: "Superadmin ALIQUO",
  administrador: "Administrador de comunidad",
  tesoreria: "Tesorería",
  directiva: "Directiva",
  propietario: "Propietario",
  inquilino: "Inquilino / Residente",
  guardia: "Guardia",
  desconocido: "Sin rol asignado",
};

/** Sinonimos aceptados por codigo (minusculas y sin acentos). */
const SYNONYMS: Record<RoleCode, string[]> = {
  superadmin: [
    "superadmin",
    "super admin",
    "super administrador",
    "superadministrador",
    "superadmin aliquo",
  ],
  administrador: ["administrador", "admin", "administracion", "gestor"],
  tesoreria: ["tesoreria", "tesorero", "treasury"],
  directiva: ["directiva", "directivo", "comite directivo", "comite", "board"],
  propietario: ["propietario", "dueno", "owner"],
  inquilino: ["inquilino", "residente", "inquilino/residente", "tenant"],
  guardia: ["guardia", "vigilante", "seguridad", "garita", "guard"],
  desconocido: [],
};

/** Minusculas sin acentos ni espacios sobrantes. */
export function normalizeRoleName(nombre: string): RoleCode {
  const clean = nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s*\/\s*/g, "/")
    .replace(/\s+/g, " ");

  if (!clean) return "desconocido";

  for (const [code, names] of Object.entries(SYNONYMS) as Array<[RoleCode, string[]]>) {
    if (names.includes(clean)) return code;
  }
  return "desconocido";
}
