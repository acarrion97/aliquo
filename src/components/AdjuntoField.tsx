"use client";

import { useState } from "react";
import { useLocale } from "@/lib/i18n";
import { FileUpload } from "@/shared/ui/FileUpload";
import { Select } from "@/shared/ui/Select";
import { Alert } from "@/shared/ui/Alert";

export type ExtractedFileMeta = {
  storage_path: string;
  mime_type: string;
  tamanio: number;
  checksum: string;
};

type SelectOption = { value: string; label: string };

/** Calcula la huella SHA-256 en hexadecimal (64 caracteres, varchar(64)). */
async function computeSha256Hex(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function sanitizeFileName(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "");
  return cleaned || "archivo";
}

export async function extractFileMetadata(
  file: File,
  comunidadId?: string
): Promise<ExtractedFileMeta> {
  const folder = comunidadId ? `comunidades/${comunidadId}` : "comunidades/general";
  const safeName = sanitizeFileName(file.name);
  const rawPath = `${folder}/${crypto.randomUUID()}_${safeName}`;
  const storage_path = rawPath.length > 255 ? rawPath.slice(0, 255) : rawPath;
  const mime_type = (file.type || "application/octet-stream").slice(0, 100);
  const checksum = await computeSha256Hex(file);
  return {
    storage_path,
    mime_type,
    tamanio: file.size,
    checksum,
  };
}

type MetadataProps = {
  mode: "metadata";
  comunidadId?: string;
  extracted?: Partial<ExtractedFileMeta>;
  error?: string;
  onFileSelected: (file: File | null) => void;
  onExtracted: (meta: ExtractedFileMeta | null) => void;
};

type PickerProps = {
  mode: "picker";
  label: string;
  value: string;
  options: SelectOption[];
  placeholder: string;
  error?: string;
  onSelect: (adjuntoId: string) => void;
};

export type AdjuntoFieldProps = MetadataProps | PickerProps;

/**
 * Componente reutilizable de Adjuntos (Documento Maestro v2.3, §10.5):
 * - En `mode="metadata"` (entidad `adjuntos`): recibe un archivo real, extrae
 *   `storage_path`, `mime_type`, `tamanio` y `checksum` (SHA-256) para que el
 *   usuario solo complete los metadatos de negocio.
 * - En `mode="picker"` (tablas que referencian `adjunto_id`: `importaciones`,
 *   `media-acceso`, `adjuntos-tickets`): permite elegir un adjunto existente.
 */
export function AdjuntoField(props: AdjuntoFieldProps) {
  const { t } = useLocale();
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handleMetadataFiles(next: File[]) {
    setFiles(next);
    setUploadError(null);
    const file = next[0];
    if (props.mode !== "metadata") return;
    if (!file) {
      props.onFileSelected(null);
      props.onExtracted(null);
      return;
    }

    props.onFileSelected(file);
    props.onExtracted(null);
    setBusy(true);
    try {
      const meta = await extractFileMetadata(file, props.comunidadId);
      props.onExtracted(meta);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : t.resource.loadError);
    } finally {
      setBusy(false);
    }
  }

  if (props.mode === "metadata") {
    return (
      <div className="flex flex-col gap-3 sm:col-span-2">
        <FileUpload
          label={busy ? t.adjunto.processingFile : t.adjunto.uploadFile}
          hint={t.adjunto.uploadHint}
          disabled={busy}
          files={files}
          onFilesChange={(next) => void handleMetadataFiles(next)}
        />
        {props.error && <Alert tone="danger">{props.error}</Alert>}
        {uploadError && <Alert tone="danger">{uploadError}</Alert>}
        {props.extracted?.storage_path && (
          <div className="rounded-card border border-brand-200 bg-surface p-3 text-caption text-brand-900">
            <p className="mb-1.5 font-semibold">{t.adjunto.extractedTitle}</p>
            <dl className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              <div>
                <dt className="text-slate-brand">{t.fields.storage_path}</dt>
                <dd className="truncate font-mono">{props.extracted.storage_path}</dd>
              </div>
              <div>
                <dt className="text-slate-brand">{t.fields.mime_type}</dt>
                <dd className="font-mono">{props.extracted.mime_type}</dd>
              </div>
              <div>
                <dt className="text-slate-brand">{t.fields.tamanio}</dt>
                <dd className="font-mono">{props.extracted.tamanio} bytes</dd>
              </div>
              <div>
                <dt className="text-slate-brand">{t.fields.checksum}</dt>
                <dd className="truncate font-mono">{props.extracted.checksum}</dd>
              </div>
            </dl>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 sm:col-span-2">
      <Select
        label={props.label}
        options={props.options}
        placeholder={props.placeholder}
        value={props.value}
        error={props.error}
        onChange={(e) => props.onSelect(e.target.value)}
      />
    </div>
  );
}
