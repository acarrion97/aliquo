import type { Dict } from "@/lib/i18n/dictionaries";

export type FieldKey = keyof Dict["fields"];
export type EntityType =
  | "text"
  | "email"
  | "number"
  | "boolean"
  | "date"
  | "json"
  | "select"
  | "relation"
  | "adjunto";

export type FieldCfg = {
  key: FieldKey;
  type: EntityType;
  required?: boolean;
  options?: string[];
  /** Si true, se extrae automaticamente desde el archivo cargado (adjuntos). */
  autoFromFile?: boolean;
};

export type ColumnCfg = {
  key: FieldKey;
  /** text (por defecto) | date | datetime | boolean | money | number | badge | relation | json */
  kind?:
    | "text"
    | "date"
    | "datetime"
    | "boolean"
    | "money"
    | "number"
    | "badge"
    | "relation"
    | "json";
};

export type RelationRow = Record<string, unknown>;

export type RelationCfg = {
  entity: string;
  idKey: string;
  format: (row: RelationRow) => string;
};

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}

export const RELATIONS: Partial<Record<FieldKey, RelationCfg>> = {
  empresa_id: {
    entity: "empresas",
    idKey: "empresa_id",
    format: (r) => str(r.nombre_comercial) || str(r.razon_social) || str(r.ruc),
  },
  comunidad_id: {
    entity: "comunidades",
    idKey: "comunidad_id",
    format: (r) => str(r.nombre) || str(r.razon_social),
  },
  persona_id: {
    entity: "personas",
    idKey: "persona_id",
    format: (r) =>
      [str(r.nombres), str(r.apellidos)].filter(Boolean).join(" ") ||
      str(r.email) ||
      str(r.numero_identificacion),
  },
  usuario_id: {
    entity: "usuarios",
    idKey: "usuario_id",
    format: (r) =>
      str(r.nombre_usuario)
        ? str(r.email)
          ? `${str(r.nombre_usuario)} (${str(r.email)})`
          : str(r.nombre_usuario)
        : str(r.email),
  },
  creado_por: {
    entity: "usuarios",
    idKey: "usuario_id",
    format: (r) => str(r.nombre_usuario) || str(r.email),
  },
  unidad_id: {
    entity: "unidades",
    idKey: "unidad_id",
    format: (r) =>
      str(r.torre_bloque)
        ? `${str(r.nombre) || str(r.codigo)} · ${str(r.torre_bloque)}`
        : str(r.nombre) || str(r.codigo),
  },
  rol_id: {
    entity: "roles",
    idKey: "rol_id",
    format: (r) => str(r.nombre),
  },
  permiso_id: {
    entity: "permisos",
    idKey: "permiso_id",
    format: (r) => str(r.nombre),
  },
  importacion_id: {
    entity: "importaciones",
    idKey: "importacion_id",
    format: (r) =>
      str(r.estado) ? `${str(r.tipo)} (${str(r.estado)})` : str(r.tipo),
  },
  // --- Suscripciones SaaS (Documento Maestro v2.3, seccion 10.2) ---
  plan_suscripcion_id: {
    entity: "planes-suscripcion",
    idKey: "plan_suscripcion_id",
    format: (r) =>
      str(r.codigo_plan)
        ? str(r.nombre)
          ? `${str(r.codigo_plan)} · ${str(r.nombre)}`
          : str(r.codigo_plan)
        : str(r.nombre),
  },
  suscripcion_id: {
    entity: "suscripciones",
    idKey: "suscripcion_id",
    format: (r) =>
      [`#${str(r.suscripcion_id)}`, str(r.estado)]
        .filter(Boolean)
        .join(" · "),
  },
  caracteristica_id: {
    entity: "caracteristicas",
    idKey: "caracteristica_id",
    format: (r) =>
      str(r.codigo)
        ? str(r.nombre)
          ? `${str(r.codigo)} · ${str(r.nombre)}`
          : str(r.codigo)
        : str(r.nombre),
  },
  factura_suscripcion_id: {
    entity: "facturas-suscripcion",
    idKey: "factura_suscripcion_id",
    format: (r) =>
      [
        str(r.periodo) ? `#${str(r.factura_suscripcion_id)}` : "",
        str(r.estado),
      ]
        .filter(Boolean)
        .join(" · ") || `#${str(r.factura_suscripcion_id)}`,
  },
  confirmado_por: {
    entity: "usuarios",
    idKey: "usuario_id",
    format: (r) =>
      str(r.nombre_usuario)
        ? str(r.email)
          ? `${str(r.nombre_usuario)} (${str(r.email)})`
          : str(r.nombre_usuario)
        : str(r.email),
  },
  // --- Cobranzas (Documento Maestro v2.3, seccion 10.3) ---
  concepto_id: {
    entity: "conceptos-cobro",
    idKey: "concepto_id",
    format: (r) =>
      str(r.codigo)
        ? str(r.nombre)
          ? `${str(r.codigo)} · ${str(r.nombre)}`
          : str(r.codigo)
        : str(r.nombre),
  },
  tarifa_id: {
    entity: "tarifas",
    idKey: "tarifa_id",
    format: (r) => str(r.nombre) || `#${str(r.tarifa_id)}`,
  },
  cuenta_receptora_id: {
    entity: "cuentas-receptoras",
    idKey: "cuenta_receptora_id",
    format: (r) =>
      str(r.banco)
        ? str(r.numero_cuenta)
          ? `${str(r.banco)} · ${str(r.numero_cuenta)}`
          : str(r.banco)
        : str(r.titular),
  },
  emision_periodo_id: {
    entity: "emisiones-periodos",
    idKey: "emision_periodo_id",
    format: (r) =>
      str(r.periodo)
        ? `#${str(r.emision_periodo_id)} · ${str(r.periodo)}`
        : `#${str(r.emision_periodo_id)}`,
  },
  cargo_id: {
    entity: "cargos",
    idKey: "cargo_id",
    format: (r) =>
      [`#${str(r.cargo_id)}`, str(r.estado)].filter(Boolean).join(" · ") ||
      `#${str(r.cargo_id)}`,
  },
  pago_id: {
    entity: "pagos",
    idKey: "pago_id",
    format: (r) =>
      [`#${str(r.pago_id)}`, str(r.estado)].filter(Boolean).join(" · ") ||
      `#${str(r.pago_id)}`,
  },
  credito_unidad_id: {
    entity: "creditos-unidades",
    idKey: "credito_unidad_id",
    format: (r) =>
      [`#${str(r.credito_unidad_id)}`, str(r.estado)]
        .filter(Boolean)
        .join(" · ") || `#${str(r.credito_unidad_id)}`,
  },
  reversa_de_id: {
    entity: "pagos",
    idKey: "pago_id",
    format: (r) =>
      [`#${str(r.pago_id)}`, str(r.estado)].filter(Boolean).join(" · ") ||
      `#${str(r.pago_id)}`,
  },
  reportado_por: {
    entity: "usuarios",
    idKey: "usuario_id",
    format: (r) =>
      str(r.nombre_usuario)
        ? str(r.email)
          ? `${str(r.nombre_usuario)} (${str(r.email)})`
          : str(r.nombre_usuario)
        : str(r.email),
  },
  revisado_por: {
    entity: "usuarios",
    idKey: "usuario_id",
    format: (r) =>
      str(r.nombre_usuario)
        ? str(r.email)
          ? `${str(r.nombre_usuario)} (${str(r.email)})`
          : str(r.nombre_usuario)
        : str(r.email),
  },
  ejecutada_por: {
    entity: "usuarios",
    idKey: "usuario_id",
    format: (r) =>
      str(r.nombre_usuario)
        ? str(r.email)
          ? `${str(r.nombre_usuario)} (${str(r.email)})`
          : str(r.nombre_usuario)
        : str(r.email),
  },
  actor_id: {
    entity: "usuarios",
    idKey: "usuario_id",
    format: (r) =>
      str(r.nombre_usuario)
        ? str(r.email)
          ? `${str(r.nombre_usuario)} (${str(r.email)})`
          : str(r.nombre_usuario)
        : str(r.email),
  },
  responsable_persona_id: {
    entity: "personas",
    idKey: "persona_id",
    format: (r) =>
      [str(r.nombres), str(r.apellidos)].filter(Boolean).join(" ") ||
      str(r.email) ||
      str(r.numero_identificacion),
  },
  // --- ALIQUO Access (Documento Maestro v2.3, seccion 10.4) ---
  visitante_id: {
    entity: "visitantes",
    idKey: "visitante_id",
    format: (r) =>
      [str(r.nombres), str(r.apellidos)].filter(Boolean).join(" ") ||
      `#${str(r.visitante_id)}`,
  },
  invitacion_id: {
    entity: "invitaciones",
    idKey: "invitacion_id",
    format: (r) =>
      [`#${str(r.invitacion_id)}`, str(r.tipo_invitacion)]
        .filter(Boolean)
        .join(" · ") || `#${str(r.invitacion_id)}`,
  },
  relacion_unidad_id: {
    entity: "relaciones-unidad",
    idKey: "relacion_unidad_id",
    format: (r) => `#${str(r.relacion_unidad_id)}`,
  },
  punto_acceso_id: {
    entity: "puntos-acceso",
    idKey: "punto_acceso_id",
    format: (r) => str(r.nombre) || `#${str(r.punto_acceso_id)}`,
  },
  dispositivo_acceso_id: {
    entity: "dispositivos-acceso",
    idKey: "dispositivo_acceso_id",
    format: (r) =>
      str(r.nombre) || str(r.codigo) || `#${str(r.dispositivo_acceso_id)}`,
  },
  sesion_dispositivo_id: {
    entity: "sesiones-dispositivos",
    idKey: "sesion_dispositivo_id",
    format: (r) =>
      [str(r.inicio), str(r.user_agent)].filter(Boolean).join(" · ") ||
      `#${str(r.sesion_dispositivo_id)}`,
  },
  credencial_qr_id: {
    entity: "credenciales-qr",
    idKey: "credencial_qr_id",
    format: (r) => `#${str(r.credencial_qr_id)}`,
  },
  cupo_invitacion_id: {
    entity: "cupos-invitaciones",
    idKey: "cupo_invitacion_id",
    format: (r) =>
      [
        str(r.tipo_invitacion),
        str(r.limite_mensual) ? `máx. ${str(r.limite_mensual)}` : "",
      ]
        .filter(Boolean)
        .join(" · ") || `#${str(r.cupo_invitacion_id)}`,
  },
  evento_acceso_id: {
    entity: "eventos-de-acceso",
    idKey: "evento_acceso_id",
    format: (r) =>
      [`#${str(r.evento_acceso_id)}`, str(r.tipo_evento)]
        .filter(Boolean)
        .join(" · ") || `#${str(r.evento_acceso_id)}`,
  },
  evento_origen_id: {
    entity: "eventos-de-acceso",
    idKey: "evento_acceso_id",
    format: (r) => `#${str(r.evento_acceso_id)}`,
  },
  guardia_usuario_id: {
    entity: "usuarios",
    idKey: "usuario_id",
    format: (r) =>
      str(r.nombre_usuario)
        ? str(r.email)
          ? `${str(r.nombre_usuario)} (${str(r.email)})`
          : str(r.nombre_usuario)
        : str(r.email),
  },
  cancelada_por: {
    entity: "usuarios",
    idKey: "usuario_id",
    format: (r) =>
      str(r.nombre_usuario)
        ? str(r.email)
          ? `${str(r.nombre_usuario)} (${str(r.email)})`
          : str(r.nombre_usuario)
        : str(r.email),
  },
  // --- Documentos y soporte (Documento Maestro v2.3, seccion 10.5) ---
  documento_id: {
    entity: "documentos",
    idKey: "documento_id",
    format: (r) =>
      [str(r.titulo), str(r.tipo)].filter(Boolean).join(" · ") ||
      `#${str(r.documento_id)}`,
  },
  adjunto_id: {
    entity: "adjuntos",
    idKey: "adjunto_id",
    format: (r) =>
      [str(r.storage_path), str(r.estado_escaneo)]
        .filter(Boolean)
        .join(" · ") || `#${str(r.adjunto_id)}`,
  },
  ticket_id: {
    entity: "tickets",
    idKey: "ticket_id",
    format: (r) =>
      [`#${str(r.ticket_id)}`, str(r.titulo)].filter(Boolean).join(" · ") ||
      `#${str(r.ticket_id)}`,
  },
  subido_por: {
    entity: "usuarios",
    idKey: "usuario_id",
    format: (r) =>
      str(r.nombre_usuario)
        ? str(r.email)
          ? `${str(r.nombre_usuario)} (${str(r.email)})`
          : str(r.nombre_usuario)
        : str(r.email),
  },
  otorgado_por: {
    entity: "usuarios",
    idKey: "usuario_id",
    format: (r) =>
      str(r.nombre_usuario)
        ? str(r.email)
          ? `${str(r.nombre_usuario)} (${str(r.email)})`
          : str(r.nombre_usuario)
        : str(r.email),
  },
  solicitante_id: {
    entity: "usuarios",
    idKey: "usuario_id",
    format: (r) =>
      str(r.nombre_usuario)
        ? str(r.email)
          ? `${str(r.nombre_usuario)} (${str(r.email)})`
          : str(r.nombre_usuario)
        : str(r.email),
  },
  responsable_id: {
    entity: "usuarios",
    idKey: "usuario_id",
    format: (r) =>
      str(r.nombre_usuario)
        ? str(r.email)
          ? `${str(r.nombre_usuario)} (${str(r.email)})`
          : str(r.nombre_usuario)
        : str(r.email),
  },
  // --- Comunicaciones y auditoria (Documento Maestro v2.3, seccion 10.6) ---
  plantilla_notificacion_id: {
    entity: "plantillas-notificacion",
    idKey: "plantilla_notificacion_id",
    format: (r) =>
      str(r.codigo)
        ? str(r.asunto)
          ? `${str(r.codigo)} · ${str(r.asunto)}`
          : str(r.codigo)
        : str(r.asunto),
  },
  notificacion_id: {
    entity: "notificaciones",
    idKey: "notificacion_id",
    format: (r) =>
      [`#${str(r.notificacion_id)}`, str(r.titulo), str(r.estado)]
        .filter(Boolean)
        .join(" · "),
  },
};

