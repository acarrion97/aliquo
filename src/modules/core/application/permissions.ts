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
  // ALIQUO Access (A01-A04, Documento Maestro v2.3 seccion 10.4).
  "visitantes",
  "invitaciones",
  "credenciales-qr",
  "cupos-invitaciones",
  "movimientos-cupos",
  "puntos-acceso",
  "dispositivos-acceso",
  "guardias-puntos-acceso",
  "sesiones-dispositivos",
  "eventos-de-acceso",
  "media-acceso",
  // Documentos y soporte (M08/M09, Documento Maestro v2.3 seccion 10.5).
  "documentos",
  "adjuntos",
  "permisos-documentos",
  "tickets",
  "tickets-eventos",
  "adjuntos-tickets",
  // Comunicaciones y auditoria (A03, Documento Maestro v2.3 seccion 10.6).
  // Bitacora transversal: la abre el administrador de la comunidad y el
  // superadmin; tesoreria, directiva y guardia quedan fuera (seccion 04).
  "auditorias-eventos",
  // Comunicaciones (M07, Documento Maestro v2.3 seccion 10.6): plantillas,
  // mensajes, entregas y consentimientos por canal.
  "plantillas-notificacion",
  "notificaciones",
  "deliveries-notificaciones",
  "consentimientos-notificaciones",
  "configuracion-canales",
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

/**
 * Pantallas Access que el guardia opera en la garita (seccion 04: invitacion,
 * unidad destino, validacion, entrada/salida y evidencia). El resto del
 * dominio (visitantes, cupos, dispositivos) es del administrador.
 */
const GUARDIA_ACCESS_SCREENS = [
  "puntos-acceso",
  "sesiones-dispositivos",
  "eventos-de-acceso",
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

/**
 * Pantallas del dominio Comunicaciones (M07): administrador y tesoreria
 * (seccion 04/05: recordatorios y avisos asociados a la cartera). La
 * bitacora de auditoria (A03) NO entra aqui: es de administrador.
 */
const COMUNICACIONES_SCREENS = [
  "plantillas-notificacion",
  "notificaciones",
  "deliveries-notificaciones",
  "consentimientos-notificaciones",
  "configuracion-canales",
] as const;

/** Invitaciones que el residente puede gestionar desde su portal. */
const RESIDENTE_ACCESS_SCREENS = [
  "invitaciones",
  "credenciales-qr",
  "cupos-invitaciones",
] as const;

/** Estado de cuenta y reporte de pagos del portal residente. */
const RESIDENTE_BILLING_SCREENS = ["cargos", "pagos"] as const;

/** Expediente y solicitudes disponibles al propietario/inquilino. */
const RESIDENTE_SOPORTE_SCREENS = [
  "documentos",
  "adjuntos",
  "permisos-documentos",
  "tickets",
  "adjuntos-tickets",
] as const;

export type PermissionAction = "read" | "create" | "update" | "delete";

const SUPERADMIN_SCREENS = [
  ...SAAS_SCREENS,
  "puntos-acceso",
  "dispositivos-acceso",
  "guardias-puntos-acceso",
  "sesiones-dispositivos",
  "auditorias-eventos",
] as const;

const ENTITY_ACCESS: Record<RoleCode, readonly string[]> = {
  // Superadmin: SaaS y soporte tecnico auditado; sin pagos comunitarios ni
  // detalle rutinario de visitantes e invitaciones (seccion 04).
  superadmin: SUPERADMIN_SCREENS,
  // Administrador: todo lo de su comunidad; NO gestiona SaaS/M10.
  administrador: ALL_SCREENS.filter(
    (slug) => !SAAS_SCREENS.includes(slug as (typeof SAAS_SCREENS)[number])
  ),
  // Tesoreria: cobros, conciliacion y cartera (04) -> M03/M04 (Cobranzas)
  // y recordatorios de la misma cartera -> M07 (Comunicaciones).
  // Los informes de cartera (M05) siguen pendientes de endpoints.
  tesoreria: [...COBRANZAS_SCREENS, ...COMUNICACIONES_SCREENS],
  // Directiva: indicadores e informes; solo lectura (04) -> M05 pendiente.
  directiva: [],
  // Residentes: invitados QR y su expediente/soporte comunitario.
  propietario: [
    ...RESIDENTE_BILLING_SCREENS,
    ...RESIDENTE_ACCESS_SCREENS,
    ...RESIDENTE_SOPORTE_SCREENS,
  ],
  inquilino: [
    ...RESIDENTE_BILLING_SCREENS,
    ...RESIDENTE_ACCESS_SCREENS,
    ...RESIDENTE_SOPORTE_SCREENS,
  ],
  // Guardia: garita y bitacora de Access (04); nunca datos financieros,
  // cupos ni administracion (prohibicion explicita del perfil).
  guardia: GUARDIA_ACCESS_SCREENS,
  desconocido: [],
};

/** true si el rol tiene la accion indicada en la pantalla. */
export function canAccessEntity(
  slug: string,
  role: RoleCode,
  permissions?: readonly string[],
  action: PermissionAction = "read"
): boolean {
  if (slug === "configuracion-canales") return role === "administrador";
  if (permissions) return permissions.includes(`${slug}:${action}`);
  return ENTITY_ACCESS[role].includes(slug);
}

/** Secciones de navegacion con las pantallas visibles para el rol. */
export function visibleSections(
  role: RoleCode,
  permissions?: readonly string[]
): NavSection[] {
  const used = new Set<string>();
  return NAV_SECTIONS.map((section) => ({
    ...section,
    slugs: section.slugs.filter((slug) => {
      if (used.has(slug) || !canAccessEntity(slug, role, permissions)) return false;
      used.add(slug);
      return true;
    }),
  })).filter((section) => section.slugs.length > 0);
}

/** Modulos que el perfil puede usar (seccion 04/05). */
export function modulesForRole(role: RoleCode): ModuleDef[] {
  return MODULES.filter((module) => module.audience.includes(role));
}

/**
 * Modulos del perfil con pantallas reales disponibles hoy: ademas de tener
 * pantallas, el rol debe poder abrir al menos una de ellas.
 */
export function availableModules(
  role: RoleCode,
  permissions?: readonly string[]
): ModuleDef[] {
  return modulesForRole(role).filter(
    (module) =>
      module.screens.length > 0 &&
      module.screens.some((slug) => canAccessEntity(slug, role, permissions))
  );
}
