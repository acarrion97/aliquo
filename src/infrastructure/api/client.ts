import { env } from "@/infrastructure/configuration/env";
import { ApiError, notifyUnauthorized } from "@/infrastructure/api/errors";

export { ApiError, onUnauthorized } from "@/infrastructure/api/errors";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

type RequestOptions = {
  method?: HttpMethod;
  body?: unknown;
  token?: string | null;
  /** Query string: el backend actual no filtra, se envia igual por si acaso. */
  query?: Record<string, string | number | boolean | undefined | null>;
};

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const url = new URL(env.apiUrl + path);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

/**
 * Cliente HTTP contra aliquo-api (Bearer = access_token de Supabase).
 * Errores centralizados: red -> ApiError(status 0); 401 -> notifica y lanza.
 */
export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { method = "GET", body, token, query } = options;

  const headers: Record<string, string> = {};
  if (token) headers.Authorization = "Bearer " + token;
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== undefined && !isFormData) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? (isFormData ? body as FormData : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new ApiError("network_error", "No se pudo conectar con la API", 0);
  }

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }

  if (!res.ok) {
    const err = (json as { error?: { code?: string; message?: string } })
      ?.error;
    const apiError = new ApiError(
      err?.code ?? "error",
      err?.message ?? "HTTP " + res.status,
      res.status
    );
    if (apiError.isUnauthorized) notifyUnauthorized();
    throw apiError;
  }

  return json as T;
}

type Row = Record<string, unknown>;

/** CRUD generico sobre los recursos registrados en handlers.go del API. */
export const api = {
  list<T = Row>(
    entity: string,
    token?: string | null,
    query?: RequestOptions["query"]
  ): Promise<T[]> {
    return apiRequest<{ data: T[] }>("/api/v1/" + entity, { token, query }).then(
      (r) => r.data
    );
  },
  get<T = Row>(entity: string, id: number | string, token?: string | null) {
    return apiRequest<T>("/api/v1/" + entity + "/" + id, { token });
  },
  create(entity: string, body: unknown, token?: string | null) {
    return apiRequest<Row>("/api/v1/" + entity, { method: "POST", body, token });
  },
  processImport(id: number | string, file: File, token?: string | null) {
    const body = new FormData();
    body.append("file", file);
    return apiRequest<Row>(`/api/v1/importaciones/${id}/procesar`, {
      method: "POST",
      body,
      token,
    });
  },
  update(
    entity: string,
    id: number | string,
    body: unknown,
    token?: string | null
  ) {
    return apiRequest<Row>("/api/v1/" + entity + "/" + id, {
      method: "PUT",
      body,
      token,
    });
  },
  remove(entity: string, id: number | string, token?: string | null) {
    return apiRequest<void>("/api/v1/" + entity + "/" + id, {
      method: "DELETE",
      token,
    });
  },
};
