"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import QRCode from "qrcode";
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Link2,
  ShieldAlert,
  Share2,
  XCircle,
} from "lucide-react";
import { apiRequest } from "@/infrastructure/api/client";
import { useLocale } from "@/lib/i18n";
import { Button } from "@/shared/ui/Button";
import { Spinner } from "@/shared/ui/Spinner";

type QRValidation = {
  valid: boolean;
  estado: string;
  motivo?: string;
  fecha_expiracion?: string | null;
  usos_consumidos?: number;
  limite_usos?: number;
  invitacion?: {
    invitacion_id?: number | null;
    comunidad_id?: number | null;
    unidad_id?: number | null;
    visitante_id?: number | null;
    tipo_invitacion?: string | null;
    motivo?: string | null;
    validez_inicio?: string | null;
    validez_final?: string | null;
    estado?: string | null;
  };
};

/**
 * Página del pase QR compartido por WhatsApp (Documento Maestro v2.0,
 * secciones 08.A y 12): el invitado abre el enlace, ve el resultado del
 * pase con texto + icono (nunca solo color) y los datos mínimos de la
 * invitación. No requiere sesión ni instalación de app.
 */
export function QRPassClient({ token }: { token: string }) {
  const { t } = useLocale();
  const [copied, setCopied] = useState(false);

  const validation = useQuery({
    queryKey: ["qr-validate", token],
    queryFn: () =>
      apiRequest<{ data: QRValidation }>("/qr/validate", {
        query: { token },
      }).then((r) => r.data),
    enabled: token.length > 0,
    retry: false,
  });

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return window.location.href;
  }, []);

  const qrImage = useQuery({
    queryKey: ["qr-render", shareUrl],
    queryFn: () => QRCode.toDataURL(shareUrl, { margin: 1, width: 320 }),
    enabled: shareUrl.length > 0,
  });

  if (!token) {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-3 text-center">
          <ShieldAlert className="size-10 text-brand-700" aria-hidden />
          <h1 className="text-title font-bold text-brand-900">
            {t.shareQr.missingToken}
          </h1>
          <p className="text-slate-brand">{t.shareQr.missingTokenHint}</p>
        </div>
      </Shell>
    );
  }

  if (validation.isPending) {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-3 py-10">
          <Spinner />
          <p className="text-slate-brand">{t.shareQr.validating}</p>
        </div>
      </Shell>
    );
  }

  if (validation.isError) {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-3 text-center">
          <XCircle className="size-10 text-red-600" aria-hidden />
          <h1 className="text-title font-bold text-brand-900">
            {t.shareQr.errorTitle}
          </h1>
          <p className="text-slate-brand">{t.shareQr.errorHint}</p>
        </div>
      </Shell>
    );
  }

  const data = validation.data;
  const inv = data.invitacion ?? {};
  const authorized = data.valid;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const shareWhatsApp = () => {
    const text = `${t.shareQr.whatsappMessage}\n${shareUrl}`;
    window.open(
      "https://wa.me/?text=" + encodeURIComponent(text),
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <Shell>
      <div className="flex flex-col gap-5">
        <div
          className={
            "flex items-center gap-3 rounded-xl border px-4 py-3 " +
            (authorized
              ? "border-brand-200 bg-brand-100 text-brand-900"
              : "border-amber-300 bg-amber-50 text-amber-900")
          }
          role="status"
        >
          {authorized ? (
            <CheckCircle2 className="size-6 shrink-0" aria-hidden />
          ) : (
            <ShieldAlert className="size-6 shrink-0" aria-hidden />
          )}
          <div className="min-w-0">
            <p className="font-bold">
              {authorized ? t.shareQr.authorized : t.shareQr.notAuthorized}
            </p>
            <p className="text-sm opacity-80">
              {authorized
                ? t.shareQr.authorizedHint
                : (data.motivo ?? t.shareQr.notAuthorizedHint)}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center gap-3 rounded-xl border border-brand-100 bg-white p-5">
          {qrImage.isPending ? (
            <div className="flex size-64 items-center justify-center">
              <Spinner />
            </div>
          ) : qrImage.isError ? null : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrImage.data}
              alt={t.shareQr.qrAlt}
              className="size-64 rounded-lg"
            />
          )}
          <p className="text-center text-sm text-slate-brand">
            {t.shareQr.scanHint}
          </p>
        </div>

        <dl className="grid gap-3 rounded-xl border border-brand-100 bg-white p-4 text-sm sm:grid-cols-2">
          <Field label={t.shareQr.statusLabel} value={estadoLabel(data.estado, t)} />
          <Field
            label={t.shareQr.expiresLabel}
            value={
              data.fecha_expiracion
                ? new Date(data.fecha_expiracion).toLocaleString()
                : "—"
            }
          />
          <Field
            label={t.shareQr.unitLabel}
            value={inv.unidad_id ? String(inv.unidad_id) : "—"}
          />
          <Field
            label={t.shareQr.windowLabel}
            value={
              inv.validez_inicio && inv.validez_final
                ? `${new Date(inv.validez_inicio).toLocaleString()} — ${new Date(
                    inv.validez_final
                  ).toLocaleString()}`
                : "—"
            }
          />
          <Field
            label={t.shareQr.visitorLabel}
            value={inv.visitante_id ? String(inv.visitante_id) : "—"}
          />
          <Field
            label={t.shareQr.usesLabel}
            value={`${data.usos_consumidos ?? 0} / ${data.limite_usos ?? 1}`}
          />
        </dl>

        <div className="flex flex-wrap gap-3">
          <Button onClick={shareWhatsApp} className="flex items-center gap-2">
            <Share2 className="size-4" aria-hidden />
            {t.shareQr.whatsapp}
          </Button>
          <Button
            variant="secondary"
            onClick={copyLink}
            className="flex items-center gap-2"
          >
            {copied ? (
              <CheckCircle2 className="size-4" aria-hidden />
            ) : (
              <Copy className="size-4" aria-hidden />
            )}
            {copied ? t.shareQr.copied : t.shareQr.copyLink}
          </Button>
          {qrImage.data ? (
            <a
              href={qrImage.data}
              download="aliquo-pase.png"
              className="inline-flex items-center gap-2 rounded-lg border border-brand-200 px-4 py-2 text-sm font-semibold text-brand-900 hover:bg-brand-100"
            >
              <Download className="size-4" aria-hidden />
              {t.shareQr.download}
            </a>
          ) : null}
        </div>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const { t } = useLocale();
  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-brand-100 bg-white p-6 shadow-sm">
        <header className="mb-5 flex items-center gap-2">
          <Link2 className="size-5 text-brand-700" aria-hidden />
          <span className="font-display text-lg font-extrabold tracking-wide text-brand-900">
            ALIQUO
          </span>
          <span className="ml-auto inline-flex items-center gap-1 text-xs text-slate-brand">
            <Clock className="size-3" aria-hidden />
            {t.shareQr.badge}
          </span>
        </header>
        {children}
      </div>
    </main>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-slate-brand">{label}</dt>
      <dd className="font-semibold text-brand-900">{value}</dd>
    </div>
  );
}

function estadoLabel(estado: string, t: ReturnType<typeof useLocale>["t"]): string {
  switch (estado) {
    case "activa":
      return t.shareQr.estado.activa;
    case "consumido":
      return t.shareQr.estado.consumido;
    case "expirado":
      return t.shareQr.estado.expirado;
    case "revocado":
      return t.shareQr.estado.revocado;
    case "aun_no_vigente":
      return t.shareQr.estado.aunNoVigente;
    default:
      return t.shareQr.estado.desconocido;
  }
}
