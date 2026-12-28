import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BellRing, CalendarDays, ExternalLink, KeyRound, Mail, MessageCircle, Save, Send, Smartphone } from "lucide-react";
import { apiRequest } from "@/infrastructure/api/client";
import { useAuth } from "@/modules/core/application/auth-context";
import { EntityGuard } from "@/modules/core/presentation/EntityGuard";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Input } from "@/shared/ui/Input";

type CredentialField = { id: string; label: string; secret?: boolean; placeholder?: string };
const channels: { id: string; name: string; description: string; icon: typeof Mail; fields: CredentialField[]; help: string }[] = [
  { id: "google-calendar", name: "Google Calendar", description: "Conecta un calendario y crea eventos de prueba.", icon: CalendarDays, fields: [
    { id: "client_id", label: "ID de cliente OAuth 2.0" }, { id: "client_secret", label: "Secreto de cliente OAuth 2.0", secret: true }, { id: "calendar_id", label: "ID del calendario", placeholder: "primary" },
  ], help: "En Google Cloud Console habilita Calendar API, configura la pantalla de consentimiento OAuth y agrega la URI de retorno indicada por tu API." },
  { id: "correo", name: "Correo electrónico", description: "Envía una prueba con Resend.", icon: Mail, fields: [
    { id: "api_key", label: "Clave API de Resend", secret: true }, { id: "remitente", label: "Remitente verificado", placeholder: "ALIQUO <avisos@tudominio.com>" },
  ], help: "En Resend crea una API key y verifica el dominio que usarás como remitente." },
  { id: "whatsapp", name: "WhatsApp", description: "Envía una prueba con WhatsApp Cloud API.", icon: MessageCircle, fields: [
    { id: "access_token", label: "Token de acceso", secret: true }, { id: "phone_number_id", label: "ID del número de teléfono" },
  ], help: "En Meta for Developers abre tu aplicación → WhatsApp → Configuración de API. Usa un emisor habilitado." },
  { id: "sms", name: "SMS", description: "Envía una prueba con Twilio.", icon: Smartphone, fields: [
    { id: "account_sid", label: "Twilio Account SID" }, { id: "auth_token", label: "Twilio Auth Token", secret: true }, { id: "remitente", label: "Número emisor", placeholder: "+593..." },
  ], help: "En Twilio Console copia Account SID y Auth Token y registra el número emisor. Las cuentas trial deben verificar el destino." },
];
type ChannelState = { configurado: boolean; conectado?: boolean; redirect_uri?: string };

