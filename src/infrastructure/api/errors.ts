/**
 * Error tipado de la API. El codigo proviene del contrato del backend
 * ({ error: { code, message } }); nunca exponer stack traces ni tokens.
 */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }

  /** Sesion invalida o expirada (401). */
  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  /** El servidor rechazo la operacion por permisos (403). */
  get isForbidden(): boolean {
    return this.status === 403;
  }

  /** Recurso inexistente (404). */
  get isNotFound(): boolean {
    return this.status === 404;
  }

  /** Fallo de red / API caida (sin respuesta HTTP). */
  get isNetwork(): boolean {
    return this.status === 0;
  }
}

/** Escucha global para 401: la sesion caduco y hay que volver al login. */
type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

export function notifyUnauthorized(): void {
  for (const listener of unauthorizedListeners) listener();
}
