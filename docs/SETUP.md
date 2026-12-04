# ALIQUO — Arranque del entorno (backend + frontend)

Guía mínima para tener la plataforma funcionando en local. Los comandos
del backend corresponden al repositorio `../aliquo-api`.

---

## 1. Backend (`aliquo-api`)

```bash
cd ../aliquo-api
docker compose up -d
```

Servicios:

| Servicio  | Puerto     | Uso                                       |
| --------- | ---------- | ----------------------------------------- |
| `api`     | `:8080`    | API REST (`/api/v1/...`)                  |
| `kong`    | `:54326`   | Gateway Supabase (Auth/GoTrue)            |
| `db`      | `:54325`   | PostgreSQL de Supabase                    |
| `auth`    | `:9999`    | GoTrue (Supabase Auth)                    |

Verificación rápida:

```bash
# lista blanca de entidades
curl -s http://localhost:8080/api/v1/personas | head -c 200
# sin token debe responder 401 (aunque ver BUG-01: withAuth no esta montado)
```

---

## 2. Variables de entorno del frontend

```bash
cd ../aliquo
cp .env.example .env.local
```

| Variable                          | Origen                                                            |
| --------------------------------- | ----------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`        | Gateway Kong: `http://localhost:54326`                            |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`   | Clave **anon** de GoTrue (ver abajo)                              |
| `NEXT_PUBLIC_API_URL`             | `http://localhost:8080` (o `http://api:8080` dentro de Docker)    |

### Cómo obtener la clave `anon`

Con el stack levantado:

```bash
docker compose -f ../aliquo-api/docker-compose.yml exec kong \
  printenv | grep -i jwt_secret
```

La clave `anon` es un JWT HS256 firmado con ese secreto y los claims
`{"role":"anon","iss":"supabase"}`. En local también sirve cualquier
valor no vacío mientras la API no valide tokens (estado actual: ver
`docs/BACKEND_BUGS.md` BUG-01).

> Si el frontend no encuentra estas variables, `/login` muestra un estado
> de error de configuración en lugar de fallar en silencio.

---

## 3. Frontend

```bash
cd ../aliquo
npm ci
npm run dev        # http://localhost:3000
```

Scripts disponibles:

| Script            | Qué hace                                  |
| ----------------- | ----------------------------------------- |
| `npm run dev`     | Desarrollo con Turbopack                  |
| `npm run build`   | Build de producción                       |
| `npm run start`   | Sirve el build                             |
| `npm run lint`    | ESLint sobre `src/`                       |
| `npm test`        | Vitest (matriz de acceso, membresías, formato) |

---

## 4. Bootstrap: dar de alta un usuario con rol

`POST /api/v1/usuarios` **no** crea usuarios en Supabase Auth; solo inserta
una fila en `usuarios`. El orden real para el primer administrador es:

1. Crear la cuenta en Supabase Auth (sign-up desde `/login` o
   `supabase.auth.admin.createUser`).
2. Insertar la fila en `usuarios` con el mismo `email`.
3. Insertar `roles` + `membresias` (ver `docs/BACKEND_BUGS.md`, BUG-01b:
   la API no tiene endpoints para `roles` ni `membresias`).

SQL de referencia para el primer admin (ajustar `comunidad_id`):

```sql
-- 1) usuario (el id de Supabase Auth debe coincidir si se usa ese id;
--    el frontend identifica por email mientras no exista la relacion)
INSERT INTO usuarios (email, nombres, apellidos, estado)
VALUES ('admin@aliquo.test', 'Admin', 'Demo', 'activo');

-- 2) rol unico por nombre (VARCHAR(20) en el esquema)
INSERT INTO roles (nombre, estado) VALUES ('Administrador', 'activo');

-- 3) membresia vigente (sin vigente_hasta = vigente abierta)
INSERT INTO membresias (usuario_id, comunidad_id, rol_id, estado, vigente_desde)
VALUES (
  (SELECT usuario_id FROM usuarios WHERE email = 'admin@aliquo.test'),
  1,
  (SELECT rol_id FROM roles WHERE nombre = 'Administrador' ORDER BY rol_id LIMIT 1),
  'activo',
  now()::date
);
```

Nombres de rol aceptados por el frontend (§04 del documento maestro):
`Super Admin`, `Administrador`, `Tesorería`, `Directiva`, `Propietario`,
`Inquilino / Residente`, `Guardia`. Cualquier otro valor se interpreta
como `desconocido` y no da acceso a pantallas.

---

## 5. Estado de las funcionalidades por fase

| Fase | Módulos | Estado en el frontend |
| ---- | ------- | --------------------- |
| 0–1  | Plataforma, maestros, A01–A03 | Disponibles (CRUD M01–M06, auth, selector de comunidad, estados) |
| 2    | Cobranzas P0 (M03/M04/M05), Access QR | **Pantallas "en preparación"**: el backend no expone esos endpoints aún |
| 3–4  | Cuentas por cobrar, avisos, A04 | Pendiente de endpoints |
| 5    | Pago, notificaciones | Pendiente de endpoints |

Los módulos sin endpoint **no muestran datos de prueba**: el usuario ve un
estado explícito de "módulo en preparación". Esto evita pantallas que
parecen funcionar y no lo están.

---

## 6. Próximos pasos recomendados (sin tocar el backend)

1. Exponer `roles` y `membresias` en la API (hoy solo se leen con
   `SELECT *` completo desde el frontend — ver BUG-02).
2. Activar `withAuth()` en `router.go` (BUG-01).
3. Paginación y filtrado por tenant en los listados (BUG-02, BUG-03).
4. SMTP en GoTrue local para recuperación de contraseña por email.
