# ALIQUO — Hallazgos del backend (`aliquo-api`)

> **Alcance:** este documento **solo registra** hallazgos detectados durante
> la construcción del frontend. Cada
> hallazgo indica dónde está, qué efecto tiene y cómo se mitigó (o por qué
> no se pudo mitigar del lado del frontend).
>
> Archivos revisados: `internal/api/router.go`, `internal/api/auth.go`,
> `internal/api/handlers.go`, `internal/api/middleware.go`,
> `supabase/init/001-plataforma-base.sql`.
>
> **Estado (07-12-2026):** desde la primera revisión el backend avanzó y
> dos hallazgos quedaron resueltos en código:
>
> - **BUG-01 — resuelto:** `router.go` monta `withAuth()` en el grupo
>   `/api/v1` y valida el JWT de Supabase (`JWT_SECRET` / `JWT_ISSUER` en
>   `docker-compose.yml`). Sin `JWT_SECRET` el middleware avisa en el log y
>   deja las rutas abiertas (comportamiento documentado en `auth.go`).
> - **BUG-01b — resuelto a medias:** `roles`, `permisos`,
>   `roles-permisos` y `membresias` ya son entidades registradas en
>   `handlers.go` (51 en total). Sigue sin existir un `GET /api/v1/me` que
>   devuelva `{usuario, membresias, permisos}` de una sola vez.
>
> El resto de hallazgos (BUG-02 a BUG-07) sigue vigente.

---

## BUG-01 — `withAuth()` está definido pero **nunca se monta**

- **Dónde:** `internal/api/auth.go:29` define `func withAuth() gin.HandlerFunc`,
  pero `internal/api/router.go:27-31` solo registra `withCORS`,
  `withRecovery` y `withRequestLogger`. **Ninguna ruta usa `withAuth`.**
- **Efecto:** cualquier petición a `/api/v1/:entity` es anónima. El
  backend no valida el JWT de Supabase, no resuelve el usuario y no
  puede aplicar permisos. La matriz de acceso del §04 no se cumple en
  el servidor.
- **Mitigación en el frontend:** `src/proxy.ts` exige una cookie de sesión
  de Supabase para `/dashboard/*`, y `src/modules/core/presentation/EntityGuard.tsx`
  bloquea pantallas que el rol no debe ver antes de pedir datos. **No es
  suficiente**: es defensa de presentación, no de seguridad.
- **Acción requerida (backend):** montar `r.Use(withAuth())` o
  `r.Group(...).Use(withAuth())` en `router.go` y validar el token en
  cada handler.

### BUG-01b — No existen endpoints para `roles` ni `membresias`

- **Dónde:** `internal/api/router.go` enruta las 12 entidades, pero no
  `roles` ni `membresias` (tampoco `roles-permisos`, `permisos`,
  `membresias`), que sí existen en `supabase/init/001-plataforma-base.sql`.
- **Efecto:** el rol de un usuario **no puede resolverse contra la API**.
  El frontend (ver `src/modules/core/application/auth-context.tsx`) hace
  `GET /api/v1/usuarios` y `GET /api/v1/comunidades`, y construye el rol
  en cliente a partir de esas dos listas + `localStorage`
  (`aliquo.comunidad`), porque es lo único disponible.
- **Consecuencia:** mientras exista este hueco, el rol mostrado en la UI
  puede desincronizarse del valor real en BD (el usuario podría cambiar
  `localStorage` y el frontend le creería, aunque **el backend no acepta
  su token** — ver BUG-01: hoy no hay backend que lo verifique).
- **Acción requerida (backend):** exponer `GET /api/v1/roles`,
  `GET /api/v1/membresias` (filtradas por el usuario autenticado) y, de
  forma ideal, un `GET /api/v1/me` que devuelva `{usuario, membresias,
  permisos}` de una sola vez.

---

## BUG-02 — Listados sin filtro de tenant ni paginación

- **Dónde:** `internal/api/handlers.go:60`:

  ```go
  rows, err := h.db.QueryContext(c.Request.Context(),
      "SELECT * FROM "+e.table+" ORDER BY "+e.id)
  ```

  No hay `WHERE empresa_id = $1` / `comunidad_id = $1`, ni `LIMIT`/`OFFSET`.
- **Efecto:**
  1. Un usuario de una comunidad ve **todos** los registros de todas las
     comunidades (fuga de datos entre tenants).
  2. Sin paginación, el volumen crece sin límite: una urbanización con
     miles de unidades/personas cargará todo en una sola respuesta.
