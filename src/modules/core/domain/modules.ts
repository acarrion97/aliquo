import type { RoleCode } from "@/modules/core/domain/roles";

/**
 * Catalogo de modulos segun el Documento Maestro v2.0, seccion 05
 * (Modulos de la plataforma y prioridades) y perfil de uso segun seccion 04.
 *
 * `screens` lista las pantallas REALES disponibles hoy (CRUD de la Plataforma
 * Base). Los modulos con `screens` vacio estan pendientes de endpoints del
 * backend y NO se muestran como funcionalidad terminada.
 */
export type ModuleId =
  | "M01" | "M02" | "M03" | "M04" | "M05" | "M06"
  | "M07" | "M08" | "M09" | "M10" | "M11" | "M12"
  | "A01" | "A02" | "A03" | "A04";

export type Priority = "P0" | "P1" | "P2";

export type ModuleDef = {
  id: ModuleId;
  /** Nombre corto (seccion 05). */
  label: string;
  /** Funcionalidad principal resumida del documento. */
  summary: string;
  priority: Priority;
  /** Perfiles que usan el modulo (secciones 04, 05 y A01). */
  audience: RoleCode[];
  /** Slugs de pantallas reales disponibles hoy (vacio = pendiente). */
  screens: string[];
};

export const MODULES: ModuleDef[] = [
  {
    id: "M01",
    label: "Urbanizaciones",
    summary: "Alta, configuración, cuentas receptoras y políticas.",
    priority: "P0",
    audience: ["superadmin", "administrador"],
    screens: ["comunidades", "cuentas-receptoras"],
  },
  {
    id: "M02",
    label: "Propiedades / personas",
    summary: "Importación CSV, vínculos, ocupantes, autorizaciones.",
    priority: "P0",
    audience: ["superadmin", "administrador"],
    screens: ["personas", "usuarios", "unidades", "relaciones-unidad", "importaciones", "errores-importacion"],
  },
  {
    id: "M03",
    label: "Motor de alícuotas",
    summary: "Cargos recurrentes idempotentes, vencimientos y ajustes.",
    priority: "P0",
    audience: ["administrador", "tesoreria"],
    screens: [
      "conceptos-cobro",
      "tarifas",
      "emisiones-periodos",
      "cargos",
      "ajustes-de-cargos",
    ],
  },
  {
    id: "M04",
    label: "Pagos / comprobantes",
    summary: "Carga, aprobación, rechazo, abonos y reversión.",
    priority: "P0",
    audience: ["administrador", "tesoreria"],
    screens: [
      "pagos",
      "asignaciones-pagos",
      "pagos-eventos",
      "creditos-unidades",
    ],
  },
  {
    id: "M05",
    label: "Cartera / informes",
    summary: "Dashboard, reportes, deuda y exportaciones.",
    priority: "P0",
    audience: ["administrador", "tesoreria", "directiva"],
    screens: [],
  },
  {
    id: "M06",
    label: "Portal del residente",
    summary: "Estado de cuenta, pagos, documentos y solicitudes.",
    priority: "P0",
    audience: ["propietario", "inquilino"],
    screens: [],
  },
  {
    id: "A01",
    label: "ALIQUO Access QR",
    summary: "Invitaciones únicas, ventanas de validez y revocación.",
    priority: "P0",
    audience: [
      "superadmin",
      "administrador",
      "guardia",
      "propietario",
      "inquilino",
    ],
    screens: [
      "visitantes",
      "invitaciones",
      "credenciales-qr",
      "cupos-invitaciones",
      "movimientos-cupos",
    ],
  },
  {
    id: "A02",
    label: "Garita supervisada",
    summary: "Escaneo online, validación, entrada y salida.",
    priority: "P0",
    audience: ["superadmin", "administrador", "guardia"],
    screens: [
      "puntos-acceso",
      "dispositivos-acceso",
      "guardias-puntos-acceso",
      "sesiones-dispositivos",
      "eventos-de-acceso",
      "media-acceso",
    ],
  },
  {
    id: "A03",
    label: "Bitácora y alertas",
    summary: "Trazabilidad, reportes y avisos al residente.",
    priority: "P1",
    audience: ["superadmin", "administrador", "guardia", "propietario", "inquilino"],
    screens: ["auditorias-eventos"],
  },
  {
    id: "M07",
    label: "Recordatorios",
    summary: "Correo y registro de notificaciones; WhatsApp posterior.",
    priority: "P1",
    audience: ["superadmin", "administrador", "tesoreria"],
    screens: [
      "plantillas-notificacion",
      "notificaciones",
      "deliveries-notificaciones",
      "consentimientos-notificaciones",
    ],
  },
  {
    id: "M08",
    label: "Expediente documental",
    summary: "Contratos y documentos privados por unidad.",
    priority: "P1",
    audience: ["administrador", "propietario", "inquilino"],
    screens: ["documentos", "adjuntos", "permisos-documentos"],
  },
  {
    id: "M09",
    label: "Solicitudes comunitarias",
    summary: "Tickets con responsables, fotos y seguimiento.",
    priority: "P1",
    audience: ["administrador", "propietario", "inquilino"],
    screens: ["tickets", "tickets-eventos", "adjuntos-tickets"],
  },
  {
    id: "M10",
    label: "SaaS / suscripciones",
    summary: "Planes, límites, organizaciones, garitas y facturación.",
    priority: "P1",
    audience: ["superadmin"],
    screens: [
      "empresas",
      "planes-suscripcion",
      "caracteristicas",
      "caracteristicas-planes",
      "suscripciones",
      "suscripciones-complementos",
      "facturas-suscripcion",
      "pagos-suscripcion",
    ],
  },
  {
    id: "M11",
    label: "Reservas y comunidad",
    summary: "Amenidades, avisos y votaciones según reglamentos.",
    priority: "P2",
    audience: ["administrador", "directiva", "propietario", "inquilino"],
    screens: [],
  },
  {
    id: "A04",
    label: "Access avanzado",
    summary: "Offline controlado, multiuso y barreras compatibles.",
    priority: "P2",
    audience: ["administrador", "guardia"],
    screens: [],
  },
  {
    id: "M12",
    label: "Integraciones financieras",
    summary: "Pagos recurrentes y conciliación bancaria automática.",
    priority: "P2",
    audience: ["superadmin", "administrador"],
    screens: [],
  },
];
