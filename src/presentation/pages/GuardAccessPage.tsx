import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BrowserQRCodeReader } from "@zxing/browser";
import type { IScannerControls } from "@zxing/browser";
import {
  CheckCircle2,
  CircleAlert,
  DoorOpen,
  DoorClosed,
  QrCode,
  ShieldCheck,
  ShieldX,
  Video,
  VideoOff,
} from "lucide-react";
import { useAuth } from "@/modules/core/application/auth-context";
import { apiRequest } from "@/infrastructure/api/client";
import { useLocale } from "@/lib/i18n";
import { Button } from "@/shared/ui/Button";
import { Checkbox } from "@/shared/ui/Checkbox";
import { Input } from "@/shared/ui/Input";
import { ScreenState } from "@/shared/ui/ScreenState";

type GuardDevice = {
  dispositivo_acceso_id: number;
  codigo: string;
  nombre: string;
  comunidad_id: number;
  punto_acceso_id: number;
  punto_acceso: string;
};

type GuardSession = {
  sesion_dispositivo_id: number;
  comunidad_id: number;
  dispositivo_acceso_id: number;
  punto_acceso_id: number;
};

type InsideVisitor = {
  evento_entrada_id: number;
  invitacion_id: number;
  unidad_id: number;
  visitante: string;
  unidad: string;
  fecha_ingreso: string;
};

type GuardContext = {
  dispositivos: GuardDevice[];
  sesion_activa: GuardSession | null;
  ingresados: InsideVisitor[];
};

type GuardQRResult = {
  valid: boolean;
  estado: string;
  motivo?: string;
  credencial_qr_id?: number;
  invitacion_id?: number;
  visitante?: string;
  unidad?: string;
  tipo_invitacion?: string;
  motivo_invitacion?: string;
  validez_inicio?: string;
  validez_final?: string;
  usos_consumidos?: number;
  limite_usos?: number;
};

function extractToken(value: string): string | null {
  const raw = value.trim();
  if (!raw) return null;

  try {
    const url = new URL(raw, window.location.origin);
    const token = url.searchParams.get("token");
    if (token && /^[A-Za-z0-9_-]{32,128}$/.test(token)) return token;
  } catch {
    // Continue with the opaque token format below.
  }
  return /^[A-Za-z0-9_-]{32,128}$/.test(raw) ? raw : null;
}

function statusLabel(status: string, labels: Record<string, string>): string {
  return labels[status] ?? status;
}

