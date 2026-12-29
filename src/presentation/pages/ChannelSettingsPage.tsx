import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BellRing, CalendarDays, ExternalLink, KeyRound, Mail, MessageCircle, Save, Send, Smartphone } from "lucide-react";
import { apiRequest } from "@/infrastructure/api/client";
import { useAuth } from "@/modules/core/application/auth-context";
import { EntityGuard } from "@/modules/core/presentation/EntityGuard";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Input } from "@/shared/ui/Input";

type CredentialField = {
  id: string;
  label: string;
  secret?: boolean;
  placeholder?: string;
  optional?: boolean;
  type?: "text" | "number" | "select";
  options?: { value: string; label: string }[];
};
type GoogleMode = "service_account" | "oauth" | "none";
type ChannelState = {
  configurado: boolean;
  conectado?: boolean;
  servicio_configurado?: boolean;
  modo?: GoogleMode;
  servicio_error?: string;
  alcance?: "empresa" | "comunidad";
  empresa_id?: number;
  calendar_id?: string;
  service_account_email?: string;
  redirect_uri?: string;
  smtp_host?: string;
  smtp_port?: string;
  smtp_user?: string;
  smtp_security?: string;
  remitente?: string;
  password_configurado?: boolean;
};

const channels: { id: string; name: string; description: string; icon: typeof Mail; fields: CredentialField[]; help: string }[] = [
  { id: "google-calendar", name: "Google Calendar", description: "Conecta el calendario de la empresa y crea eventos de prueba.", icon: CalendarDays, fields: [
    { id: "calendar_id", label: "ID del calendario", placeholder: "primary" },
  ], help: "Las credenciales del servicio de Google se configuran en el archivo .env del servidor de API. Aquí solo se define el calendario de esta empresa." },
  { id: "correo", name: "Correo electrónico (SMTP)", description: "Envía una prueba con cualquier servidor de correo SMTP.", icon: Mail, fields: [
    { id: "smtp_host", label: "Servidor SMTP", placeholder: "smtp.ejemplo.com" },
    { id: "smtp_port", label: "Puerto", type: "number", placeholder: "587" },
    { id: "smtp_security", label: "Seguridad", type: "select", optional: true, options: [
      { value: "starttls", label: "STARTTLS (587)" },
      { value: "tls", label: "SSL/TLS implícito (465)" },
      { value: "none", label: "Sin cifrado (red interna)" },
    ] },
    { id: "remitente", label: "Remitente", placeholder: "ALIQUO <avisos@tudominio.com>" },
    { id: "smtp_user", label: "Usuario SMTP (opcional)", placeholder: "usuario@tudominio.com", optional: true },
    { id: "smtp_password", label: "Contraseña SMTP (opcional)", secret: true, optional: true },
  ], help: "Compatible con Gmail, Microsoft 365, Zoho, Amazon SES, Mailgun, SendGrid, Resend, Brevo, Postfix o cualquier servidor SMTP propio." },
  { id: "whatsapp", name: "WhatsApp", description: "Envía una prueba con WhatsApp Cloud API.", icon: MessageCircle, fields: [
    { id: "access_token", label: "Token de acceso", secret: true }, { id: "phone_number_id", label: "ID del número de teléfono" },
  ], help: "En Meta for Developers abre tu aplicación → WhatsApp → Configuración de API. Usa un emisor habilitado." },
  { id: "sms", name: "SMS", description: "Envía una prueba con Twilio.", icon: Smartphone, fields: [
    { id: "account_sid", label: "Twilio Account SID" }, { id: "auth_token", label: "Twilio Auth Token", secret: true }, { id: "remitente", label: "Número emisor", placeholder: "+593..." },
  ], help: "En Twilio Console copia Account SID y Auth Token y registra el número emisor. Las cuentas trial deben verificar el destino." },
];

