import { NextResponse, type NextRequest } from "next/server";

/**
 * Proteccion de rutas en el borde (Next 16: proxy.ts sustituye a middleware.ts).
 *
 * Reglas:
 * - /dashboard/* sin cookie de sesion de Supabase -> /login?next=...
 * - /login -> se resuelve en el cliente tras verificar la sesion real
 *   (no se redirige aqui para evitar bucles con cookies presentes pero
 *   invalidas: el cliente valida el JWT y limpia la cookie al cerrar sesion).
 *
 * El backend sigue siendo quien autoriza los datos; esto es solo el primer
 * filtro de presentacion. Ver docs/BACKEND_BUGS.md (withAuth sin montar).
 */
const SESSION_COOKIE = /^sb-.*-auth-token$/;

function hasSessionCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some((cookie) => SESSION_COOKIE.test(cookie.name) && cookie.value.length > 0);
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/dashboard") && !hasSessionCookie(request)) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