function formatDate(value: string | undefined): string {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleString();
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export default function GuardAccessPage() {
  const { session, role, activeCommunity } = useAuth();
  const { t } = useLocale();
  const queryClient = useQueryClient();
  const token = session?.access_token ?? null;
  const communityID = activeCommunity?.comunidad_id;
  const [selectedDeviceID, setSelectedDeviceID] = useState("");
  const [qrInput, setQrInput] = useState("");
  const [scanResult, setScanResult] = useState<GuardQRResult | null>(null);
  const [identityChecked, setIdentityChecked] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);

  const contextQuery = useQuery({
    queryKey: ["guard-access-context", communityID],
    queryFn: () =>
      apiRequest<{ data: GuardContext }>("/api/v1/guardia/context", {
        token,
        query: { comunidad_id: communityID },
      }),
    enabled: Boolean(token && communityID && role === "guardia"),
    retry: false,
  });

  const refreshContext = () =>
    queryClient.invalidateQueries({
      queryKey: ["guard-access-context", communityID],
    });

  const startSession = useMutation({
    mutationFn: (deviceID: number) =>
      apiRequest<{ data: GuardSession }>("/api/v1/guardia/sesiones", {
        method: "POST",
        token,
        body: {
          comunidad_id: communityID,
          dispositivo_acceso_id: deviceID,
        },
      }),
    onSuccess: () => {
      setSuccessMessage("");
      void refreshContext();
    },
  });

  const scanPass = useMutation({
    mutationFn: (raw: string) => {
      const currentSession = contextQuery.data?.data.sesion_activa;
      const passToken = extractToken(raw);
      if (!currentSession) throw new Error(t.gatehouse.sessionRequired);
      if (!passToken) throw new Error(t.gatehouse.scanError);
      return apiRequest<{ data: GuardQRResult }>("/api/v1/guardia/escanear", {
        method: "POST",
        token,
        body: {
          sesion_dispositivo_id: currentSession.sesion_dispositivo_id,
          token: passToken,
        },
      });
    },
    onSuccess: ({ data }) => {
      setScanResult(data);
      setIdentityChecked(false);
      setSuccessMessage("");
      setQrInput("");
    },
    onError: () => setScanResult(null),
  });

  const confirmEntry = useMutation({
    mutationFn: () => {
      const currentSession = contextQuery.data?.data.sesion_activa;
      if (!currentSession || !scanResult?.credencial_qr_id) {
        throw new Error(t.gatehouse.sessionRequired);
      }
      return apiRequest("/api/v1/guardia/entradas", {
        method: "POST",
        token,
        body: {
          sesion_dispositivo_id: currentSession.sesion_dispositivo_id,
          credencial_qr_id: scanResult.credencial_qr_id,
          identidad_verificada: identityChecked,
        },
      });
    },
    onSuccess: () => {
      setScanResult(null);
      setIdentityChecked(false);
      setQrInput("");
      setSuccessMessage(t.gatehouse.entryRecorded);
      void refreshContext();
    },
  });

  const recordExit = useMutation({
    mutationFn: (entryEventID: number) => {
      const currentSession = contextQuery.data?.data.sesion_activa;
      if (!currentSession) throw new Error(t.gatehouse.sessionRequired);
      return apiRequest("/api/v1/guardia/salidas", {
        method: "POST",
        token,
        body: {
          sesion_dispositivo_id: currentSession.sesion_dispositivo_id,
          evento_entrada_id: entryEventID,
        },
      });
    },
    onSuccess: () => {
      setSuccessMessage(t.gatehouse.exitRecorded);
      void refreshContext();
    },
  });

  const closeSession = useMutation({
    mutationFn: (currentSession: GuardSession) =>
      apiRequest(
        `/api/v1/guardia/sesiones/${currentSession.sesion_dispositivo_id}/cerrar`,
        { method: "POST", token }
      ),
    onSuccess: () => {
      setScanResult(null);
      setIdentityChecked(false);
      setSuccessMessage("");
      void refreshContext();
    },
  });

  useEffect(() => {
    if (!cameraActive || !videoRef.current) return;
    let active = true;
    let controls: IScannerControls | undefined;
    const reader = new BrowserQRCodeReader();

    reader
      .decodeFromVideoDevice(undefined, videoRef.current, (result, _error, scanControls) => {
        if (!active || !result) return;
        scanControls.stop();
        controls = scanControls;
        setCameraActive(false);
        setCameraError(null);
        setQrInput(result.getText());
      })
      .then((startedControls) => {
        controls = startedControls;
        if (!active) startedControls.stop();
      })
      .catch((error: unknown) => {
        if (!active) return;
        setCameraActive(false);
        setCameraError(errorText(error));
      });

    return () => {
      active = false;
      controls?.stop();
    };
  }, [cameraActive]);

  if (role !== "guardia") {
    return (
      <ScreenState
        variant="forbidden"
        title={t.states.forbidden}
        message={t.states.forbiddenBody}
      />
    );
  }

  if (!activeCommunity) {
    return (
      <ScreenState
        variant="empty"
        title={t.gatehouse.title}
        message={t.gatehouse.noCommunity}
      />
    );
  }

  if (contextQuery.isPending) {
    return <ScreenState variant="loading" message={t.common.loading} />;
  }

  if (contextQuery.isError) {
    return (
      <ScreenState
        variant="error"
        title={t.states.error}
        message={errorText(contextQuery.error)}
        action={
          <Button variant="secondary" onClick={() => void contextQuery.refetch()}>
            {t.common.retry}
          </Button>
        }
      />
    );
  }

  const context = contextQuery.data.data;
  const activeSession = context.sesion_activa;
  const deviceForSession = context.dispositivos.find(
    (device) => device.dispositivo_acceso_id === activeSession?.dispositivo_acceso_id
  );
  const selectedDevice =
    context.dispositivos.find(
      (device) => String(device.dispositivo_acceso_id) === selectedDeviceID
    ) ?? context.dispositivos[0];
  const inside = context.ingresados;

  const validate = () => {
    setScanResult(null);
    setSuccessMessage("");
    scanPass.mutate(qrInput);
  };

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-title font-bold text-brand-900">{t.gatehouse.title}</h1>
        <p className="mt-1 text-label text-slate-brand">{t.gatehouse.subtitle}</p>
      </header>

      <section className="rounded-card border border-brand-200 bg-white p-5">
        {activeSession ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="rounded-full bg-emerald-100 p-2 text-emerald-800">
                <ShieldCheck size={20} aria-hidden />
              </span>
              <div>
                <h2 className="font-bold text-brand-900">{t.gatehouse.activeSession}</h2>
                <p className="text-sm text-slate-brand">
                  {deviceForSession?.punto_acceso ?? `#${activeSession.punto_acceso_id}`}
                  {" · "}
                  {deviceForSession?.nombre ?? `#${activeSession.dispositivo_acceso_id}`}
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              loading={closeSession.isPending}
              onClick={() => closeSession.mutate(activeSession)}
            >
              {t.gatehouse.endSession}
            </Button>
          </div>
        ) : context.dispositivos.length > 0 ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex flex-1 flex-col gap-1 text-sm font-semibold text-brand-900">
              {t.gatehouse.selectDevice}
              <select
                value={String(selectedDevice?.dispositivo_acceso_id ?? "")}
                onChange={(event) => setSelectedDeviceID(event.target.value)}
                className="rounded-button border border-brand-200 bg-white px-3 py-2.5 font-normal"
              >
                {context.dispositivos.map((device) => (
                  <option
                    key={device.dispositivo_acceso_id}
                    value={device.dispositivo_acceso_id}
                  >
                    {device.punto_acceso} · {device.nombre} ({device.codigo})
                  </option>
                ))}
              </select>
            </label>
            <Button
              loading={startSession.isPending}
              onClick={() => {
                if (selectedDevice) {
                  setSuccessMessage("");
                  startSession.mutate(selectedDevice.dispositivo_acceso_id);
                }
              }}
            >
              {startSession.isPending
                ? t.gatehouse.startingSession
                : t.gatehouse.startSession}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-slate-brand">{t.gatehouse.noDevices}</p>
        )}
        {startSession.isError ? (
          <p className="mt-3 text-sm text-red-700" role="alert">
            {t.gatehouse.actionError} {errorText(startSession.error)}
          </p>
        ) : null}
        {closeSession.isError ? (
          <p className="mt-3 text-sm text-red-700" role="alert">
            {t.gatehouse.closeSessionError} {errorText(closeSession.error)}
          </p>
        ) : null}
      </section>

      {!activeSession ? (
        <p className="rounded-card border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          {t.gatehouse.sessionRequired}
        </p>
      ) : (
        <>
          <section className="rounded-card border border-brand-200 bg-white p-5">
            <div className="mb-4 flex items-center gap-2">
              <QrCode className="text-brand-700" size={20} aria-hidden />
              <h2 className="font-bold text-brand-900">{t.gatehouse.scanTitle}</h2>
            </div>

            <div className="mb-4 flex flex-wrap gap-2">
              <Button
                variant={cameraActive ? "secondary" : "primary"}
                onClick={() => {
                  setCameraError(null);
                  setCameraActive((current) => !current);
                }}
              >
                {cameraActive ? (
                  <VideoOff size={17} aria-hidden />
                ) : (
                  <Video size={17} aria-hidden />
                )}
                {cameraActive ? t.gatehouse.cameraStop : t.gatehouse.cameraStart}
              </Button>
              {cameraActive ? (
                <p className="self-center text-sm text-slate-brand">
                  {t.gatehouse.cameraHint}
                </p>
              ) : null}
            </div>

            {cameraActive ? (
              <video
                ref={videoRef}
                className="mb-4 max-h-80 w-full rounded-card bg-black object-cover"
                muted
                playsInline
                autoPlay
                aria-label={t.gatehouse.scanTitle}
              />
            ) : null}
            {cameraError ? (
              <p className="mb-4 flex items-start gap-2 text-sm text-red-700" role="alert">
                <CircleAlert size={18} className="shrink-0" aria-hidden />
                <span>
                  {t.gatehouse.cameraError} {cameraError}
                </span>
              </p>
            ) : null}

            <form
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
              onSubmit={(event) => {
                event.preventDefault();
                validate();
              }}
            >
              <Input
                label={t.gatehouse.tokenLabel}
                placeholder={t.gatehouse.tokenPlaceholder}
                autoComplete="off"
                value={qrInput}
                onChange={(event) => setQrInput(event.target.value)}
              />
              <Button
                type="submit"
                loading={scanPass.isPending}
                disabled={!qrInput.trim()}
              >
                {scanPass.isPending ? t.gatehouse.validating : t.gatehouse.validate}
              </Button>
            </form>

            {scanPass.isError ? (
              <p className="mt-3 flex items-start gap-2 text-sm text-red-700" role="alert">
                <ShieldX size={18} className="shrink-0" aria-hidden />
                <span>
                  {t.gatehouse.scanError} {errorText(scanPass.error)}
                </span>
              </p>
            ) : null}

            {scanResult ? (
              <div
                className={
                  "mt-5 rounded-card border p-4 " +
                  (scanResult.valid
                    ? "border-emerald-300 bg-emerald-50"
                    : "border-red-300 bg-red-50")
                }
                role="status"
                aria-live="polite"
              >
                <div className="flex items-center gap-2">
                  {scanResult.valid ? (
                    <CheckCircle2 className="text-emerald-800" size={22} aria-hidden />
                  ) : (
                    <ShieldX className="text-red-700" size={22} aria-hidden />
                  )}
                  <h3 className="font-bold text-brand-900">
                    {scanResult.valid ? t.gatehouse.validPass : t.gatehouse.invalidPass}
                  </h3>
                </div>
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  <Info
                    label={t.gatehouse.statusLabel}
                    value={statusLabel(scanResult.estado, t.gatehouse.statuses)}
                  />
                  <Info
                    label={t.gatehouse.visitorLabel}
                    value={scanResult.visitante || "—"}
                  />
                  <Info label={t.gatehouse.unitLabel} value={scanResult.unidad || "—"} />
                  <Info
                    label={t.gatehouse.typeLabel}
                    value={scanResult.tipo_invitacion || "—"}
                  />
                  <Info
                    label={t.gatehouse.validityLabel}
                    value={`${formatDate(scanResult.validez_inicio)} ${t.gatehouse.validUntil} ${formatDate(scanResult.validez_final)}`}
                  />
                  {scanResult.motivo_invitacion ? (
                    <Info
                      label={t.gatehouse.reasonLabel}
                      value={scanResult.motivo_invitacion}
                    />
                  ) : null}
                </dl>
                {scanResult.valid ? (
                  <div className="mt-4 flex flex-col gap-4">
                    <Checkbox
                      checked={identityChecked}
                      onChange={(event) => setIdentityChecked(event.target.checked)}
                      label={t.gatehouse.identityCheck}
                    />
                    <Button
                      className="self-start"
                      loading={confirmEntry.isPending}
                      disabled={!identityChecked}
                      onClick={() => confirmEntry.mutate()}
                    >
                      <DoorOpen size={17} aria-hidden />
                      {confirmEntry.isPending
                        ? t.gatehouse.recordingEntry
                        : t.gatehouse.confirmEntry}
                    </Button>
                  </div>
                ) : null}
                {confirmEntry.isError ? (
                  <p className="mt-3 text-sm text-red-700" role="alert">
                    {t.gatehouse.actionError} {errorText(confirmEntry.error)}
                  </p>
                ) : null}
              </div>
            ) : null}
          </section>

          <section className="rounded-card border border-brand-200 bg-white p-5">
            <div className="mb-4 flex items-center gap-2">
              <DoorClosed className="text-brand-700" size={20} aria-hidden />
              <h2 className="font-bold text-brand-900">{t.gatehouse.insideTitle}</h2>
            </div>
            {inside.length === 0 ? (
              <p className="text-sm text-slate-brand">{t.gatehouse.insideEmpty}</p>
            ) : (
              <ul className="divide-y divide-brand-100">
                {inside.map((visitor) => (
                  <li
                    key={visitor.evento_entrada_id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="font-semibold text-brand-900">{visitor.visitante}</p>
                      <p className="text-sm text-slate-brand">
                        {visitor.unidad} · {t.gatehouse.enteredAt}{" "}
                        {formatDate(visitor.fecha_ingreso)}
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={recordExit.isPending}
                      onClick={() => recordExit.mutate(visitor.evento_entrada_id)}
                    >
                      <DoorClosed size={16} aria-hidden />
                      {t.gatehouse.registerExit}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {recordExit.isError ? (
              <p className="mt-3 text-sm text-red-700" role="alert">
                {t.gatehouse.actionError} {errorText(recordExit.error)}
              </p>
            ) : null}
          </section>
        </>
      )}

      {successMessage ? (
        <p
          className="flex items-center gap-2 rounded-card border border-emerald-300 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900"
          role="status"
        >
          <CheckCircle2 size={18} aria-hidden />
          {successMessage}
        </p>
      ) : null}
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-slate-brand">{label}</dt>
      <dd className="font-semibold text-brand-900">{value}</dd>
    </div>
  );
}
