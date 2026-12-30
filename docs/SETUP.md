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

| Variable                  | Origen                                                            |
| ------------------------- | ----------------------------------------------------------------- |
| `SUPABASE_URL`            | Gateway Kong: `http://localhost:54326`                            |
| `SUPABASE_ANON_KEY`       | Clave **anon** / publishable de GoTrue (ver abajo)                |
| `API_URL`                 | `http://localhost:8080` (o `http://api:8080` dentro de Docker)    |

`SUPABASE_STORAGE_BUCKET` es opcional; por defecto usa `adjuntos`.
Los nombres van sin prefijo `VITE_` para permitir `visibility: secret` en el panel
de Vercel (en el navegador siguen quedando expuestos dentro del build).
Las variables `VITE_*` y `NEXT_PUBLIC_*` siguen leyéndose como respaldo para
facilitar la migración.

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
| `npm run dev`     | Desarrollo con Vite                       |
| `npm run build`   | TypeScript y build de producción          |
| `npm run preview` | Previsualiza el build de producción       |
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

Script incluido (idempotente, usa la propia API con tu token de sesión):

```bash
node scripts/seed-admin.mjs
```

Crea para `admin@aliquo.test` (reutiliza empresa y comunidad existentes):

1. `personas` → 2. `usuarios` (mismo email que Supabase Auth) →
3. `roles` (nombre `Administrador`, se normaliza al código §04) →
4. `membresias` vigente (estado `activo`, sin `vigente_hasta`).

Si el usuario ya existía solo asegura rol y membresía. Sin ese paso el
login de Supabase funciona pero la app muestra "Usuario sin configurar"
(la sesión no tiene fila en `usuarios` que cargar como perfil).

Nombres de rol aceptados por el frontend (§04 del documento maestro):
`Super Admin`, `Administrador`, `Tesorería`, `Directiva`, `Propietario`,
`Inquilino / Residente`, `Guardia`. Cualquier otro valor se interpreta
como `desconocido` y no da acceso a pantallas.

---

## 5. Estado de las funcionalidades por fase

| Fase | Módulos | Estado en el frontend |
| ---- | ------- | --------------------- |
| 0–1  | Plataforma, maestros, A01–A03 | Disponibles (CRUD M01–M06, auth, selector de comunidad, estados) |
| 2    | Cobranzas (M03/M04), ALIQUO Access (A01/A02), Documentos y soportes (M08/M09) | Disponibles: CRUD completo contra la API (los catálogos de tipos y estados se proponen en el frontend) |
| 3–4  | Cartera / informes (M05), portal del residente (M06), bitácora (A03) | **Pantallas "en preparación"**: el backend aún no expone esos endpoints |
| 5    | Recordatorios (M07), reservas (M11), Access avanzado (A04), integraciones (M12) | Pendiente de endpoints |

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
