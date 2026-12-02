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
