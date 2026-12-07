import { MODULES, type ModuleDef } from "@/modules/core/domain/modules";
import { type RoleCode } from "@/modules/core/domain/roles";
import { NAV_SECTIONS, type NavSection } from "@/lib/api/entities";

/**
 * Matriz de acceso a pantallas por rol, derivada de la seccion 04 del
 * Documento Maestro v2.0. Defensa por defecto: un rol sin entrada no ve nada.
 *
 * Nota: el backend DEBE autorizar tambien (la autorizacion final es server-side);
 * esta matriz gobierna solamente lo que se muestra en la interfaz.
 */
const ALL_SCREENS = [
  "empresas",
  "comunidades",
  "personas",
  "usuarios",
  "unidades",
  "roles",
  "permisos",
  "roles-permisos",
  "membresias",
  "relaciones-unidad",
  "importaciones",
  "errores-importacion",
  // Suscripciones SaaS (M10, Documento Maestro v2.3 seccion 10.2).
  "planes-suscripcion",
  "caracteristicas",
  "caracteristicas-planes",
  "suscripciones",
  "suscripciones-complementos",
  "facturas-suscripcion",
  "pagos-suscripcion",
  // Cobranzas (M03/M04, Documento Maestro v2.3 seccion 10.3).
  "conceptos-cobro",
  "tarifas",
  "cuentas-receptoras",
  "emisiones-periodos",
  "cargos",
  "ajustes-de-cargos",
  "pagos",
  "asignaciones-pagos",
  "pagos-eventos",
  "creditos-unidades",
] as const;

/**
 * Pantallas del dominio Cobranzas (M03/M04): administrador y tesoreria
 * (seccion 04: cobros, conciliacion y cartera del perfil tesoreria).
 */
const COBRANZAS_SCREENS = [
  "conceptos-cobro",
  "tarifas",
  "cuentas-receptoras",
  "emisiones-periodos",
  "cargos",
  "ajustes-de-cargos",
  "pagos",
  "asignaciones-pagos",
  "pagos-eventos",
  "creditos-unidades",
] as const;

/** Pantallas del dominio SaaS (M10): solo superadmin (seccion 04/05). */
const SAAS_SCREENS = [
  "empresas",
  "planes-suscripcion",
  "caracteristicas",
  "caracteristicas-planes",
  "suscripciones",
  "suscripciones-complementos",
  "facturas-suscripcion",
  "pagos-suscripcion",
] as const;

const ENTITY_ACCESS: Record<RoleCode, readonly string[]> = {
  // Superadmin: gestion de clientes SaaS y salud de modulos (04).
  superadmin: ALL_SCREENS,
  // Administrador: todo lo de su comunidad; NO gestiona SaaS/M10.
  administrador: ALL_SCREENS.filter(
    (slug) => !SAAS_SCREENS.includes(slug as (typeof SAAS_SCREENS)[number])
  ),
  // Tesoreria: cobros, conciliacion y cartera (04) -> M03/M04 (Cobranzas).
  // Los informes de cartera (M05) siguen pendientes de endpoints.
  tesoreria: COBRANZAS_SCREENS,
  // Directiva: indicadores e informes; solo lectura (04) -> M05 pendiente.
  directiva: [],
  // Residentes: portal M06 pendiente; sus unidades no son pantallas CRUD.
  propietario: [],
  inquilino: [],
  // Guardia: nunca datos financieros ni administracion (04, prohibicion explicita).
  guardia: [],
  desconocido: [],
};

/** true si el rol puede ver la pantalla (CRUD) indicada. */
export function canAccessEntity(slug: string, role: RoleCode): boolean {
  return ENTITY_ACCESS[role].includes(slug);
}

/** Secciones de navegacion con las pantallas visibles para el rol. */
export function visibleSections(role: RoleCode): NavSection[] {
  return NAV_SECTIONS.map((section) => ({
    ...section,
    slugs: section.slugs.filter((slug) => canAccessEntity(slug, role)),
  })).filter((section) => section.slugs.length > 0);
}

/** Modulos que el perfil puede usar (seccion 04/05). */
export function modulesForRole(role: RoleCode): ModuleDef[] {
  return MODULES.filter((module) => module.audience.includes(role));
}

/** Modulos del perfil con pantallas reales disponibles hoy. */
export function availableModules(role: RoleCode): ModuleDef[] {
  return modulesForRole(role).filter((module) => module.screens.length > 0);
}
