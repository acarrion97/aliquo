import type { Dict } from "@/lib/i18n/dictionaries";

export type FieldKey = keyof Dict["fields"];
export type EntityType =
  | "text"
  | "email"
  | "number"
  | "boolean"
  | "date"
  | "select"
  | "relation";

export type FieldCfg = {
  key: FieldKey;
  type: EntityType;
  required?: boolean;
  options?: string[];
};

export type ColumnCfg = {
  key: FieldKey;
  /** text (por defecto) | date | datetime | boolean | money | number | badge | relation */
  kind?:
    | "text"
    | "date"
    | "datetime"
    | "boolean"
    | "money"
    | "number"
    | "badge"
    | "relation";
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
};

export type EntityCfg = {
  slug: string;
  idKey: FieldKey;
  columns: ColumnCfg[];
  /** Campos escribiles: allowlist del API (handlers.go). */
  createFields: FieldCfg[];
};

const ESTADO = ["activo", "inactivo"];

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
      { key: "zona_horaria", type: "text", required: true },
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
    columns: [
      { key: "importacion_id", kind: "number" },
      { key: "comunidad_id", kind: "relation" },
      { key: "tipo" },
      { key: "filas_total", kind: "number" },
      { key: "filas_ok", kind: "number" },
      { key: "filas_error", kind: "number" },
      { key: "estado", kind: "badge" },
    ],
    createFields: [
      { key: "comunidad_id", type: "relation", required: true },
      { key: "tipo", type: "text", required: true },
      { key: "adjunto_id", type: "number", required: true },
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
};

export const ENTITY_SLUGS = Object.keys(ENTITIES);

export type NavSection = {
  labelKey:
    | "sectionPlataforma"
    | "sectionEstructura"
    | "sectionAcceso"
    | "sectionOperacion";
  slugs: string[];
};

export const NAV_SECTIONS: NavSection[] = [
  { labelKey: "sectionPlataforma", slugs: ["empresas", "comunidades"] },
  {
    labelKey: "sectionEstructura",
    slugs: ["personas", "usuarios", "unidades", "relaciones-unidad"],
  },
  {
    labelKey: "sectionAcceso",
    slugs: ["roles", "permisos", "roles-permisos", "membresias"],
  },
  {
    labelKey: "sectionOperacion",
    slugs: ["importaciones", "errores-importacion"],
  },
];
