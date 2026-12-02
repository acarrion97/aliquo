const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

export class ApiError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  token?: string | null;
};

/** Cliente HTTP basico contra aliquo-api (Bearer = access_token de Supabase). */
export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { method = "GET", body, token } = options;

  const headers: Record<string, string> = {};
  if (token) headers.Authorization = "Bearer " + token;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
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
    throw new ApiError(
      err?.code ?? "error",
      err?.message ?? "HTTP " + res.status,
      res.status
    );
  }

  return json as T;
}

type Row = Record<string, unknown>;

export const api = {
  list<T = Row>(entity: string, token?: string | null): Promise<T[]> {
    return apiRequest<{ data: T[] }>("/api/v1/" + entity, { token }).then(
      (r) => r.data
    );
  },
  get<T = Row>(entity: string, id: number | string, token?: string | null) {
    return apiRequest<T>("/api/v1/" + entity + "/" + id, { token });
  },
  create(entity: string, body: unknown, token?: string | null) {
    return apiRequest<Row>("/api/v1/" + entity, { method: "POST", body, token });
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
