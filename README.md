# ALIQUO — Gestión residencial inteligente

> **Cobranzas claras. Comunidades conectadas.**

Frontend web y PWA bilingüe (ES/EN) de la plataforma **ALIQUO** ([github.com/acarrion97/aliquo](https://github.com/acarrion97/aliquo.git)), construido con **React 19**, **React Router 7**, **Vite**, **TypeScript** y **Tailwind CSS 4**, siguiendo el **Manual de Identidad v1.0** del producto.

---

## Esencia de marca

Un sistema confiable para las finanzas y la convivencia residencial que conecta a **administradores, propietarios y residentes** en una experiencia sencilla para gestionar alícuotas, pagos, solicitudes y comunicación.

- **Promesa:** Orden financiero. Confianza compartida. Comunidades que avanzan.
- **Propósito:** Simplificar la administración residencial.
- **Personalidad:** Clara, cercana, segura y moderna.
- **Valor central:** Transparencia en cada movimiento.
- **Voz de marca y microcopy:** Cercana (nunca informal de más), precisa (nunca técnica de más) y transparente (nunca alarmista). Tono sereno, útil y humano.

---

## Sistema de identidad y UI (v1.0)

### Logotipo e isotipo

- **Isotipo:** Cuatro viviendas conectadas a un núcleo común que simbolizan organización, pertenencia y comunidad.
- **Wordmark:** `ALIQUO` en mayúsculas para comunicar solidez, claridad y tecnología accesible.
- **Descriptor:** *Gestión residencial inteligente*.
- **Recursos oficiales:** `public/aliquo-logo.png` y `public/aliquo-icon.png`, extraídos del manual de identidad PDF.
- **Reglas de respeto:** No rotar ni deformar el isotipo, no sustituir las ventanas ni el círculo central, no añadir sombras o contornos ajenos y respetar un área libre mínima alrededor del símbolo (con versión inversa clara sobre fondo Verde Bosque).

### Paleta cromática

| Token | Color | Hex | Uso principal |
|---|---|---|---|
| `brand-900` | Verde Bosque | `#053E34` | Identidad, navegación y encabezados |
| `brand-700` | Verde Cobranza | `#118C69` | Datos, enlaces activos y énfasis |
| `brand-500` | Menta Aliquo | `#39CE99` | Acciones principales y detalles |
| `brand-200` | Menta Pálido | `#A2ECD1` | Superficies suaves y badges |
| `surface` | Marfil | `#F8FAF7` | Fondo de aplicación |
| `slate-brand` | Gris Mineral | `#687E76` | Texto secundario y metadatos |

### Tipografía y escala UI

- **Títulos y comunicación:** `Manrope` (pesos `600`, `700`, `800`) para encabezados, datos destacados y páginas comerciales.
- **Interfaz y datos:** `Inter` (pesos `400`, `500`, `600`) para menús, formularios, tablas, botones y mensajes.
- **Escala tipográfica:** `32 px` titular (`text-display`) · `24 px` sección (`text-title`) · `16 px` cuerpo (`text-body`) · `14 px` dato (`text-label`) · `12 px` metadato (`text-caption`).

### Reglas de componentes y diseño

- **Botones y controles:** Radio `12 px` (`rounded-button`), espaciado en múltiplos de `8 px`.
- **Tarjetas y métricas:** Radio `16 px` (`rounded-card`), borde suave y sombra discreta evitando bloques sobrecargados.
- **Estados e indicadores:** Siempre acompañar el color con texto claro y registro verificable (p. ej. *Pagado*, *Pendiente de validar*, *Vencido*; en comprobantes del residente: *comprobante recibido*, *en validación* y *pago confirmado*).
- **Principios rectores:** Consistencia, Legibilidad (alto contraste y aire visual), Confianza (nunca mostrar un pago como confirmado sin validación) y Escalabilidad (un único sistema de tokens y componentes en `src/styles/globals.css`).

---

## Experiencias de producto

- **Landing y acceso:** Presentación visual con identidad de comunidad residencial, cambio de idioma ES/EN y acceso autenticado (`/login`).
- **Dashboard del administrador (`/dashboard`):** Resumen de la plataforma, métricas rápidas y acceso organizado por secciones a las 51 entidades que publica la API: Plataforma Base (12), Suscripciones SaaS (7), Cobranzas (10), Estructura (4), Acceso y membresías (4), Operación (2), ALIQUO Access (11), Documentos y soportes (6), Auditoría (1) y Comunicaciones (4). Cada sección se filtra con la matriz de acceso por rol (§04).
- **Compartir pase QR (ALIQUO Access):** desde la pantalla Invitaciones, la acción **Compartir QR** emite el pase de la invitación y ofrece *Enviar por WhatsApp*, *Copiar enlace* y *Descargar PNG*. El invitado abre la página pública `/qr?token=…` sin sesión ni instalación, ve el resultado del pase con texto e icono (nunca solo color) y el código a mostrar en la garita. El API solo guarda el hash SHA-256, revoca la emisión anterior y registra la emisión en la bitácora (`POST /api/v1/invitaciones/{id}/qr`, `GET /qr/validate`).
- **Portal del residente (extensión MVP):** Consulta de estado de cuenta, pago o reporte de comprobantes, descarga de recibos, seguimiento de solicitudes y avisos comunitarios.

---

## Requisitos del entorno local

El backend debe estar levantado desde **aliquo-api**:

```bash
cd ../aliquo-api && docker compose up -d
```

Servicios esperados:

| Servicio | URL |
|---|---|
| API ALIQUO (Gin) | `http://localhost:8080` |
| Supabase Auth (Kong) | `http://localhost:54326` |
| Postgres | `127.0.0.1:54325` |

El CORS del API refleja el origen cuando `CORS_ALLOW_ORIGIN` no está
definido (solo desarrollo). Ver `docs/BACKEND_BUGS.md` (BUG-06).

---

## Variables de entorno

Copia `.env.example` a `.env.local` y completa los valores:

- `SUPABASE_URL` — gateway de Supabase Auth (Kong, p. ej. `http://localhost:54326`)
- `SUPABASE_ANON_KEY` — clave anónima pública firmada con el `JWT_SECRET` del stack (nunca `service_role` ni `sb_secret_`)
- `SUPABASE_STORAGE_BUCKET` — bucket privado para documentos (por defecto `adjuntos`); configurar sus políticas de Storage para usuarios autenticados
- `API_URL` — URL base de la API ALIQUO (p. ej. `http://localhost:8080`)

Los nombres van sin prefijo `VITE_` para permitir `visibility: secret` en el panel de Vercel; ten en cuenta que `vite.config.ts` igual los inyecta en el bundle del navegador durante el build. Se mantiene compatibilidad con `VITE_*` y `NEXT_PUBLIC_*`.

En producción solo se sustituyen credenciales: el código no cambia.
Si faltan, `/login` muestra un estado de error de configuración.
Los archivos se cargan al bucket privado al guardar un registro de `adjuntos`;
los formularios que referencian `adjunto_id` seleccionan adjuntos ya registrados.

---

## Comandos

```bash
npm install     # instalar dependencias
npm run dev     # Vite (http://localhost:3000)
npm run build   # TypeScript + build de producción
npm run preview # previsualiza el build de producción
npm run lint    # ESLint sobre src/
npm test        # Vitest (permisos, membresías, formato)
```

---

## Arquitectura

```text
src/
  App.tsx                   # Mapa de rutas (React Router)
  main.tsx                  # Entrada React y providers globales
  presentation/
    pages/                  # Landing, login, dashboard, CRUD genérico y QR
    components/             # Componentes de presentación reutilizables
  styles/globals.css        # Tokens del manual de identidad v1
  modules/core/             # feature "core" (Clean Architecture)
    domain/                 # roles.ts, modules.ts
    application/            # auth-context.tsx (sesión/perfil/rol), permissions.ts
    presentation/           # AppShell, AuthGate, EntityGuard, CommunitySelector
  shared/
    ui/                     # design system (27 componentes) + ScreenState
    utils/, constants/      # cn, format (USD/Guayaquil), storage-keys
  infrastructure/
    api/                    # cliente HTTP + errores centralizados
    auth/                   # cliente Supabase (@supabase/ssr)
    configuration/, query/, storage/
  composition/providers.tsx # Query > Toast > Locale > Auth
  components/               # ResourceView (CRUD genérico), RegisterSW
public/
  icon.svg                  # Isotipo/ícono de la aplicación
  images/                   # Recursos visuales de la landing y dashboard
  sw.js                     # Service worker PWA
docs/
  SETUP.md                  # arranque del entorno y alta inicial de usuarios
  BACKEND_BUGS.md           # hallazgos del backend (sin modificar aliquo-api)
```

---

## Autenticación y PWA

1. Login contra Supabase Auth (GoTrue vía Kong) con correo y contraseña.
2. La sesión vive en **cookies** (`@supabase/ssr`); `AuthGate` protege las
   rutas del dashboard en el cliente y `EntityGuard` aplica los permisos por rol.
3. Las rutas privadas se protegen en el cliente mediante `AuthGate` y
   `EntityGuard`; el `access_token` se envía a `aliquo-api` como
   `Authorization: Bearer <access_token>`. **Atención:** hoy el backend
   no lo valida (ver `docs/BACKEND_BUGS.md`, BUG-01).
4. El rol activo es el de la **membresía vigente** de la comunidad
   seleccionada (§04); sin membresía vigente se muestra un estado
   explicativo y no se piden datos.
5. `public/manifest.webmanifest` define el manifest PWA (`standalone`, `#053E34`) y
   `public/sw.js` cachea estáticos en producción dejando las llamadas a
   API/Auth siempre en red.
