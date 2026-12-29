import { useMemo, useState } from "react";
import { CheckCircle2, FileUp } from "lucide-react";
import readXlsxFile from "read-excel-file/browser";
import { useAuth } from "@/modules/core/application/auth-context";
import { useLocale } from "@/lib/i18n";
import { api } from "@/infrastructure/api/client";
import { ENTITIES } from "@/lib/api/entities";
import { Dialog } from "@/shared/ui/Dialog";
import { Button } from "@/shared/ui/Button";

type ImportTarget = "unidades" | "personas";
type Csv = { headers: string[]; rows: string[][] };

async function parseXlsx(file: File): Promise<Csv> {
  const sheets = await readXlsxFile(file);
  const rows = sheets[0]?.data ?? [];
  const normalize = (value: (typeof rows)[number][number]): string => {
    if (value == null) return "";
    if (value instanceof Date) {
      const year = value.getFullYear();
      const month = String(value.getMonth() + 1).padStart(2, "0");
      const day = String(value.getDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    }
    return String(value).trim();
  };
  const stringRows = rows.map((row) => row.map(normalize));
  const headers = (stringRows.shift() ?? []).map((value) => value.replace(/^\uFEFF/, "").trim());
  if (!headers.length || headers.some((header) => !header)) throw new Error("La primera fila de Excel debe contener los encabezados.");
  if (new Set(headers).size !== headers.length) throw new Error("Excel contiene encabezados repetidos.");
  const dataRows = stringRows.filter((row) => row.some((value) => value !== ""));
  if (dataRows.some((row) => row.length > headers.length)) throw new Error("Hay filas con más columnas que los encabezados.");
  return { headers, rows: dataRows.map((row) => headers.map((_, index) => row[index] ?? "")) };
}

function parseCsv(source: string): Csv {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (char === '"') {
      if (quoted && source[i + 1] === '"') { cell += '"'; i += 1; }
      else quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell.trim()); cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && source[i + 1] === "\n") i += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = []; cell = "";
    } else cell += char;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  const headers = (rows.shift() ?? []).map((header) => header.replace(/^\uFEFF/, "").trim());
  if (!headers.length || headers.some((header) => !header)) throw new Error("El CSV debe tener encabezados en la primera fila.");
  if (new Set(headers).size !== headers.length) throw new Error("El CSV contiene encabezados repetidos.");
  return { headers, rows };
}