export default function ChannelSettingsPage() {
  const { session, activeCommunity } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [configured, setConfigured] = useState<Record<string, boolean>>({});
  const [connected, setConnected] = useState<Record<string, boolean>>({});
  const [googleState, setGoogleState] = useState<ChannelState | null>(null);
  const [emailPasswordSet, setEmailPasswordSet] = useState(false);
  const [values, setValues] = useState<Record<string, Record<string, string>>>({});
  const [recipients, setRecipients] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [loaded, setLoaded] = useState(false);
  const token = session?.access_token;
  const communityId = activeCommunity?.comunidad_id;

  useEffect(() => {
    if (!token || !communityId) return;
    let alive = true;
    setLoaded(false);
    setMessages({});
    Promise.all(channels.map(async ({ id }) => {
      try {
        const result = await apiRequest<{ data: ChannelState }>(`/api/v1/integraciones/canales/${id}`, { token, query: { comunidad_id: communityId } });
        return [id, result.data] as const;
      } catch { return [id, { configurado: false, conectado: false } satisfies ChannelState] as const; }
    })).then((result) => {
      if (!alive) return;
      const google = result.find(([id]) => id === "google-calendar")?.[1] ?? null;
      const correo = result.find(([id]) => id === "correo")?.[1] ?? null;
      setConfigured(Object.fromEntries(result.map(([id, data]) => [id, data.configurado])));
      setConnected(Object.fromEntries(result.map(([id, data]) => [id, data.conectado ?? data.configurado])));
      setGoogleState(google);
      setEmailPasswordSet(Boolean(correo?.password_configurado));
      const initialValues: Record<string, Record<string, string>> = {};
      if (google?.calendar_id) initialValues["google-calendar"] = { calendar_id: google.calendar_id };
      initialValues.correo = {
        smtp_host: correo?.smtp_host ?? "",
        smtp_port: correo?.smtp_port ?? "",
        smtp_security: correo?.smtp_security ?? "starttls",
        remitente: correo?.remitente ?? "",
        smtp_user: correo?.smtp_user ?? "",
        smtp_password: "",
      };
      setValues(initialValues);
      setLoaded(true);
    });
    return () => { alive = false; };
  }, [token, communityId]);

  useEffect(() => {
    const google = searchParams.get("google");
    if (!google) return;
    setMessages((state) => ({ ...state, "google-calendar": { ok: google === "connected", text: google === "connected" ? "Google Calendar quedó conectado para la empresa." : "No se pudo completar la autorización de Google." } }));
    const next = new URLSearchParams(searchParams);
    next.delete("google");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  async function save(id: string) {
    if (!token || !communityId) return;
    setBusy((state) => ({ ...state, [id]: "save" }));
    try {
      const result = await apiRequest<{ data: ChannelState }>(`/api/v1/integraciones/canales/${id}`, { method: "PUT", token, query: { comunidad_id: communityId }, body: { comunidad_id: communityId, credenciales: values[id] ?? {} } });
      setConfigured((state) => ({ ...state, [id]: result.data.configurado }));
      setConnected((state) => ({ ...state, [id]: result.data.conectado ?? result.data.configurado }));
      if (id === "google-calendar") {
        setGoogleState(result.data);
        setValues((state) => ({ ...state, [id]: { calendar_id: result.data.calendar_id ?? "" } }));
        setMessages((state) => ({ ...state, [id]: { ok: true, text: "Calendario de la empresa guardado." } }));
      } else if (id === "correo") {
        setEmailPasswordSet(Boolean(result.data.password_configurado));
        setValues((state) => ({ ...state, [id]: {
          smtp_host: result.data.smtp_host ?? "",
          smtp_port: result.data.smtp_port ?? "",
          smtp_security: result.data.smtp_security ?? "starttls",
          remitente: result.data.remitente ?? "",
          smtp_user: result.data.smtp_user ?? "",
          smtp_password: "",
        } }));
        setMessages((state) => ({ ...state, [id]: { ok: true, text: "Configuración SMTP guardada cifrada en el servidor." } }));
      } else {
        setValues((state) => ({ ...state, [id]: {} }));
        setMessages((state) => ({ ...state, [id]: { ok: true, text: "Credenciales guardadas cifradas en el servidor." } }));
      }
    } catch (error) {
      setMessages((state) => ({ ...state, [id]: { ok: false, text: error instanceof Error ? error.message : "No se pudo guardar." } }));
    } finally { setBusy((state) => ({ ...state, [id]: "" })); }
  }

  async function test(id: string) {
    if (!token || !communityId) return;
    setBusy((state) => ({ ...state, [id]: "test" }));
    try {
      await apiRequest(`/api/v1/integraciones/canales/${id}/prueba`, { method: "POST", token, query: { comunidad_id: communityId }, body: { comunidad_id: communityId, destinatario: recipients[id] } });
      setMessages((state) => ({ ...state, [id]: { ok: true, text: id === "google-calendar" ? "Se creó un evento de prueba en el calendario." : "El proveedor aceptó el mensaje de prueba." } }));
    } catch (error) {
      setMessages((state) => ({ ...state, [id]: { ok: false, text: error instanceof Error ? error.message : "Falló la prueba." } }));
    } finally { setBusy((state) => ({ ...state, [id]: "" })); }
  }

  async function connectGoogle() {
    if (!token || !communityId) return;
    setBusy((state) => ({ ...state, "google-calendar": "connect" }));
    try {
      const result = await apiRequest<{ data: { url: string } }>("/api/v1/integraciones/google/autorizar", { method: "POST", token, query: { comunidad_id: communityId }, body: { comunidad_id: communityId } });
      window.location.assign(result.data.url);
    } catch (error) {
      setMessages((state) => ({ ...state, "google-calendar": { ok: false, text: error instanceof Error ? error.message : "No se pudo iniciar OAuth." } }));
      setBusy((state) => ({ ...state, "google-calendar": "" }));
    }
  }

  const googleMode: GoogleMode = googleState?.modo ?? "none";
  const googleServiceReady = Boolean(googleState?.servicio_configurado);
  const channelBadge = (id: string) => {
    if (!loaded) return "Consultando…";
    if (id === "google-calendar" && !googleServiceReady) return "Servicio pendiente";
    if (connected[id]) return "Conectado";
    if (configured[id]) {
      if (id === "google-calendar") return googleMode === "oauth" ? "Falta autorizar" : "Calendario guardado";
      if (id === "correo") return "Requiere SMTP";
      return "Credenciales guardadas";
    }
    return "Pendiente";
  };

  return <EntityGuard slug="configuracion-canales">
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-caption font-semibold uppercase tracking-wider text-brand-700">Comunicaciones</p>
        <h1 className="mt-1 text-display font-bold text-brand-900">Configuración de canales</h1>
        <p className="mt-2 max-w-3xl text-body text-slate-brand">Configura y prueba proveedores para la comunidad {activeCommunity?.nombre ?? "activa"}. Google Calendar se comparte a nivel de empresa.</p>
      </header>
      <Alert tone="info" title="Credenciales protegidas">El servicio de Google Calendar se configura en el <code>.env</code> del API y se comparte entre todas las comunidades de la empresa. Las claves de correo, WhatsApp y SMS se cifran en el servidor y nunca se vuelven a mostrar.</Alert>
      <section className="grid gap-4 lg:grid-cols-2" aria-label="Canales disponibles">
        {channels.map(({ id, name, description, icon: Icon, fields, help }) => {
          const isGoogle = id === "google-calendar";
          return <article key={id} className="rounded-card border border-brand-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3"><span className="rounded-button bg-brand-100 p-2.5 text-brand-800"><Icon size={21} aria-hidden="true" /></span><div><h2 className="text-heading font-bold text-brand-900">{name}</h2><p className="mt-1 text-label text-slate-brand">{description}</p></div></div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-caption font-semibold ${connected[id] && (!isGoogle || googleServiceReady) ? "bg-brand-100 text-brand-900" : "bg-amber-50 text-amber-800"}`}>{channelBadge(id)}</span>
            </div>
            <div className="mt-5 border-t border-brand-100 pt-4">
              <h3 className="flex items-center gap-2 text-label font-semibold text-brand-900"><KeyRound size={15} aria-hidden="true" />{isGoogle ? "Calendario de la empresa" : "Credenciales"}</h3>
              {isGoogle && loaded && <div className="mt-3 rounded-button border border-brand-100 bg-surface p-3 text-caption text-slate-brand">
                {googleMode === "service_account" && <p><strong className="text-brand-900">Modo activo:</strong> Cuenta de servicio (<code>.env</code>){googleState?.empresa_id ? ` · Empresa #${googleState.empresa_id}` : ""}. Comparte el calendario con <code className="break-all rounded bg-white px-1.5 py-0.5">{googleState?.service_account_email}</code> con permiso para editar eventos.</p>}
                {googleMode === "oauth" && <p><strong className="text-brand-900">Modo activo:</strong> OAuth 2.0 (<code>.env</code>){googleState?.empresa_id ? ` · Empresa #${googleState.empresa_id}` : ""}. Autoriza la cuenta de Google de la empresa.{googleState?.redirect_uri && <> URI de retorno: <code className="break-all rounded bg-white px-1.5 py-0.5">{googleState.redirect_uri}</code></>}</p>}
                {googleMode === "none" && <p className="text-amber-900"><strong>Servicio no configurado en el servidor:</strong> define <code>GOOGLE_SERVICE_ACCOUNT_JSON</code> o <code>GOOGLE_CLIENT_ID</code>, <code>GOOGLE_CLIENT_SECRET</code> y <code>GOOGLE_OAUTH_REDIRECT_URL</code> en el <code>.env</code> del API.{googleState?.servicio_error ? ` Detalle: ${googleState.servicio_error}` : ""}</p>}
              </div>}
              <div className={`mt-3 grid gap-3 ${isGoogle ? "grid-cols-1" : "sm:grid-cols-2"}`}>
                {fields.map((field) => {
                  const placeholder = field.id === "smtp_password" && emailPasswordSet
                    ? "Guardada · escribe para reemplazar"
                    : isGoogle && googleMode === "service_account"
                      ? "id-del-calendario@group.calendar.google.com"
                      : field.placeholder ?? (configured[id] && !field.optional ? "Guardado · escribe para reemplazar" : field.optional ? "Opcional" : "Obligatorio");
                  if (field.type === "select" && field.options) {
                    return <label key={field.id} className="flex flex-col gap-1.5 text-caption font-semibold text-brand-900">{field.label}
                      <select
                        className="rounded-button border border-brand-200 bg-white px-3.5 py-2.5 text-body font-normal text-brand-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
                        value={values[id]?.[field.id] ?? field.options[0].value}
                        onChange={(event) => setValues((state) => ({ ...state, [id]: { ...state[id], [field.id]: event.target.value } }))}
                      >
                        {field.options.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                      </select>
                    </label>;
                  }
                  return <label key={field.id} className="text-caption font-semibold text-brand-900">{field.label}<Input type={field.secret ? "password" : field.type ?? "text"} autoComplete="new-password" placeholder={placeholder} value={values[id]?.[field.id] ?? ""} onChange={(event) => setValues((state) => ({ ...state, [id]: { ...state[id], [field.id]: event.target.value } }))} /></label>;
                })}
              </div>
              <p className="mt-4 text-caption leading-relaxed text-slate-brand"><strong className="text-brand-900">{isGoogle ? "Nota:" : "Configuración del proveedor:"}</strong> {help}</p>
              {messages[id] && <p role="status" className={`mt-3 text-caption ${messages[id].ok ? "text-brand-800" : "text-red-700"}`}>{messages[id].text}</p>}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button size="sm" loading={busy[id] === "save"} onClick={() => void save(id)}><Save size={15} aria-hidden="true" />{isGoogle ? "Guardar calendario" : "Guardar credenciales"}</Button>
                {isGoogle ? <>
                  {googleMode === "oauth" && <Button size="sm" variant="secondary" disabled={!googleServiceReady} loading={busy[id] === "connect"} onClick={() => void connectGoogle()}><ExternalLink size={15} aria-hidden="true" />Autorizar Google</Button>}
                  <Button size="sm" variant="secondary" disabled={!googleServiceReady || !connected[id]} loading={busy[id] === "test"} onClick={() => void test(id)}><Send size={15} aria-hidden="true" />Crear evento prueba</Button>
                </> : <>
                  <Input aria-label={`Destinatario de prueba para ${name}`} placeholder={id === "correo" ? "correo@ejemplo.com" : "+593..."} value={recipients[id] ?? ""} onChange={(event) => setRecipients((state) => ({ ...state, [id]: event.target.value }))} className="max-w-56" />
                  <Button size="sm" variant="secondary" disabled={!connected[id] || !recipients[id]} loading={busy[id] === "test"} onClick={() => void test(id)}><Send size={15} aria-hidden="true" />Enviar prueba</Button>
                </>}
              </div>
            </div>
          </article>;
        })}
      </section>
      <div className="rounded-card border border-brand-200 bg-surface p-4 text-label text-slate-brand"><div className="flex gap-3"><BellRing className="mt-0.5 shrink-0 text-brand-700" size={19} aria-hidden="true" /><p>Los botones de prueba envían mensajes reales o crean un evento en el calendario de la empresa. Para Google Calendar, el administrador del sistema configura <code>GOOGLE_SERVICE_ACCOUNT_JSON</code> o <code>GOOGLE_CLIENT_ID</code> / <code>GOOGLE_CLIENT_SECRET</code> / <code>GOOGLE_OAUTH_REDIRECT_URL</code> en el <code>.env</code> del API.</p></div></div>
    </div>
  </EntityGuard>;
}