export default function ChannelSettingsPage() {
  const { session, activeCommunity } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [configured, setConfigured] = useState<Record<string, boolean>>({});
  const [connected, setConnected] = useState<Record<string, boolean>>({});
  const [googleRedirect, setGoogleRedirect] = useState("");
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
    Promise.all(channels.map(async ({ id }) => {
      try {
        const result = await apiRequest<{ data: ChannelState }>(`/api/v1/integraciones/canales/${id}`, { token, query: { comunidad_id: communityId } });
        return [id, result.data] as const;
      } catch { return [id, { configurado: false, conectado: false } satisfies ChannelState] as const; }
    })).then((result) => {
      if (!alive) return;
      setConfigured(Object.fromEntries(result.map(([id, data]) => [id, data.configurado])));
      setConnected(Object.fromEntries(result.map(([id, data]) => [id, data.conectado ?? data.configurado])));
      setGoogleRedirect(result.find(([id]) => id === "google-calendar")?.[1].redirect_uri ?? "");
      setLoaded(true);
    });
    return () => { alive = false; };
  }, [token, communityId]);

  useEffect(() => {
    const google = searchParams.get("google");
    if (!google) return;
    setMessages((state) => ({ ...state, "google-calendar": { ok: google === "connected", text: google === "connected" ? "Google Calendar quedó conectado." : "No se pudo completar la autorización de Google." } }));
    const next = new URLSearchParams(searchParams);
    next.delete("google");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  async function save(id: string) {
    if (!token || !communityId) return;
    setBusy((state) => ({ ...state, [id]: "save" }));
    try {
      const result = await apiRequest<{ data: ChannelState }>(`/api/v1/integraciones/canales/${id}`, { method: "PUT", token, query: { comunidad_id: communityId }, body: { comunidad_id: communityId, credenciales: values[id] ?? {} } });
      setConfigured((state) => ({ ...state, [id]: true }));
      setConnected((state) => ({ ...state, [id]: result.data.conectado ?? true }));
      setValues((state) => ({ ...state, [id]: {} }));
      setMessages((state) => ({ ...state, [id]: { ok: true, text: "Credenciales guardadas cifradas en el servidor." } }));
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

  return <EntityGuard slug="configuracion-canales">
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-caption font-semibold uppercase tracking-wider text-brand-700">Comunicaciones</p>
        <h1 className="mt-1 text-display font-bold text-brand-900">Configuración de canales</h1>
        <p className="mt-2 max-w-3xl text-body text-slate-brand">Configura y prueba proveedores para la comunidad {activeCommunity?.nombre ?? "activa"}.</p>
      </header>
      <Alert tone="info" title="Credenciales protegidas">Las claves se cifran en el servidor y nunca se vuelven a mostrar. Escribe una clave solo cuando quieras reemplazarla.</Alert>
      {googleRedirect && <p className="text-caption text-slate-brand">URI de retorno de Google: <code className="break-all rounded bg-surface px-1.5 py-1">{googleRedirect}</code></p>}
      <section className="grid gap-4 lg:grid-cols-2" aria-label="Canales disponibles">
        {channels.map(({ id, name, description, icon: Icon, fields, help }) => <article key={id} className="rounded-card border border-brand-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3"><span className="rounded-button bg-brand-100 p-2.5 text-brand-800"><Icon size={21} aria-hidden="true" /></span><div><h2 className="text-heading font-bold text-brand-900">{name}</h2><p className="mt-1 text-label text-slate-brand">{description}</p></div></div>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-caption font-semibold ${connected[id] ? "bg-brand-100 text-brand-900" : "bg-amber-50 text-amber-800"}`}>{!loaded ? "Consultando…" : connected[id] ? "Conectado" : configured[id] ? "Credenciales guardadas" : "Pendiente"}</span>
          </div>
          <div className="mt-5 border-t border-brand-100 pt-4">
            <h3 className="flex items-center gap-2 text-label font-semibold text-brand-900"><KeyRound size={15} aria-hidden="true" />Credenciales</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {fields.map((field) => <label key={field.id} className="text-caption font-semibold text-brand-900">{field.label}<Input type={field.secret ? "password" : "text"} autoComplete="new-password" placeholder={field.placeholder ?? (configured[id] ? "Guardado · escribe para reemplazar" : "Obligatorio")} value={values[id]?.[field.id] ?? ""} onChange={(event) => setValues((state) => ({ ...state, [id]: { ...state[id], [field.id]: event.target.value } }))} /></label>)}
            </div>
            <p className="mt-4 text-caption leading-relaxed text-slate-brand"><strong className="text-brand-900">Configuración del proveedor:</strong> {help}</p>
            {messages[id] && <p role="status" className={`mt-3 text-caption ${messages[id].ok ? "text-brand-800" : "text-red-700"}`}>{messages[id].text}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button size="sm" loading={busy[id] === "save"} onClick={() => void save(id)}><Save size={15} aria-hidden="true" />Guardar credenciales</Button>
              {id === "google-calendar" ? <>
                <Button size="sm" variant="secondary" disabled={!configured[id]} loading={busy[id] === "connect"} onClick={() => void connectGoogle()}><ExternalLink size={15} aria-hidden="true" />Autorizar Google</Button>
                <Button size="sm" variant="secondary" disabled={!connected[id]} loading={busy[id] === "test"} onClick={() => void test(id)}><Send size={15} aria-hidden="true" />Crear evento prueba</Button>
              </> : <>
                <Input aria-label={`Destinatario de prueba para ${name}`} placeholder={id === "correo" ? "correo@ejemplo.com" : "+593..."} value={recipients[id] ?? ""} onChange={(event) => setRecipients((state) => ({ ...state, [id]: event.target.value }))} className="max-w-56" />
                <Button size="sm" variant="secondary" disabled={!connected[id] || !recipients[id]} loading={busy[id] === "test"} onClick={() => void test(id)}><Send size={15} aria-hidden="true" />Enviar prueba</Button>
              </>}
            </div>
          </div>
        </article>)}
      </section>
      <div className="rounded-card border border-brand-200 bg-surface p-4 text-label text-slate-brand"><div className="flex gap-3"><BellRing className="mt-0.5 shrink-0 text-brand-700" size={19} aria-hidden="true" /><p>Los botones de prueba envían mensajes reales o crean un evento en el calendario seleccionado. Para Google agrega a tus credenciales OAuth la URI de retorno configurada en <code>GOOGLE_OAUTH_REDIRECT_URL</code> del servidor de API.</p></div></div>
    </div>
  </EntityGuard>;
}