export function CsvImportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLocale();
  const { can, activeCommunity, session } = useAuth();
  const targets = (["unidades", "personas"] as ImportTarget[]).filter((slug) => can(slug, "create"));
  const [target, setTarget] = useState<ImportTarget>(targets[0] ?? "unidades");
  const [csv, setCsv] = useState<Csv | null>(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: number; errors: string[] } | null>(null);
  const cfg = ENTITIES[target];
  const required = useMemo(() => cfg.createFields.filter((field) => field.required && field.key !== "comunidad_id").map((field) => field.key), [cfg]);
  const missing = csv ? required.filter((key) => !csv.headers.includes(key)) : [];

  function reset() {
    setCsv(null); setFileName(""); setError(""); setResult(null); setBusy(false);
  }

  async function chooseFile(file?: File) {
    reset();
    if (!file) return;
    if (!/\.(csv|xlsx)$/i.test(file.name)) { setError("Selecciona un archivo .xlsx o .csv."); return; }
    try {
      const parsed = file.name.toLowerCase().endsWith(".xlsx")
        ? await parseXlsx(file)
        : parseCsv(await file.text());
      if (!parsed.rows.length) throw new Error("El archivo no contiene filas de datos.");
      if (parsed.rows.length > 500) throw new Error("El límite por archivo es de 500 filas.");
      if (parsed.rows.some((row) => row.length !== parsed.headers.length)) throw new Error("Todas las filas deben tener la misma cantidad de columnas que los encabezados.");
      setCsv(parsed); setFileName(file.name);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo leer el archivo."); }
  }

  async function importRows() {
    if (!csv || missing.length || !session?.access_token) return;
    setBusy(true); setError("");
    let ok = 0;
    const errors: string[] = [];
    const headers = csv.headers;
    for (const [index, values] of csv.rows.entries()) {
      const body: Record<string, unknown> = {};
      cfg.createFields.forEach((field) => {
        const column = headers.indexOf(field.key);
        if (column < 0) return;
        const value = values[column];
        if (value === "") return;
        if (field.type === "number") body[field.key] = Number(value);
        else if (field.type === "boolean") body[field.key] = ["true", "1", "si", "sí"].includes(value.toLowerCase());
        else body[field.key] = value;
      });
      if (target === "unidades" && activeCommunity) body.comunidad_id = activeCommunity.comunidad_id;
      try {
        for (const key of required) {
          if (body[key] === undefined || (typeof body[key] === "number" && !Number.isFinite(body[key]))) throw new Error(`Falta un valor válido en ${key}`);
        }
        await api.create(target, body, session.access_token);
        ok += 1;
      } catch (cause) {
        errors.push(`Fila ${index + 2}: ${cause instanceof Error ? cause.message : "no se pudo importar"}`);
      }
    }
    setResult({ ok, errors }); setBusy(false);
  }

  function downloadTemplate() {
    const headers = cfg.createFields
      .filter((field) => field.key !== "comunidad_id")
      .map((field) => field.key);
    const blob = new Blob([headers.join(",") + "\n"], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `plantilla-${target}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return <Dialog open={open} onClose={() => { if (!busy) { reset(); onClose(); } }} title="Importar datos" className="max-w-3xl">
    <div className="flex flex-col gap-5">
      <p className="text-label text-slate-brand">Carga un CSV para agregar información a la comunidad activa. Las columnas deben usar los nombres de campos del sistema.</p>
      {targets.length > 1 && <label className="flex flex-col gap-1 text-label font-semibold text-brand-900">Tipo de información<select className="rounded-button border border-brand-200 bg-white px-3 py-2" value={target} onChange={(event) => { setTarget(event.target.value as ImportTarget); reset(); }}><option value="unidades">Unidades</option><option value="personas">Personas</option></select></label>}
      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-card border border-dashed border-brand-500 bg-surface p-6 text-label font-semibold text-brand-900"><FileUp size={20} />{fileName || "Seleccionar archivo Excel .xlsx o .csv"}<input className="sr-only" type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" onChange={(event) => void chooseFile(event.target.files?.[0])} /></label>
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-caption text-slate-brand">Campos requeridos: {required.join(", ")}. {target === "unidades" ? "La comunidad activa se asigna automáticamente." : "Incluye empresa_id en el archivo."}</p><button type="button" onClick={downloadTemplate} className="text-caption font-semibold text-brand-700 underline">Descargar plantilla CSV</button></div>
      {error && <p role="alert" className="text-caption text-red-700">{error}</p>}
      {csv && <div className="overflow-x-auto rounded-card border border-brand-200"><table className="w-full text-left text-caption"><thead className="bg-surface"><tr>{csv.headers.map((header) => <th key={header} className="px-3 py-2">{header}</th>)}</tr></thead><tbody>{csv.rows.slice(0, 5).map((row, index) => <tr key={index} className="border-t border-brand-100">{row.map((value, col) => <td key={col} className="px-3 py-2">{value || "—"}</td>)}</tr>)}</tbody></table><div className="px-3 py-2 text-caption text-slate-brand">Vista previa: {Math.min(csv.rows.length, 5)} de {csv.rows.length} filas</div></div>}
      {missing.length > 0 && <p role="alert" className="text-caption text-red-700">Faltan columnas requeridas: {missing.join(", ")}</p>}
      {result && <div className="rounded-card border border-brand-200 bg-surface p-3 text-label"><p className="flex items-center gap-2 font-semibold text-brand-900"><CheckCircle2 size={18} />{result.ok} filas importadas</p>{result.errors.length > 0 && <p className="mt-2 text-caption text-red-700">{result.errors.length} filas con error. {result.errors.slice(0, 3).join(" · ")}</p>}</div>}
      <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => { reset(); onClose(); }} disabled={busy}>{t.common.cancel}</Button><Button onClick={() => void importRows()} disabled={!csv || !!missing.length || busy || !!result}>{busy ? "Importando…" : "Importar filas"}</Button></div>
    </div>
  </Dialog>;
}