- **Mitigación en el frontend:** `ResourceView` pagina en cliente
  (`PAGE_SIZE = 25`) y `AuthGate`/`EntityGuard` no montan la vista sin
  permiso. **No mitiga la fuga**: cualquier usuario autenticado (o
  anónimo, por BUG-01) puede pedir la lista completa.
- **Acción requerida (backend):** filtrar por el tenant resuelto en
  `withAuth` y aceptar `page`/`page_size` (o devolver `{data, meta}`).

---

## BUG-03 — `DELETE` es físico (borrado real)

- **Dónde:** `internal/api/handlers.go:214`:

  ```go
  h.db.ExecContext(..., "DELETE FROM "+e.table+" WHERE "+e.id+" = $1", ...)
  ```

- **Efecto:** se pierde el histórico sin posibilidad de auditoría ni
  recuperación. Para un SaaS de cobranzas esto contradice la trazabilidad
  que pide el documento maestro (§06: estados de morosidad y
  conciliación).
- **Acción requerida (backend):** soft delete (`estado = 'inactivo'` +
  `fecha_borrado`), como ya se hace en el esquema con `VARCHAR(20) estado`.

---

## BUG-04 — Sin RLS en PostgreSQL

- **Dónde:** `supabase/init/001-plataforma-base.sql` crea 12 tablas con
  `CREATE TABLE IF NOT EXISTS` y **cero** cláusulas
  `ENABLE ROW LEVEL SECURITY`.
- **Efecto:** incluso con la API corregida, cualquier credencial de
  Postgres (por ejemplo la del usuario de la app) puede leer/escribir
  todas las filas de todas las comunidades directamente en la base.
- **Acción requerida:** `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` +
  políticas por `empresa_id`/`comunidad_id`, o restringir el usuario de
  la app a vistas protegidas.

---

## BUG-05 — `POST /api/v1/usuarios` no crea la cuenta en Supabase Auth

- **Dónde:** `internal/api/handlers.go` (`createEntity` para
  `usuarios`) inserta en la tabla `usuarios` con `email`, pero **no** llama
  a `supabase.auth.admin.createUser`.
- **Efecto:** la fila existe en `usuarios` pero **no se puede iniciar
  sesión** con ese email (Supabase Auth no lo conoce). Además el
  frontend identifica al usuario por `email` (`auth-context.tsx`), no por
  `usuario_id`, porque la tabla no guarda el `auth.users.id`.
- **Acción requerida (backend):** al crear un usuario, crear también la
  cuenta en Supabase Auth y guardar `auth_user_id` en `usuarios`; o crear
  cuentas desde el panel de Supabase y después insertar la fila.

---

## BUG-06 — El CORS refleja cualquier origen en desarrollo

- **Dónde:** `internal/api/middleware.go:13-31`. Si `CORS_ALLOW_ORIGIN`
  no está definido, se **refleja** el `Origin` de la petición y se
  responde con `Access-Control-Allow-Credentials: true`.
- **Efecto:** en local cualquier página puede hacer peticiones
  autenticadas a la API. Aceptable en desarrollo, **inaceptable en
  producción** sin definir la variable.
- **Acción requerida:** definir `CORS_ALLOW_ORIGIN=https://aliquo.app`
  (o el dominio real) en el despliegue y verificar que no se refleje.

---

## BUG-07 — Recuperación de contraseña sin SMTP configurado

- **Dónde:** GoTrue (servicio `supabase` del compose) sin
  `GOTRUE_SMTP_*`.
- **Efecto:** `POST /auth/v1/recover` responde 200 pero **no entrega
  correo**. El flujo "¿Olvidaste tu contraseña?" del frontend queda en
  "te enviamos un correo" sin correo real.
- **Acción requerida (infra):** configurar SMTP de GoTrue (o usar el
  link de recuperación que imprime la consola de GoTrue en local).

---

## Resumen de prioridad

| #     | Severidad | Esfuerzo | Bloquea |
| ----- | --------- | -------- | ------- |
| BUG-01| **Crítica** (seguridad) | Bajo | Cualquier despliegue |
| BUG-02| **Alta** (fuga entre tenants) | Medio | Múltiples comunidades |
| BUG-05| **Alta** (usuarios no logueables) | Medio | Alta de usuarios |
| BUG-04| **Alta** (seguridad en BD) | Medio | Producción |
| BUG-03| Media (auditoría) | Bajo | Cumplimiento §06 |
| BUG-06| Media (solo prod) | Bajo | Producción |
| BUG-07| Baja (dev) | Bajo | Recuperación de claves |
| BUG-01b| **Bloqueante para Fase 2** | Medio | Rol y permisos reales |
