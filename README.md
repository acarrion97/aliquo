# ALIQUO — Gestión residencial inteligente

> **Cobranzas claras. Comunidades conectadas.**

Frontend web y PWA bilingüe (ES/EN) de la plataforma **ALIQUO** ([github.com/acarrion97/aliquo](https://github.com/acarrion97/aliquo.git)), construido con **Next.js 16** (App Router, Turbopack), **React 19**, **TypeScript** y **Tailwind CSS 4**, siguiendo el **Manual de Identidad v1.0** del producto.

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
- **Principios rectores:** Consistencia, Legibilidad (alto contraste y aire visual), Confianza (nunca mostrar un pago como confirmado sin validación) y Escalabilidad (un único sistema de tokens y componentes en `src/app/globals.css`).

---

## Experiencias de producto

- **Landing y acceso:** Presentación visual con identidad de comunidad residencial, cambio de idioma ES/EN y acceso autenticado (`/login`).
- **Dashboard del administrador (`/dashboard`):** Resumen de la plataforma, métricas rápidas y acceso organizado por secciones a las 12 entidades del dominio Plataforma Base (*Empresas, Comunidades, Unidades, Personas, Usuarios, Roles, Permisos, Roles–Permisos, Membresías, Relaciones de unidad, Importaciones y Errores de importación*).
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

El CORS del API admite `http://localhost:3000` (origen del servidor de desarrollo).

---

## Variables de entorno

Copia `.env.example` a `.env.local` y completa los valores:

- `NEXT_PUBLIC_SUPABASE_URL` — gateway de Supabase Auth (p. ej. `http://localhost:54326`)
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — clave anónima pública firmada con el `JWT_SECRET` del stack
- `NEXT_PUBLIC_API_URL` — URL base de la API (p. ej. `http://localhost:8080`)

En producción solo se sustituyen credenciales: el código no cambia.

---

## Comandos

```bash
npm install     # instalar dependencias
npm run dev     # servidor de desarrollo (http://localhost:3000)
npm run build   # build de producción
npm run start   # sirve el build de producción
npm run lint    # eslint
```

---

## Arquitectura

```text
src/
  app/                      # Rutas (App Router)
    page.tsx                # Landing principal
    login/                  # Inicio de sesión y registro
    dashboard/              # Panel protegido
      page.tsx              # Vista general con métricas y secciones
      [entity]/             # CRUD genérico de las 12 entidades
    globals.css             # Tokens del manual de identidad v1
    manifest.ts             # Manifest PWA
  components/               # AppShell, AuthGate, ResourceView, RegisterSW, ui/
  lib/
    auth.tsx                # Sesión Supabase (AuthProvider)
    i18n.tsx                # Proveedor bilingüe ES/EN (LocaleProvider)
    i18n/dictionaries.ts    # Diccionarios ES/EN
    api/                    # Cliente HTTP + definición de los 12 recursos
    supabase/client.ts      # Cliente Supabase JS
public/
  icon.svg                  # Isotipo/ícono de la aplicación
  images/                   # Recursos visuales de la landing y dashboard
  sw.js                     # Service worker PWA
scripts/
  smoke.mjs                 # Prueba rápida de login + API autenticada
```

---

## Autenticación y PWA

1. Login contra Supabase Auth (GoTrue vía Kong) con correo y contraseña.
2. El `access_token` (`HS256`) se gestiona en la sesión de Supabase JS.
3. Cada petición a `aliquo-api` envía `Authorization: Bearer <access_token>`.
4. `app/manifest.ts` genera el manifest PWA (`standalone`, `#053E34`) y `public/sw.js` cachea estáticos en producción dejando las llamadas a API/Auth siempre en red.