export type DetailTabCfg = {
  /** Slug de la entidad hija / bitacora / detalle. */
  slug: string;
  /** Columna FK en la entidad hija que apunta al ID del registro padre. */
  foreignKey: FieldKey;
};

export type EntityCfg = {
  slug: string;
  idKey: FieldKey;
  columns: ColumnCfg[];
  /** Campos escribiles: allowlist del API (handlers.go). */
  createFields: FieldCfg[];
  /** Campos editables por el operador; omitido conserva el formulario completo. */
  updateFields?: FieldCfg[];
  /** Si true, la entidad es append-only (no permite borrado). */
  immutable?: boolean;
  /** Si true, los registros se generan automaticamente en servidor (solo lectura en UI). */
  readOnly?: boolean;
  /** Pestanas de detalle/bitacora mostradas dentro del Drawer del registro padre. */
  detailTabs?: DetailTabCfg[];
};

const ESTADO = ["activo", "inactivo"];
const ESTADO_SUSCRIPCION = ["activo", "suspendido", "finalizado"];
const ESTADO_FACTURACION = ["pendiente", "vigente", "vencida", "suspendida"];
const ESTADO_FACTURA = ["pendiente", "pagada", "vencida", "anulada"];
const ESTADO_PAGO = ["pendiente", "confirmado", "rechazado"];
const PERIODO_PAGO = ["mensual", "anual"];
// Cobranzas (Documento Maestro v2.3, seccion 10.3). Los catalogos de tipos
// y estados figuran como "pendientes" en el documento: se proponen aqui.
const ESTADO_CARGO = ["pendiente", "parcial", "pagado", "vencido", "anulado"];
const ESTADO_EMISION = ["pendiente", "completado", "error"];
const ESTADO_AJUSTE = ["pendiente", "aprobado", "rechazado"];
const ESTADO_PAGO_COBRANZA = [
  "reportado",
  "en_revision",
  "rechazado",
  "confirmado",
  "revertido",
];
const ESTADO_ASIGNACION = ["aplicada", "revertida"];
const ESTADO_CREDITO = ["activo", "agotado", "revertido"];
const TIPO_CONCEPTO = ["alicuota", "cuota", "extraordinario", "mora", "servicio"];
const TIPO_CARGO = ["ordinario", "extraordinario", "mora", "ajuste"];
const TIPO_AJUSTE = ["descuento", "recargo", "anulacion", "correccion"];
const METODO_PAGO = ["transferencia", "deposito", "efectivo", "cheque", "tarjeta"];
const TIPO_CUENTA = ["corriente", "ahorro", "otro"];
const FRECUENCIA = ["mensual", "bimestral", "trimestral", "semestral", "anual"];
// ALIQUO Access (Documento Maestro v2.3, seccion 10.4). Los catalogos de
// estados y tipos figuran como "pendientes" en el documento: se proponen aqui.
const TIPO_VISITANTE = ["particular", "proveedor", "servicio", "delivery"];
const TIPO_IDENTIFICACION_VISITANTE = ["CI", "RUC", "PAS", "CE"];
const TIPO_INVITACION = ["puntual", "recurrente", "evento"];
const ESTADO_CREDENCIAL = ["activo", "agotado", "vencido", "revocado"];
const TIPO_PUNTO_ACCESO = ["garita", "porton", "vehicular", "peatonal"];
const ESTADO_SESION = ["activa", "cerrada"];
const MOTIVO_CIERRE_SESION = ["logout", "timeout", "revocacion", "error"];
const TIPO_EVENTO_ACCESO = ["entrada", "salida", "denegado", "revocado"];
const MOTIVO_MOVIMIENTO_CUPO = [
  "manual",
  "excepcion",
  "devolucion",
  "ajuste",
];
const TIPO_ARCHIVO_ACCESO = ["foto", "video", "documento"];
const ESTADO_MEDIA = ["disponible", "retenida", "eliminada"];
// Documentos y soporte (Documento Maestro v2.3, seccion 10.5). Los catalogos
// de tipos, estados y categorias figuran como "pendientes" en el documento:
// se proponen aqui.
const TIPO_DOCUMENTO = ["contrato", "acta", "reglamento", "comprobante", "otro"];
const ESTADO_ESCANEO = ["pendiente", "aprobado", "rechazado"];
const ESTADO_TICKET = ["abierto", "en_proceso", "resuelto", "cerrado"];
const PRIORIDAD_TICKET = ["baja", "media", "alta", "urgente"];
const CATEGORIA_TICKET = [
  "mantenimiento",
  "seguridad",
  "administrativo",
  "queja",
  "otro",
];
// Comunicaciones y auditoria (Documento Maestro v2.3, seccion 10.6). Los
// catalogos de canal, tipo y estados figuran como "pendientes" o "por
// definir" en el documento: se proponen aqui.
const CANAL_COMUNICACION = ["correo", "whatsapp", "sms", "push"];
const TIPO_NOTIFICACION = [
  "recordatorio",
  "cobranza",
  "acceso",
  "sistema",
  "ticket",
];
const ESTADO_PLANTILLA = ["borrador", "activa", "inactiva"];
const ESTADO_NOTIFICACION = [
  "programada",
  "pendiente",
  "enviada",
  "fallida",
  "cancelada",
];
const ESTADO_DELIVERY = ["pendiente", "enviado", "fallido", "reintentado"];
// Zonas horarias IANA para comunidades (seccion 06: persistir en UTC y
// mostrar America/Guayaquil). Mercado inicial Ecuador, asi que Guayaquil
// encabeza la lista; el resto cubre Latinoamerica y las zonas mas comunes.
const ZONAS_HORARIAS = [
  "America/Guayaquil",
  "UTC",
  "America/Bogota",
  "America/Lima",
  "America/Caracas",
  "America/La_Paz",
  "America/Santiago",
  "America/Argentina/Buenos_Aires",
  "America/Montevideo",
  "America/Asuncion",
  "America/Cochabamba",
  "America/Sao_Paulo",
  "America/Mexico_City",
  "America/Panama",
  "America/Costa_Rica",
  "America/Managua",
  "America/El_Salvador",
  "America/Tegucigalpa",
  "America/Guatemala",
  "America/Santo_Domingo",
  "America/Port-au-Prince",
  "America/Havana",
  "America/Jamaica",
  "America/Puerto_Rico",
  "America/Nassau",
  "America/Cayman",
  "America/Curacao",
  "America/Port_of_Spain",
  "America/Barbados",
  "Europe/Madrid",
  "Europe/London",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
];

