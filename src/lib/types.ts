/** Tipos de los 12 recursos de la Plataforma Base (esquema SQL del API). */

export type Estado = "activo" | "inactivo" | string;

export interface Empresa {
  empresa_id: number;
  razon_social: string;
  nombre_comercial: string;
  ruc: string;
  estado: Estado;
  fecha_creacion: string;
  fecha_modificacion: string;
}

export interface Comunidad {
  comunidad_id: number;
  nombre: string;
  empresa_id: number;
  ruc: string | null;
  razon_social: string;
  dia_vencimiento_defecto: number;
  estado: Estado;
  fecha_creacion: string;
  fecha_modificacion: string;
  zona_horaria: string;
  mora_habilitada: boolean;
}

export interface Persona {
  persona_id: number;
  nombres: string;
  apellidos: string | null;
  genero: string | null;
  numero_identificacion: string | null;
  email: string;
  empresa_id: number;
  estado: Estado | null;
  tipo_identificacion: string;
  fecha_creacion: string;
  fecha_modificacion: string | null;
  telefono: string;
}

export interface Usuario {
  usuario_id: number;
  nombre_usuario: string;
  email: string;
  empresa_id: number;
  estado: Estado | null;
  password_temporal_hasta: string;
  fecha_creacion: string;
  fecha_modificacion: string | null;
  persona_id: number;
}

export interface Rol {
  rol_id: number;
  nombre: string;
  estado: Estado;
  fecha_creacion: string;
  fecha_modificacion: string;
}

export interface Permiso {
  permiso_id: number;
  nombre: string;
  estado: Estado;
  fecha_creacion: string;
  fecha_modificacion: string;
}

export interface RolPermiso {
  rol_permiso_id: number;
  rol_id: number;
  permiso_id: number;
  estado: Estado;
  fecha_creacion: string;
  fecha_modificacion: string;
}

export interface Unidad {
  unidad_id: number;
  nombre: string;
  codigo: string;
  tipo: string;
  monto_base: number;
  comunidad_id: number;
  dia_vencimiento: number | null;
  torre_bloque: string;
  estado: Estado;
  fecha_creacion: string;
  fecha_modificacion: string;
}

export interface Membresia {
  membresia_id: number;
  usuario_id: number;
  comunidad_id: number;
  rol_id: number;
  estado: Estado;
  fecha_creacion: string;
  fecha_modificacion: string;
  vigente_desde: string;
  vigente_hasta: string | null;
}

export interface RelacionUnidad {
  relacion_unidad_id: number;
  persona_id: number;
  unidad_id: number;
  tipo: string;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  es_responsable_pago: boolean;
  comunidad_id: number;
  puede_invitar: boolean;
  estado: Estado;
  fecha_creacion: string;
  fecha_modificacion: string;
}

export interface Importacion {
  importacion_id: number;
  comunidad_id: number;
  tipo: string;
  adjunto_id: number;
  filas_total: number;
  filas_ok: number;
  filas_error: number;
  creado_por: number;
  estado: Estado;
  fecha_creacion: string;
  fecha_modificacion: string;
}

export interface ImportacionError {
  importacion_error_id: number;
  importacion_id: number;
  fila: number;
  campo: string;
  codigo: string;
  mensaje: string;
  fecha_creacion: string;
}

/* --- Suscripciones SaaS (Documento Maestro v2.3, seccion 10.2) --- */

export interface PlanSuscripcion {
  plan_suscripcion_id: number;
  nombre: string;
  precio: number;
  periodo_pago: string;
  limite_unidad: number;
  limite_garitas: number;
  limite_mensual_de_qr: number;
  limite_notification: number;
  estado: Estado;
  fecha_creacion: string;
  fecha_modificacion: string;
  version: number;
  codigo_plan: string;
}

export interface Caracteristica {
  caracteristica_id: number;
  codigo: string;
  nombre: string;
  unidad_medida: string | null;
  estado: Estado;
}

export interface CaracteristicaPlan {
  caracteristica_plan_id: number;
  habilitado: boolean;
  plan_suscripcion_id: number;
  estado: Estado;
  fecha_creacion: string;
  fecha_modificacion: string;
  caracteristica_id: number;
}

export interface Suscripcion {
  suscripcion_id: number;
  fecha_inicio: string;
  fecha_fin: string | null;
  empresa_id: number;
  comunidad_id: number;
  estado_de_facturacion: string;
  estado: Estado;
  plan_suscripcion_id: number;
  fecha_creacion: string;
  fecha_modificacion: string;
  precio_contratado: number;
}

export interface SuscripcionComplemento {
  suscripcion_complemento_id: number;
  suscripcion_id: number;
  comunidad_id: number;
  codigo_modulo: string;
  limite_garitas: number;
  limite_qr_mensual: number | null;
  precio_mensual: number | null;
  fecha_inicio: string;
  fecha_fin: string | null;
  estado: Estado;
  fecha_creacion: string;
  fecha_modificacion: string;
}

export interface FacturaSuscripcion {
  factura_suscripcion_id: number;
  suscripcion_id: number;
  periodo: string;
  monto: number;
  fecha_vencimiento: string;
  estado: Estado;
  clave_idempotencia: string;
  fecha_creacion: string;
  fecha_modificacion: string;
}

export interface PagoSuscripcion {
  pago_suscripcion_id: number;
  factura_suscripcion_id: number;
  monto: number;
  referencia: string | null;
  estado: Estado;
  clave_idempotencia: string;
  fecha_creacion: string;
  fecha_modificacion: string;
  fecha_pago: string | null;
  confirmado_por: number | null;
  fecha_confirmacion: string | null;
}