export const ENTITIES: Record<string, EntityCfg> = {
  empresas: {
    slug: "empresas",
    idKey: "empresa_id",
    columns: [
      { key: "empresa_id", kind: "number" },
      { key: "nombre_comercial" },
      { key: "razon_social" },
      { key: "ruc" },
      { key: "estado", kind: "badge" },
      { key: "fecha_creacion", kind: "date" },
    ],
    createFields: [
      { key: "nombre_comercial", type: "text", required: true },
      { key: "razon_social", type: "text", required: true },
      { key: "ruc", type: "text", required: true },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  comunidades: {
    slug: "comunidades",
    idKey: "comunidad_id",
    columns: [
      { key: "comunidad_id", kind: "number" },
      { key: "nombre" },
      { key: "empresa_id", kind: "relation" },
      { key: "dia_vencimiento_defecto", kind: "number" },
      { key: "zona_horaria" },
      { key: "mora_habilitada", kind: "boolean" },
      { key: "estado", kind: "badge" },
    ],
    createFields: [
      { key: "nombre", type: "text", required: true },
      { key: "razon_social", type: "text", required: true },
      { key: "ruc", type: "text" },
      { key: "empresa_id", type: "relation", required: true },
      { key: "dia_vencimiento_defecto", type: "number", required: true },
      { key: "zona_horaria", type: "select", required: true, options: ZONAS_HORARIAS },
      { key: "mora_habilitada", type: "boolean", required: true },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  usuarios: {
    slug: "usuarios",
    idKey: "usuario_id",
    columns: [
      { key: "usuario_id", kind: "number" },
      { key: "nombre_usuario" },
      { key: "email" },
      { key: "empresa_id", kind: "relation" },
      { key: "persona_id", kind: "relation" },
      { key: "estado", kind: "badge" },
    ],
    createFields: [
      { key: "nombre_usuario", type: "text", required: true },
      { key: "email", type: "email", required: true },
      { key: "empresa_id", type: "relation", required: true },
      { key: "persona_id", type: "relation", required: true },
      {
        key: "password_temporal_hasta",
        type: "date",
        required: true,
      },
      { key: "estado", type: "select", options: ESTADO },
    ],
  },
  personas: {
    slug: "personas",
    idKey: "persona_id",
    columns: [
      { key: "persona_id", kind: "number" },
      { key: "nombres" },
      { key: "apellidos" },
      { key: "numero_identificacion" },
      { key: "email" },
      { key: "empresa_id", kind: "relation" },
      { key: "estado", kind: "badge" },
    ],
    createFields: [
      { key: "nombres", type: "text", required: true },
      { key: "apellidos", type: "text" },
      { key: "genero", type: "select", options: ["femenino", "masculino", "otro"] },
      {
        key: "tipo_identificacion",
        type: "select",
        required: true,
        options: ["CI", "RUC", "PAS", "CE"],
      },
      { key: "numero_identificacion", type: "text" },
      { key: "email", type: "email", required: true },
      { key: "empresa_id", type: "relation", required: true },
      { key: "telefono", type: "text", required: true },
      { key: "estado", type: "select", options: ESTADO },
    ],
  },
  unidades: {
    slug: "unidades",
    idKey: "unidad_id",
    detailTabs: [
      { slug: "relaciones-unidad", foreignKey: "unidad_id" },
      { slug: "cargos", foreignKey: "unidad_id" },
      { slug: "pagos", foreignKey: "unidad_id" },
      { slug: "invitaciones", foreignKey: "unidad_id" },
      { slug: "eventos-de-acceso", foreignKey: "unidad_id" },
      { slug: "documentos", foreignKey: "unidad_id" },
      { slug: "tickets", foreignKey: "unidad_id" },
    ],
    columns: [
      { key: "unidad_id", kind: "number" },
      { key: "nombre" },
      { key: "codigo" },
      { key: "tipo" },
      { key: "monto_base", kind: "money" },
      { key: "comunidad_id", kind: "relation" },
      { key: "estado", kind: "badge" },
    ],
    createFields: [
      { key: "nombre", type: "text", required: true },
      { key: "codigo", type: "text", required: true },
      { key: "tipo", type: "text", required: true },
      { key: "monto_base", type: "number", required: true },
      { key: "comunidad_id", type: "relation", required: true },
      { key: "dia_vencimiento", type: "number" },
      { key: "torre_bloque", type: "text", required: true },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  roles: {
    slug: "roles",
    idKey: "rol_id",
    detailTabs: [{ slug: "roles-permisos", foreignKey: "rol_id" }],
    columns: [
      { key: "rol_id", kind: "number" },
      { key: "nombre" },
      { key: "estado", kind: "badge" },
    ],
    createFields: [
      { key: "nombre", type: "text", required: true },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  permisos: {
    slug: "permisos",
    idKey: "permiso_id",
    columns: [
      { key: "permiso_id", kind: "number" },
      { key: "nombre" },
      { key: "estado", kind: "badge" },
    ],
    createFields: [
      { key: "nombre", type: "text", required: true },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  "roles-permisos": {
    slug: "roles-permisos",
    idKey: "rol_permiso_id",
    columns: [
      { key: "rol_permiso_id", kind: "number" },
      { key: "rol_id", kind: "relation" },
      { key: "permiso_id", kind: "relation" },
      { key: "estado", kind: "badge" },
    ],
    createFields: [
      { key: "rol_id", type: "relation", required: true },
      { key: "permiso_id", type: "relation", required: true },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  membresias: {
    slug: "membresias",
    idKey: "membresia_id",
    columns: [
      { key: "membresia_id", kind: "number" },
      { key: "usuario_id", kind: "relation" },
      { key: "comunidad_id", kind: "relation" },
      { key: "rol_id", kind: "relation" },
      { key: "vigente_desde", kind: "date" },
      { key: "vigente_hasta", kind: "date" },
      { key: "estado", kind: "badge" },
    ],
    createFields: [
      { key: "usuario_id", type: "relation", required: true },
      { key: "comunidad_id", type: "relation", required: true },
      { key: "rol_id", type: "relation", required: true },
      { key: "estado", type: "select", required: true, options: ESTADO },
      { key: "vigente_desde", type: "date", required: true },
      { key: "vigente_hasta", type: "date" },
    ],
  },
  "relaciones-unidad": {
    slug: "relaciones-unidad",
    idKey: "relacion_unidad_id",
    columns: [
      { key: "relacion_unidad_id", kind: "number" },
      { key: "persona_id", kind: "relation" },
      { key: "unidad_id", kind: "relation" },
      { key: "tipo" },
      { key: "es_responsable_pago", kind: "boolean" },
      { key: "estado", kind: "badge" },
    ],
    createFields: [
      { key: "persona_id", type: "relation", required: true },
      { key: "comunidad_id", type: "relation", required: true },
      { key: "unidad_id", type: "relation", required: true },
      { key: "tipo", type: "text", required: true },
      { key: "fecha_inicio", type: "date" },
      { key: "fecha_fin", type: "date" },
      { key: "es_responsable_pago", type: "boolean", required: true },
      { key: "puede_invitar", type: "boolean", required: true },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  importaciones: {
    slug: "importaciones",
    idKey: "importacion_id",
    readOnly: true,
    detailTabs: [{ slug: "errores-importacion", foreignKey: "importacion_id" }],
    columns: [
      { key: "importacion_id", kind: "number" },
      { key: "comunidad_id", kind: "relation" },
      { key: "adjunto_id", kind: "relation" },
      { key: "tipo" },
      { key: "filas_total", kind: "number" },
      { key: "filas_ok", kind: "number" },
      { key: "filas_error", kind: "number" },
      { key: "estado", kind: "badge" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "tipo", type: "text", required: true },
      { key: "adjunto_id", type: "adjunto", required: true },
      { key: "filas_total", type: "number", required: true },
      { key: "filas_ok", type: "number", required: true },
      { key: "filas_error", type: "number", required: true },
      { key: "creado_por", type: "relation", required: true },
      {
        key: "estado",
        type: "select",
        required: true,
        options: ["pendiente", "procesando", "completado", "error"],
      },
    ],
  },
  "errores-importacion": {
    slug: "errores-importacion",
    idKey: "importacion_error_id",
    columns: [
      { key: "importacion_error_id", kind: "number" },
      { key: "importacion_id", kind: "relation" },
      { key: "fila", kind: "number" },
      { key: "campo" },
      { key: "codigo" },
      { key: "mensaje" },
    ],
    createFields: [
      { key: "importacion_id", type: "relation", required: true },
      { key: "fila", type: "number", required: true },
      { key: "campo", type: "text", required: true },
      { key: "codigo", type: "text", required: true },
      { key: "mensaje", type: "text", required: true },
    ],
  },
  // --- Suscripciones SaaS (Documento Maestro v2.3, seccion 10.2) ---
  "planes-suscripcion": {
    slug: "planes-suscripcion",
    idKey: "plan_suscripcion_id",
    detailTabs: [{ slug: "caracteristicas-planes", foreignKey: "plan_suscripcion_id" }],
    columns: [
      { key: "plan_suscripcion_id", kind: "number" },
      { key: "codigo_plan" },
      { key: "nombre" },
      { key: "precio", kind: "money" },
      { key: "periodo_pago" },
      { key: "limite_unidad", kind: "number" },
      { key: "limite_garitas", kind: "number" },
      { key: "limite_mensual_de_qr", kind: "number" },
      { key: "limite_notification", kind: "number" },
      { key: "version", kind: "number" },
      { key: "estado", kind: "badge" },
      { key: "fecha_creacion", kind: "date" },
    ],
    createFields: [
      { key: "codigo_plan", type: "text", required: true },
      { key: "nombre", type: "text", required: true },
      { key: "precio", type: "number", required: true },
      { key: "periodo_pago", type: "select", required: true, options: PERIODO_PAGO },
      { key: "limite_unidad", type: "number", required: true },
      { key: "limite_garitas", type: "number", required: true },
      { key: "limite_mensual_de_qr", type: "number", required: true },
      { key: "limite_notification", type: "number", required: true },
      { key: "version", type: "number" },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  caracteristicas: {
    slug: "caracteristicas",
    idKey: "caracteristica_id",
    columns: [
      { key: "caracteristica_id", kind: "number" },
      { key: "codigo" },
      { key: "nombre" },
      { key: "unidad_medida" },
      { key: "estado", kind: "badge" },
    ],
    createFields: [
      { key: "codigo", type: "text", required: true },
      { key: "nombre", type: "text", required: true },
      { key: "unidad_medida", type: "text" },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  "caracteristicas-planes": {
    slug: "caracteristicas-planes",
    idKey: "caracteristica_plan_id",
    columns: [
      { key: "caracteristica_plan_id", kind: "number" },
      { key: "plan_suscripcion_id", kind: "relation" },
      { key: "caracteristica_id", kind: "relation" },
      { key: "habilitado", kind: "boolean" },
      { key: "estado", kind: "badge" },
      { key: "fecha_creacion", kind: "date" },
    ],
    createFields: [
      { key: "plan_suscripcion_id", type: "relation", required: true },
      { key: "caracteristica_id", type: "relation", required: true },
      { key: "habilitado", type: "boolean", required: true },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  suscripciones: {
    slug: "suscripciones",
    idKey: "suscripcion_id",
    detailTabs: [{ slug: "suscripciones-complementos", foreignKey: "suscripcion_id" }],
    columns: [
      { key: "suscripcion_id", kind: "number" },
      { key: "empresa_id", kind: "relation" },
      { key: "comunidad_id", kind: "relation" },
      { key: "plan_suscripcion_id", kind: "relation" },
      { key: "precio_contratado", kind: "money" },
      { key: "fecha_inicio", kind: "date" },
      { key: "fecha_fin", kind: "date" },
      { key: "estado_de_facturacion", kind: "badge" },
      { key: "estado", kind: "badge" },
    ],
    createFields: [
      { key: "empresa_id", type: "relation", required: true },
      { key: "comunidad_id", type: "relation", required: true },
      { key: "plan_suscripcion_id", type: "relation", required: true },
      { key: "precio_contratado", type: "number", required: true },
      { key: "fecha_inicio", type: "date", required: true },
      { key: "fecha_fin", type: "date" },
      { key: "estado_de_facturacion", type: "select", required: true, options: ESTADO_FACTURACION },
      { key: "estado", type: "select", required: true, options: ESTADO_SUSCRIPCION },
    ],
  },
  "suscripciones-complementos": {
    slug: "suscripciones-complementos",
    idKey: "suscripcion_complemento_id",
    columns: [
      { key: "suscripcion_complemento_id", kind: "number" },
      { key: "suscripcion_id", kind: "relation" },
      { key: "comunidad_id", kind: "relation" },
      { key: "codigo_modulo" },
      { key: "limite_garitas", kind: "number" },
      { key: "limite_qr_mensual", kind: "number" },
      { key: "precio_mensual", kind: "money" },
      { key: "fecha_inicio", kind: "date" },
      { key: "fecha_fin", kind: "date" },
      { key: "estado", kind: "badge" },
    ],
    createFields: [
      { key: "suscripcion_id", type: "relation", required: true },
      { key: "comunidad_id", type: "relation", required: true },
      { key: "codigo_modulo", type: "text", required: true },
      { key: "limite_garitas", type: "number", required: true },
      { key: "limite_qr_mensual", type: "number" },
      { key: "precio_mensual", type: "number" },
      { key: "fecha_inicio", type: "date", required: true },
      { key: "fecha_fin", type: "date" },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  "facturas-suscripcion": {
    slug: "facturas-suscripcion",
    idKey: "factura_suscripcion_id",
    columns: [
      { key: "factura_suscripcion_id", kind: "number" },
      { key: "suscripcion_id", kind: "relation" },
      { key: "periodo", kind: "date" },
      { key: "monto", kind: "money" },
      { key: "fecha_vencimiento", kind: "date" },
      { key: "estado", kind: "badge" },
      { key: "fecha_creacion", kind: "date" },
    ],
    createFields: [
      { key: "suscripcion_id", type: "relation", required: true },
      { key: "periodo", type: "date", required: true },
      { key: "monto", type: "number", required: true },
      { key: "fecha_vencimiento", type: "date", required: true },
      { key: "estado", type: "select", required: true, options: ESTADO_FACTURA },
    ],
  },
  "pagos-suscripcion": {
    slug: "pagos-suscripcion",
    idKey: "pago_suscripcion_id",
    columns: [
      { key: "pago_suscripcion_id", kind: "number" },
      { key: "factura_suscripcion_id", kind: "relation" },
      { key: "monto", kind: "money" },
      { key: "referencia" },
      { key: "estado", kind: "badge" },
      { key: "fecha_pago", kind: "date" },
      { key: "confirmado_por", kind: "relation" },
      { key: "fecha_confirmacion", kind: "datetime" },
    ],
    createFields: [
      { key: "factura_suscripcion_id", type: "relation", required: true },
      { key: "monto", type: "number", required: true },
      { key: "referencia", type: "text" },
      { key: "estado", type: "select", required: true, options: ESTADO_PAGO },
      { key: "fecha_pago", type: "date" },
      { key: "confirmado_por", type: "relation" },
      { key: "fecha_confirmacion", type: "date" },
    ],
  },
  // --- Cobranzas (Documento Maestro v2.3, seccion 10.3) ---
  "conceptos-cobro": {
    slug: "conceptos-cobro",
    idKey: "concepto_id",
    columns: [
      { key: "concepto_id", kind: "number" },
      { key: "comunidad_id", kind: "relation" },
      { key: "codigo" },
      { key: "nombre" },
      { key: "tipo" },
      { key: "estado", kind: "badge" },
      { key: "fecha_creacion", kind: "date" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "codigo", type: "text", required: true },
      { key: "nombre", type: "text", required: true },
      { key: "tipo", type: "select", required: true, options: TIPO_CONCEPTO },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  tarifas: {
    slug: "tarifas",
    idKey: "tarifa_id",
    columns: [
      { key: "tarifa_id", kind: "number" },
      { key: "nombre" },
      { key: "monto", kind: "money" },
      { key: "frecuencia" },
      { key: "dia_vencimiento", kind: "number" },
      { key: "concepto_id", kind: "relation" },
      { key: "unidad_id", kind: "relation" },
      { key: "vigencia_desde", kind: "date" },
      { key: "vigencia_hasta", kind: "date" },
      { key: "estado", kind: "badge" },
      { key: "fecha_modificacion", kind: "date" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "nombre", type: "text", required: true },
      { key: "monto", type: "number", required: true },
      { key: "frecuencia", type: "select", required: true, options: FRECUENCIA },
      { key: "dia_vencimiento", type: "number", required: true },
      { key: "vigencia_desde", type: "date", required: true },
      { key: "vigencia_hasta", type: "date" },
      { key: "concepto_id", type: "relation", required: true },
      { key: "unidad_id", type: "relation" },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  "cuentas-receptoras": {
    slug: "cuentas-receptoras",
    idKey: "cuenta_receptora_id",
    columns: [
      { key: "cuenta_receptora_id", kind: "number" },
      { key: "banco" },
      { key: "tipo_cuenta" },
      { key: "numero_cuenta" },
      { key: "titular" },
      { key: "identificacion_titular" },
      { key: "comunidad_id", kind: "relation" },
      { key: "estado", kind: "badge" },
      { key: "fecha_modificacion", kind: "date" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "banco", type: "text", required: true },
      { key: "tipo_cuenta", type: "select", required: true, options: TIPO_CUENTA },
      { key: "numero_cuenta", type: "text", required: true },
      { key: "titular", type: "text", required: true },
      { key: "identificacion_titular", type: "text", required: true },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  "emisiones-periodos": {
    slug: "emisiones-periodos",
    idKey: "emision_periodo_id",
    columns: [
      { key: "emision_periodo_id", kind: "number" },
      { key: "comunidad_id", kind: "relation" },
      { key: "periodo", kind: "date" },
      { key: "cargos_generados", kind: "number" },
      { key: "ejecutada_por", kind: "relation" },
      { key: "fecha_ejecucion", kind: "datetime" },
      { key: "estado", kind: "badge" },
      { key: "fecha_modificacion", kind: "date" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "periodo", type: "date", required: true },
      { key: "cargos_generados", type: "number", required: true },
      { key: "ejecutada_por", type: "relation", required: true },
      { key: "fecha_ejecucion", type: "date" },
      { key: "estado", type: "select", required: true, options: ESTADO_EMISION },
    ],
  },
  cargos: {
    slug: "cargos",
    idKey: "cargo_id",
    immutable: true,
    updateFields: [],
    detailTabs: [{ slug: "ajustes-de-cargos", foreignKey: "cargo_id" }],
    columns: [
      { key: "cargo_id", kind: "number" },
      { key: "periodo", kind: "date" },
      { key: "concepto_id", kind: "relation" },
      { key: "unidad_id", kind: "relation" },
      { key: "monto", kind: "money" },
      { key: "fecha_vencimiento", kind: "date" },
      { key: "tipo" },
      { key: "fecha_emision", kind: "date" },
      { key: "tarifa_id", kind: "relation" },
      { key: "emision_periodo_id", kind: "relation" },
      { key: "estado", kind: "badge" },
      { key: "fecha_modificacion", kind: "date" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "concepto_id", type: "relation", required: true },
      { key: "unidad_id", type: "relation", required: true },
      { key: "tarifa_id", type: "relation" },
      { key: "emision_periodo_id", type: "relation" },
      { key: "periodo", type: "date", required: true },
      { key: "fecha_emision", type: "date", required: true },
      { key: "fecha_vencimiento", type: "date", required: true },
      { key: "monto", type: "number", required: true },
      { key: "tipo", type: "select", required: true, options: TIPO_CARGO },
      { key: "responsable_persona_id", type: "relation" },
      { key: "estado", type: "select", required: true, options: ESTADO_CARGO },
    ],
  },
  "ajustes-de-cargos": {
    slug: "ajustes-de-cargos",
    idKey: "ajuste_cargo_id",
    columns: [
      { key: "ajuste_cargo_id", kind: "number" },
      { key: "cargo_id", kind: "relation" },
      { key: "tipo_ajuste" },
      { key: "monto", kind: "money" },
      { key: "razon" },
      { key: "creado_por", kind: "relation" },
      { key: "estado", kind: "badge" },
      { key: "fecha_modificacion", kind: "date" },
    ],
    createFields: [
      { key: "cargo_id", type: "relation", required: true },
      { key: "comunidad_id", type: "relation", required: true },
      { key: "tipo_ajuste", type: "select", required: true, options: TIPO_AJUSTE },
      { key: "monto", type: "number", required: true },
      { key: "razon", type: "text", required: true },
      { key: "creado_por", type: "relation", required: true },
      { key: "estado", type: "select", required: true, options: ESTADO_AJUSTE },
    ],
  },
  pagos: {
    slug: "pagos",
    idKey: "pago_id",
    immutable: true,
    updateFields: [
      { key: "metodo_pago", type: "select", required: true, options: METODO_PAGO },
      { key: "referencia", type: "text" },
      { key: "fecha_pago", type: "date" },
    ],
    detailTabs: [
      { slug: "asignaciones-pagos", foreignKey: "pago_id" },
      { slug: "pagos-eventos", foreignKey: "pago_id" },
      { slug: "adjuntos", foreignKey: "pago_id" },
    ],
    columns: [
      { key: "pago_id", kind: "number" },
      { key: "comunidad_id", kind: "relation" },
      { key: "unidad_id", kind: "relation" },
      { key: "monto", kind: "money" },
      { key: "metodo_pago" },
      { key: "fecha_pago", kind: "date" },
      { key: "cuenta_receptora_id", kind: "relation" },
      { key: "estado", kind: "badge" },
      { key: "fecha_reporte", kind: "datetime" },
      { key: "reportado_por", kind: "relation" },
      { key: "fecha_confirmacion", kind: "datetime" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "unidad_id", type: "relation", required: true },
      { key: "cuenta_receptora_id", type: "relation", required: true },
      { key: "monto", type: "number", required: true },
      { key: "metodo_pago", type: "select", required: true, options: METODO_PAGO },
      { key: "referencia", type: "text" },
      { key: "fecha_pago", type: "date" },
      { key: "fecha_reporte", type: "date", required: true },
      { key: "reportado_por", type: "relation", required: true },
      { key: "estado", type: "select", required: true, options: ["reportado"] },
    ],
  },
  "creditos-unidades": {
    slug: "creditos-unidades",
    idKey: "credito_unidad_id",
    immutable: true,
    updateFields: [],
    columns: [
      { key: "credito_unidad_id", kind: "number" },
      { key: "unidad_id", kind: "relation" },
      { key: "monto_original", kind: "money" },
      { key: "saldo", kind: "money" },
      { key: "pago_id", kind: "relation" },
      { key: "comunidad_id", kind: "relation" },
      { key: "estado", kind: "badge" },
      { key: "fecha_modificacion", kind: "date" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "unidad_id", type: "relation", required: true },
      { key: "pago_id", type: "relation", required: true },
      { key: "monto_original", type: "number", required: true },
      { key: "saldo", type: "number", required: true },
      { key: "estado", type: "select", required: true, options: ESTADO_CREDITO },
    ],
  },
  "asignaciones-pagos": {
    slug: "asignaciones-pagos",
    idKey: "asignacion_pago_id",
    immutable: true,
    updateFields: [],
    columns: [
      { key: "asignacion_pago_id", kind: "number" },
      { key: "pago_id", kind: "relation" },
      { key: "cargo_id", kind: "relation" },
      { key: "monto", kind: "money" },
      { key: "credito_unidad_id", kind: "relation" },
      { key: "comunidad_id", kind: "relation" },
      { key: "estado", kind: "badge" },
      { key: "fecha_modificacion", kind: "date" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "pago_id", type: "relation", required: true },
      { key: "cargo_id", type: "relation", required: true },
      { key: "monto", type: "number", required: true },
      { key: "credito_unidad_id", type: "relation" },
      { key: "estado", type: "select", required: true, options: ESTADO_ASIGNACION },
    ],
  },
  "pagos-eventos": {
    slug: "pagos-eventos",
    idKey: "pago_evento_id",
    immutable: true,
    readOnly: true,
    columns: [
      { key: "pago_evento_id", kind: "number" },
      { key: "pago_id", kind: "relation" },
      { key: "estado_anterior" },
      { key: "estado_nuevo" },
      { key: "actor_id", kind: "relation" },
      { key: "comunidad_id", kind: "relation" },
      { key: "motivo" },
      { key: "fecha_creacion", kind: "datetime" },
    ],
    createFields: [
      { key: "pago_id", type: "relation", required: true },
      { key: "estado_anterior", type: "select", options: ESTADO_PAGO_COBRANZA },
      { key: "estado_nuevo", type: "select", required: true, options: ESTADO_PAGO_COBRANZA },
      { key: "actor_id", type: "relation", required: true },
      { key: "comunidad_id", type: "relation", required: true },
      { key: "motivo", type: "text" },
    ],
  },
  // --- ALIQUO Access (Documento Maestro v2.3, seccion 10.4) ---
  visitantes: {
    slug: "visitantes",
    idKey: "visitante_id",
    columns: [
      { key: "visitante_id", kind: "number" },
      { key: "nombres" },
      { key: "apellidos" },
      { key: "tipo_visitante" },
      { key: "numero_identificacion" },
      { key: "telefono_contacto" },
      { key: "comunidad_id", kind: "relation" },
      { key: "estado", kind: "badge" },
      { key: "fecha_creacion", kind: "date" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "nombres", type: "text", required: true },
      { key: "apellidos", type: "text", required: true },
      {
        key: "tipo_visitante",
        type: "select",
        required: true,
        options: TIPO_VISITANTE,
      },
      {
        key: "tipo_identificacion",
        type: "select",
        options: TIPO_IDENTIFICACION_VISITANTE,
      },
      { key: "numero_identificacion", type: "text" },
      { key: "telefono_contacto", type: "text" },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  invitaciones: {
    slug: "invitaciones",
    idKey: "invitacion_id",
    immutable: true,
    updateFields: [],
    detailTabs: [{ slug: "credenciales-qr", foreignKey: "invitacion_id" }],
    columns: [
      { key: "invitacion_id", kind: "number" },
      { key: "visitante_id", kind: "relation" },
      { key: "tipo_invitacion" },
      { key: "usuario_id", kind: "relation" },
      { key: "unidad_id", kind: "relation" },
      { key: "comunidad_id", kind: "relation" },
      { key: "validez_inicio", kind: "datetime" },
      { key: "validez_final", kind: "datetime" },
      { key: "estado", kind: "badge" },
      { key: "motivo" },
      { key: "cancelada_en", kind: "datetime" },
      { key: "cancelada_por", kind: "relation" },
      { key: "fecha_creacion", kind: "date" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "usuario_id", type: "relation", required: true },
      { key: "unidad_id", type: "relation", required: true },
      { key: "relacion_unidad_id", type: "relation" },
      {
        key: "tipo_invitacion",
        type: "select",
        required: true,
        options: TIPO_INVITACION,
      },
      { key: "motivo", type: "text" },
      { key: "validez_inicio", type: "date", required: true },
      { key: "validez_final", type: "date", required: true },
      {
        key: "estado",
        type: "select",
        required: true,
        options: ["vigente"],
      },
    ],
  },
  "credenciales-qr": {
    slug: "credenciales-qr",
    idKey: "credencial_qr_id",
    immutable: true,
    readOnly: true,
    columns: [
      { key: "credencial_qr_id", kind: "number" },
      { key: "invitacion_id", kind: "relation" },
      { key: "token_hash" },
      { key: "fecha_expiracion", kind: "datetime" },
      { key: "usos_consumidos", kind: "number" },
      { key: "limite_usos", kind: "number" },
      { key: "revocado_en", kind: "datetime" },
      { key: "comunidad_id", kind: "relation" },
      { key: "estado", kind: "badge" },
      { key: "fecha_modificacion", kind: "date" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "invitacion_id", type: "relation", required: true },
      { key: "token_hash", type: "text", required: true },
      { key: "fecha_expiracion", type: "date", required: true },
      { key: "usos_consumidos", type: "number", required: true },
      { key: "limite_usos", type: "number", required: true },
      { key: "revocado_en", type: "date" },
      {
        key: "estado",
        type: "select",
        required: true,
        options: ESTADO_CREDENCIAL,
      },
    ],
  },
  "cupos-invitaciones": {
    slug: "cupos-invitaciones",
    idKey: "cupo_invitacion_id",
    detailTabs: [{ slug: "movimientos-cupos", foreignKey: "cupo_invitacion_id" }],
    columns: [
      { key: "cupo_invitacion_id", kind: "number" },
      { key: "comunidad_id", kind: "relation" },
      { key: "persona_id", kind: "relation" },
      { key: "tipo_invitacion" },
      { key: "limite_mensual", kind: "number" },
      { key: "permite_excepcion", kind: "boolean" },
      { key: "vigente_desde", kind: "date" },
      { key: "vigente_hasta", kind: "date" },
      { key: "estado", kind: "badge" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "persona_id", type: "relation" },
      { key: "tipo_invitacion", type: "select", options: TIPO_INVITACION },
      { key: "limite_mensual", type: "number", required: true },
      { key: "permite_excepcion", type: "boolean", required: true },
      { key: "vigente_desde", type: "date", required: true },
      { key: "vigente_hasta", type: "date" },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  "movimientos-cupos": {
    slug: "movimientos-cupos",
    idKey: "movimiento_cupo_id",
    columns: [
      { key: "movimiento_cupo_id", kind: "number" },
      { key: "comunidad_id", kind: "relation" },
      { key: "persona_id", kind: "relation" },
      { key: "invitacion_id", kind: "relation" },
      { key: "cupo_invitacion_id", kind: "relation" },
      { key: "periodo", kind: "date" },
      { key: "delta", kind: "number" },
      { key: "motivo" },
      { key: "creado_por", kind: "relation" },
      { key: "fecha_creacion", kind: "datetime" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "persona_id", type: "relation", required: true },
      { key: "invitacion_id", type: "relation", required: true },
      { key: "cupo_invitacion_id", type: "relation", required: true },
      { key: "periodo", type: "date", required: true },
      { key: "delta", type: "number", required: true },
      {
        key: "motivo",
        type: "select",
        required: true,
        options: MOTIVO_MOVIMIENTO_CUPO,
      },
      { key: "creado_por", type: "relation", required: true },
    ],
  },
  "puntos-acceso": {
    slug: "puntos-acceso",
    idKey: "punto_acceso_id",
    columns: [
      { key: "punto_acceso_id", kind: "number" },
      { key: "nombre" },
      { key: "tipo" },
      { key: "direccion" },
      { key: "comunidad_id", kind: "relation" },
      { key: "estado", kind: "badge" },
      { key: "fecha_modificacion", kind: "date" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "nombre", type: "text", required: true },
      { key: "tipo", type: "select", required: true, options: TIPO_PUNTO_ACCESO },
      { key: "direccion", type: "text", required: true },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  "dispositivos-acceso": {
    slug: "dispositivos-acceso",
    idKey: "dispositivo_acceso_id",
    detailTabs: [{ slug: "sesiones-dispositivos", foreignKey: "dispositivo_acceso_id" }],
    columns: [
      { key: "dispositivo_acceso_id", kind: "number" },
      { key: "codigo" },
      { key: "nombre" },
      { key: "punto_acceso_id", kind: "relation" },
      { key: "comunidad_id", kind: "relation" },
      { key: "ultima_conexion", kind: "datetime" },
      { key: "revocado_en", kind: "datetime" },
      { key: "estado", kind: "badge" },
      { key: "fecha_modificacion", kind: "date" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "punto_acceso_id", type: "relation", required: true },
      { key: "codigo", type: "text", required: true },
      { key: "nombre", type: "text", required: true },
      { key: "ultima_conexion", type: "date" },
      { key: "revocado_en", type: "date" },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  "guardias-puntos-acceso": {
    slug: "guardias-puntos-acceso",
    idKey: "guardia_punto_acceso_id",
    columns: [
      { key: "guardia_punto_acceso_id", kind: "number" },
      { key: "usuario_id", kind: "relation" },
      { key: "punto_acceso_id", kind: "relation" },
      { key: "comunidad_id", kind: "relation" },
      { key: "vigente_desde", kind: "date" },
      { key: "vigente_hasta", kind: "date" },
      { key: "estado", kind: "badge" },
      { key: "fecha_modificacion", kind: "date" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "usuario_id", type: "relation", required: true },
      { key: "punto_acceso_id", type: "relation", required: true },
      { key: "vigente_desde", type: "date", required: true },
      { key: "vigente_hasta", type: "date" },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  "sesiones-dispositivos": {
    slug: "sesiones-dispositivos",
    idKey: "sesion_dispositivo_id",
    columns: [
      { key: "sesion_dispositivo_id", kind: "number" },
      { key: "dispositivo_acceso_id", kind: "relation" },
      { key: "usuario_id", kind: "relation" },
      { key: "comunidad_id", kind: "relation" },
      { key: "inicio", kind: "datetime" },
      { key: "fin", kind: "datetime" },
      { key: "ip" },
      { key: "user_agent" },
      { key: "motivo_cierre" },
      { key: "estado", kind: "badge" },
      { key: "fecha_modificacion", kind: "date" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "dispositivo_acceso_id", type: "relation", required: true },
      { key: "usuario_id", type: "relation", required: true },
      { key: "inicio", type: "date", required: true },
      { key: "fin", type: "date" },
      { key: "ip", type: "text", required: true },
      { key: "user_agent", type: "text", required: true },
      { key: "motivo_cierre", type: "select", options: MOTIVO_CIERRE_SESION },
      { key: "estado", type: "select", required: true, options: ESTADO_SESION },
    ],
  },
  "eventos-de-acceso": {
    slug: "eventos-de-acceso",
    idKey: "evento_acceso_id",
    immutable: true,
    readOnly: true,
    detailTabs: [{ slug: "media-acceso", foreignKey: "evento_acceso_id" }],
    columns: [
      { key: "evento_acceso_id", kind: "number" },
      { key: "tipo_evento" },
      { key: "resultado" },
      { key: "fecha_ocurrencia", kind: "datetime" },
      { key: "invitacion_id", kind: "relation" },
      { key: "punto_acceso_id", kind: "relation" },
      { key: "guardia_usuario_id", kind: "relation" },
      { key: "dispositivo_acceso_id", kind: "relation" },
      { key: "sesion_dispositivo_id", kind: "relation" },
      { key: "unidad_id", kind: "relation" },
      { key: "identidad_verificada", kind: "boolean" },
      { key: "razon" },
      { key: "comunidad_id", kind: "relation" },
      { key: "fecha_creacion", kind: "datetime" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      {
        key: "tipo_evento",
        type: "select",
        required: true,
        options: TIPO_EVENTO_ACCESO,
      },
      { key: "resultado", type: "text", required: true },
      { key: "fecha_ocurrencia", type: "date", required: true },
      { key: "punto_acceso_id", type: "relation", required: true },
      { key: "guardia_usuario_id", type: "relation", required: true },
      { key: "dispositivo_acceso_id", type: "relation", required: true },
      { key: "sesion_dispositivo_id", type: "relation", required: true },
      { key: "invitacion_id", type: "relation" },
      { key: "credencial_qr_id", type: "relation" },
      { key: "evento_origen_id", type: "relation" },
      { key: "unidad_id", type: "relation" },
      { key: "razon", type: "text" },
      { key: "identidad_verificada", type: "boolean" },
    ],
  },
  "media-acceso": {
    slug: "media-acceso",
    idKey: "media_acceso_id",
    columns: [
      { key: "media_acceso_id", kind: "number" },
      { key: "tipo_archivo" },
      { key: "evento_acceso_id", kind: "relation" },
      { key: "adjunto_id", kind: "relation" },
      { key: "conservar_hasta", kind: "datetime" },
      { key: "comunidad_id", kind: "relation" },
      { key: "estado", kind: "badge" },
      { key: "fecha_modificacion", kind: "date" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "evento_acceso_id", type: "relation", required: true },
      {
        key: "tipo_archivo",
        type: "select",
        required: true,
        options: TIPO_ARCHIVO_ACCESO,
      },
      { key: "adjunto_id", type: "adjunto", required: true },
      { key: "conservar_hasta", type: "date", required: true },
      { key: "estado", type: "select", required: true, options: ESTADO_MEDIA },
    ],
  },
  // --- Documentos y soporte (Documento Maestro v2.3, seccion 10.5) ---
  documentos: {
    slug: "documentos",
    idKey: "documento_id",
    detailTabs: [
      { slug: "adjuntos", foreignKey: "documento_id" },
      { slug: "permisos-documentos", foreignKey: "documento_id" },
    ],
    columns: [
      { key: "documento_id", kind: "number" },
      { key: "titulo" },
      { key: "tipo" },
      { key: "comunidad_id", kind: "relation" },
      { key: "unidad_id", kind: "relation" },
      { key: "persona_id", kind: "relation" },
      { key: "vigente_desde", kind: "date" },
      { key: "vigente_hasta", kind: "date" },
      { key: "visibilidad", kind: "boolean" },
      { key: "estado", kind: "badge" },
      { key: "fecha_creacion", kind: "date" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "titulo", type: "text", required: true },
      { key: "tipo", type: "select", required: true, options: TIPO_DOCUMENTO },
      { key: "visibilidad", type: "boolean", required: true },
      { key: "unidad_id", type: "relation" },
      { key: "persona_id", type: "relation" },
      { key: "vigente_desde", type: "date" },
      { key: "vigente_hasta", type: "date" },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  adjuntos: {
    slug: "adjuntos",
    idKey: "adjunto_id",
    updateFields: [],
    columns: [
      { key: "adjunto_id", kind: "number" },
      { key: "storage_path" },
      { key: "mime_type" },
      { key: "tamanio", kind: "number" },
      { key: "documento_id", kind: "relation" },
      { key: "comunidad_id", kind: "relation" },
      { key: "subido_por", kind: "relation" },
      { key: "pago_id", kind: "relation" },
      { key: "estado_escaneo", kind: "badge" },
      { key: "checksum" },
      { key: "conservar_hasta", kind: "datetime" },
      { key: "estado", kind: "badge" },
      { key: "fecha_creacion", kind: "date" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "subido_por", type: "relation", required: true },
      { key: "storage_path", type: "text", required: true, autoFromFile: true },
      { key: "mime_type", type: "text", required: true, autoFromFile: true },
      { key: "tamanio", type: "number", required: true, autoFromFile: true },
      { key: "checksum", type: "text", required: true, autoFromFile: true },
      {
        key: "estado_escaneo",
        type: "select",
        required: true,
        options: ESTADO_ESCANEO,
      },
      { key: "documento_id", type: "relation" },
      { key: "pago_id", type: "relation" },
      { key: "conservar_hasta", type: "date" },
      { key: "estado", type: "select", required: true, options: ESTADO },
    ],
  },
  "permisos-documentos": {
    slug: "permisos-documentos",
    idKey: "permiso_documento_id",
    columns: [
      { key: "permiso_documento_id", kind: "number" },
      { key: "documento_id", kind: "relation" },
      { key: "persona_id", kind: "relation" },
      { key: "comunidad_id", kind: "relation" },
      { key: "otorgado_por", kind: "relation" },
      { key: "vigente_desde", kind: "datetime" },
      { key: "vigente_hasta", kind: "datetime" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "documento_id", type: "relation", required: true },
      { key: "persona_id", type: "relation", required: true },
      { key: "otorgado_por", type: "relation", required: true },
      { key: "vigente_desde", type: "date", required: true },
      { key: "vigente_hasta", type: "date" },
    ],
  },
  tickets: {
    slug: "tickets",
    idKey: "ticket_id",
    detailTabs: [
      { slug: "tickets-eventos", foreignKey: "ticket_id" },
      { slug: "adjuntos-tickets", foreignKey: "ticket_id" },
    ],
    columns: [
      { key: "ticket_id", kind: "number" },
      { key: "titulo" },
      { key: "categoria" },
      { key: "prioridad" },
      { key: "estado", kind: "badge" },
      { key: "comunidad_id", kind: "relation" },
      { key: "unidad_id", kind: "relation" },
      { key: "solicitante_id", kind: "relation" },
      { key: "responsable_id", kind: "relation" },
      { key: "descripcion" },
      { key: "fecha_creacion", kind: "date" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "unidad_id", type: "relation", required: true },
      { key: "solicitante_id", type: "relation", required: true },
      { key: "titulo", type: "text", required: true },
      {
        key: "categoria",
        type: "select",
        required: true,
        options: CATEGORIA_TICKET,
      },
      {
        key: "prioridad",
        type: "select",
        required: true,
        options: PRIORIDAD_TICKET,
      },
      { key: "descripcion", type: "text", required: true },
      { key: "responsable_id", type: "relation" },
      {
        key: "estado",
        type: "select",
        required: true,
        options: ESTADO_TICKET,
      },
    ],
  },
  "tickets-eventos": {
    slug: "tickets-eventos",
    idKey: "ticket_evento_id",
    columns: [
      { key: "ticket_evento_id", kind: "number" },
      { key: "ticket_id", kind: "relation" },
      { key: "fecha_incidencia", kind: "datetime" },
      { key: "usuario_id", kind: "relation" },
      { key: "comunidad_id", kind: "relation" },
      { key: "descripcion" },
      { key: "fecha_creacion", kind: "datetime" },
    ],
    createFields: [
      { key: "ticket_id", type: "relation", required: true },
      { key: "comunidad_id", type: "relation", required: true },
      { key: "usuario_id", type: "relation", required: true },
      { key: "fecha_incidencia", type: "date", required: true },
      { key: "descripcion", type: "text", required: true },
    ],
  },
  "adjuntos-tickets": {
    slug: "adjuntos-tickets",
    idKey: "adjunto_ticket_id",
    columns: [
      { key: "adjunto_ticket_id", kind: "number" },
      { key: "ticket_id", kind: "relation" },
      { key: "adjunto_id", kind: "relation" },
      { key: "comunidad_id", kind: "relation" },
      { key: "fecha_creacion", kind: "datetime" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "ticket_id", type: "relation", required: true },
      // El alta sube el archivo y crea el registro "adjuntos" en el mismo
      // guardado (ResourceView): no se elige un adjunto ya existente.
      { key: "storage_path", type: "text", required: true, autoFromFile: true },
      { key: "mime_type", type: "text", required: true, autoFromFile: true },
      { key: "tamanio", type: "number", required: true, autoFromFile: true },
      { key: "checksum", type: "text", required: true, autoFromFile: true },
    ],
  },
  // --- Comunicaciones y auditoria (Documento Maestro v2.3, seccion 10.6) ---
  "auditorias-eventos": {
    slug: "auditorias-eventos",
    idKey: "auditoria_evento_id",
    immutable: true,
    readOnly: true,
    columns: [
      { key: "auditoria_evento_id", kind: "number" },
      { key: "fecha_auditoria", kind: "datetime" },
      { key: "actor_id", kind: "relation" },
      { key: "accion" },
      { key: "entidad_tipo" },
      { key: "entidad_id", kind: "number" },
      { key: "comunidad_id", kind: "relation" },
      { key: "ip" },
      { key: "metadata", kind: "json" },
    ],
    createFields: [],
  },
  "plantillas-notificacion": {
    slug: "plantillas-notificacion",
    idKey: "plantilla_notificacion_id",
    columns: [
      { key: "plantilla_notificacion_id", kind: "number" },
      { key: "codigo" },
      { key: "canal" },
      { key: "asunto" },
      { key: "comunidad_id", kind: "relation" },
      { key: "estado", kind: "badge" },
      { key: "fecha_creacion", kind: "date" },
      { key: "fecha_modificacion", kind: "date" },
    ],
    createFields: [
      { key: "codigo", type: "text", required: true },
      { key: "canal", type: "select", required: true, options: CANAL_COMUNICACION },
      { key: "asunto", type: "text", required: true },
      { key: "cuerpo", type: "text", required: true },
      { key: "comunidad_id", type: "relation", required: true },
      {
        key: "estado",
        type: "select",
        required: true,
        options: ESTADO_PLANTILLA,
      },
    ],
  },
  notificaciones: {
    slug: "notificaciones",
    idKey: "notificacion_id",
    detailTabs: [{ slug: "deliveries-notificaciones", foreignKey: "notificacion_id" }],
    columns: [
      { key: "notificacion_id", kind: "number" },
      { key: "titulo" },
      { key: "tipo" },
      { key: "comunidad_id", kind: "relation" },
      { key: "plantilla_notificacion_id", kind: "relation" },
      { key: "programada_para", kind: "datetime" },
      { key: "estado", kind: "badge" },
      { key: "fecha_creacion", kind: "datetime" },
      { key: "clave_idempotencia" },
    ],
    createFields: [
      { key: "titulo", type: "text", required: true },
      { key: "tipo", type: "select", required: true, options: TIPO_NOTIFICACION },
      { key: "cuerpo", type: "text", required: true },
      { key: "comunidad_id", type: "relation", required: true },
      { key: "plantilla_notificacion_id", type: "relation" },
      { key: "programada_para", type: "date" },
      {
        key: "estado",
        type: "select",
        required: true,
        options: ESTADO_NOTIFICACION,
      },
      { key: "clave_idempotencia", type: "text" },
    ],
  },
  "deliveries-notificaciones": {
    slug: "deliveries-notificaciones",
    idKey: "delivery_notificacion_id",
    columns: [
      { key: "delivery_notificacion_id", kind: "number" },
      { key: "notificacion_id", kind: "relation" },
      { key: "persona_id", kind: "relation" },
      { key: "canal" },
      { key: "destinatario" },
      { key: "estado", kind: "badge" },
      { key: "enviado_en", kind: "datetime" },
      { key: "comunidad_id", kind: "relation" },
      { key: "error" },
      { key: "fecha_creacion", kind: "datetime" },
    ],
    createFields: [
      { key: "notificacion_id", type: "relation", required: true },
      { key: "persona_id", type: "relation", required: true },
      { key: "canal", type: "select", required: true, options: CANAL_COMUNICACION },
      { key: "destinatario", type: "text", required: true },
      {
        key: "estado",
        type: "select",
        required: true,
        options: ESTADO_DELIVERY,
      },
      { key: "comunidad_id", type: "relation", required: true },
      { key: "enviado_en", type: "date" },
      { key: "error", type: "text" },
      { key: "provider_message_id", type: "text" },
    ],
  },
  "consentimientos-notificaciones": {
    slug: "consentimientos-notificaciones",
    idKey: "consentimiento_notificacion_id",
    columns: [
      { key: "consentimiento_notificacion_id", kind: "number" },
      { key: "persona_id", kind: "relation" },
      { key: "comunidad_id", kind: "relation" },
      { key: "canal" },
      { key: "otorgado", kind: "boolean" },
      { key: "fuente" },
      { key: "fecha_registro", kind: "datetime" },
    ],
    createFields: [
      { key: "persona_id", type: "relation", required: true },
      { key: "comunidad_id", type: "relation", required: true },
      { key: "canal", type: "select", required: true, options: CANAL_COMUNICACION },
      { key: "otorgado", type: "boolean", required: true },
      { key: "fuente", type: "text", required: true },
      { key: "fecha_registro", type: "date", required: true },
    ],
  },
};

export const ENTITY_SLUGS = Object.keys(ENTITIES);

export type NavSection = {
  labelKey:
    | "sectionPlataforma"
    | "sectionSuscripciones"
    | "sectionCobranzas"
    | "sectionEstructura"
    | "sectionAcceso"
    | "sectionAliquoAccess"
    | "sectionDocumentosSoporte"
    | "sectionAuditoria"
    | "sectionComunicaciones";
  slugs: string[];
};

export const NAV_SECTIONS: NavSection[] = [
  {
    labelKey: "sectionPlataforma",
    slugs: [
      "empresas",
      "comunidades",
      "personas",
      "usuarios",
      "unidades",
      "relaciones-unidad",
      "membresias",
      "roles",
      "importaciones",
    ],
  },
  {
    labelKey: "sectionSuscripciones",
    slugs: [
      "planes-suscripcion",
      "caracteristicas",
      "suscripciones",
      "facturas-suscripcion",
      "pagos-suscripcion",
    ],
  },
  {
    labelKey: "sectionCobranzas",
    slugs: [
      "conceptos-cobro",
      "tarifas",
      "cuentas-receptoras",
      "emisiones-periodos",
      "cargos",
      "pagos",
      "creditos-unidades",
    ],
  },
  {
    labelKey: "sectionAliquoAccess",
    slugs: [
      "visitantes",
      "invitaciones",
      "cupos-invitaciones",
      "puntos-acceso",
      "dispositivos-acceso",
      "guardias-puntos-acceso",
      "sesiones-dispositivos",
      "eventos-de-acceso",
    ],
  },
  {
    labelKey: "sectionDocumentosSoporte",
    slugs: ["documentos", "tickets"],
  },
  {
    // Bitacora transversal (A03): emision, cancelacion, validacion,
    // entradas, salidas, denegaciones, cambios de rol y configuracion.
    labelKey: "sectionAuditoria",
    slugs: ["auditorias-eventos"],
  },
  {
    // Comunicaciones (M07, Documento Maestro v2.3 seccion 10.6): plantillas,
    // mensajes (con entregas en su detalle) y consentimientos por canal.
    labelKey: "sectionComunicaciones",
    slugs: [
      "plantillas-notificacion",
      "notificaciones",
      "consentimientos-notificaciones",
      "configuracion-canales",
    ],
  },
];
