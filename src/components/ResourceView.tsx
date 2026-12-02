"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/lib/i18n";
import { api, ApiError } from "@/lib/api/client";
import {
  RELATIONS,
  type ColumnCfg,
  type EntityCfg,
  type FieldCfg,
  type FieldKey,
} from "@/lib/api/entities";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { EmptyState } from "@/components/ui/EmptyState";

type Row = Record<string, unknown>;
type Values = Record<string, string | boolean>;
type SelectOption = { value: string; label: string };

export function ResourceView({ cfg }: { cfg: EntityCfg }) {
  const { session } = useAuth();
  const { t, lang } = useLocale();
  const token = session?.access_token ?? null;

  const [rows, setRows] = useState<Row[] | null>(null);
  const [relationData, setRelationData] = useState<Record<string, Row[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [values, setValues] = useState<Values>({});

  const entityLabel =
    t.entities[cfg.slug as keyof typeof t.entities] ?? cfg.slug;

  const relatedEntities = useMemo(() => {
    const slugs = new Set<string>();
    for (const col of cfg.columns) {
      if (col.kind === "relation") {
        const rel = RELATIONS[col.key];
        if (rel) slugs.add(rel.entity);
      }
    }
    for (const field of cfg.createFields) {
      if (field.type === "relation") {
        const rel = RELATIONS[field.key];
        if (rel) slugs.add(rel.entity);
      }
    }
    return Array.from(slugs);
  }, [cfg.columns, cfg.createFields]);

  const fetchAll = useCallback(async () => {
    const [data, relEntries] = await Promise.all([
      api.list(cfg.slug, token),
      Promise.all(
        relatedEntities.map(async (slug) => {
          try {
            const list = await api.list(slug, token);
            return [slug, list] as const;
          } catch {
            return [slug, [] as Row[]] as const;
          }
        })
      ),
    ]);
    return {
      data,
      relations: Object.fromEntries(relEntries) as Record<string, Row[]>,
    };
  }, [cfg.slug, relatedEntities, token]);

  const load = useCallback(async () => {
    try {
      const { data, relations } = await fetchAll();
      setRows(data);
      setRelationData(relations);
      setError(null);
    } catch (e) {
      setRows([]);
      setError(e instanceof ApiError ? e.message : t.resource.loadError);
    }
  }, [fetchAll, t.resource.loadError]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data, relations } = await fetchAll();
        if (!alive) return;
        setRows(data);
        setRelationData(relations);
        setError(null);
      } catch (e) {
        if (!alive) return;
        setRows([]);
        setError(e instanceof ApiError ? e.message : t.resource.loadError);
      }
    })();
    return () => {
      alive = false;
    };
  }, [fetchAll, t.resource.loadError]);

  const relationLabels = useMemo(() => {
    const maps: Partial<Record<FieldKey, Map<string, string>>> = {};
    for (const key of Object.keys(RELATIONS) as FieldKey[]) {
      const rel = RELATIONS[key];
      if (!rel) continue;
      const list = relationData[rel.entity];
      if (!list) continue;
      const map = new Map<string, string>();
      for (const item of list) {
        const id = item[rel.idKey];
        if (id === undefined || id === null) continue;
        const label = rel.format(item);
        if (label) map.set(String(id), label);
      }
      maps[key] = map;
    }
    return maps;
  }, [relationData]);

  const filtered = useMemo(() => {
    if (!rows) return [];
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      Object.entries(row).some(([key, v]) => {
        if (String(v ?? "").toLowerCase().includes(q)) return true;
        const label = relationLabels[key as FieldKey]?.get(String(v ?? ""));
        return label ? label.toLowerCase().includes(q) : false;
      })
    );
  }, [rows, query, relationLabels]);

  function getRelationOptions(fieldKey: FieldKey): SelectOption[] {
    const rel = RELATIONS[fieldKey];
    if (!rel) return [];
    let list = relationData[rel.entity] ?? [];

    if (fieldKey === "persona_id" && values.empresa_id) {
      const empId = String(values.empresa_id);
      list = list.filter((p) => String(p.empresa_id ?? "") === empId);
    }
    if (fieldKey === "unidad_id" && values.comunidad_id) {
      const comId = String(values.comunidad_id);
      list = list.filter((u) => String(u.comunidad_id ?? "") === comId);
    }

    return list
      .filter((item) => item[rel.idKey] !== undefined && item[rel.idKey] !== null)
      .map((item) => ({
        value: String(item[rel.idKey]),
        label: rel.format(item) || String(item[rel.idKey]),
      }));
  }

  function handleFieldChange(fieldKey: FieldKey, v: string | boolean) {
    setValues((prev) => {
      const next: Values = { ...prev, [fieldKey]: v };
      if (fieldKey === "empresa_id" && prev.persona_id) {
        const persona = (relationData.personas ?? []).find(
          (p) => String(p.persona_id) === String(prev.persona_id)
        );
        if (persona && String(persona.empresa_id ?? "") !== String(v)) {
          next.persona_id = "";
        }
      }
      if (fieldKey === "persona_id" && v && "empresa_id" in prev && !prev.empresa_id) {
        const persona = (relationData.personas ?? []).find(
          (p) => String(p.persona_id) === String(v)
        );
        if (persona?.empresa_id != null) {
          next.empresa_id = String(persona.empresa_id);
        }
      }
      if (fieldKey === "comunidad_id" && prev.unidad_id) {
        const unidad = (relationData.unidades ?? []).find(
          (u) => String(u.unidad_id) === String(prev.unidad_id)
        );
        if (unidad && String(unidad.comunidad_id ?? "") !== String(v)) {
          next.unidad_id = "";
        }
      }
      if (fieldKey === "unidad_id" && v && "comunidad_id" in prev && !prev.comunidad_id) {
        const unidad = (relationData.unidades ?? []).find(
          (u) => String(u.unidad_id) === String(v)
        );
        if (unidad?.comunidad_id != null) {
          next.comunidad_id = String(unidad.comunidad_id);
        }
      }
      return next;
    });
  }

  function openCreate() {
    const initial: Values = {};
    for (const f of cfg.createFields) {
      initial[f.key] = f.type === "boolean" ? false : "";
    }
    setValues(initial);
    setFormError(null);
    setNotice(null);
    setFormOpen(true);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      const body: Row = {};
      for (const f of cfg.createFields) {
        const v = values[f.key];
        if (f.type === "boolean") {
          body[f.key] = Boolean(v);
          continue;
        }
        if (v === "" || v === undefined) continue;
        body[f.key] =
          f.type === "number" || f.type === "relation" ? Number(v) : v;
      }
      await api.create(cfg.slug, body, token);
      setNotice(t.resource.created);
      setFormOpen(false);
      await load();
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : t.common.error);
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(row: Row) {
    const id = row[cfg.idKey];
    if (id === undefined || id === null) return;
    if (!window.confirm(t.resource.confirmDelete)) return;
    try {
      await api.remove(cfg.slug, id as number, token);
      setNotice(t.resource.deleted);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t.common.error);
    }
  }

  function formatCell(row: Row, col: ColumnCfg) {
    const value = row[col.key];
    if (value === null || value === undefined || value === "") {
      return "—";
    }
    switch (col.kind) {
      case "badge":
        return <Badge value={String(value)} />;
      case "boolean":
        return <Badge value={value ? t.common.yes : t.common.no} />;
      case "date":
      case "datetime": {
        const date = new Date(String(value));
        if (Number.isNaN(date.getTime())) return String(value);
        return date.toLocaleDateString(lang === "en" ? "en-US" : "es-PE", {
          year: "numeric",
          month: "short",
          day: "numeric",
        });
      }
      case "money":
        return Number(value).toLocaleString(lang === "en" ? "en-US" : "es-PE", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
      case "relation":
        return relationLabels[col.key]?.get(String(value)) ?? String(value);
      default:
        return String(value);
    }
  }

  const colSpan = cfg.columns.length + 1;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-display font-extrabold text-brand-900">
            {entityLabel}
          </h1>
          <p className="mt-1 text-label text-slate-brand">
            {(rows?.length ?? 0) + " " + t.dashboard.records}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.resource.searchPlaceholder}
            aria-label={t.resource.searchPlaceholder}
            className="rounded-button border border-brand-200 bg-white px-4 py-2.5 text-label text-brand-900 outline-none transition placeholder:text-slate-brand/60 focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
          />
          <Button onClick={openCreate}>+ {t.resource.newRecord}</Button>
        </div>
      </header>

      {notice && (
        <div
          role="status"
          className="rounded-button border border-brand-200 bg-brand-200/40 px-4 py-3 text-label text-brand-900"
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-button border border-red-200 bg-red-50 px-4 py-3 text-label text-red-700"
        >
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-card border border-brand-200 bg-white">
        <table className="w-full min-w-[640px] text-label">
          <thead>
            <tr className="border-b border-brand-200 bg-surface">
              {cfg.columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className="px-4 py-3 text-left font-bold text-brand-900"
                >
                  {t.fields[col.key]}
                </th>
              ))}
              <th
                scope="col"
                className="px-4 py-3 text-right font-bold text-brand-900"
              >
                {t.resource.actions}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows === null && (
              <tr>
                <td colSpan={colSpan} className="px-4 py-16 text-center">
                  <Spinner className="mx-auto" />
                </td>
              </tr>
            )}
            {rows !== null && filtered.length === 0 && (
              <tr>
                <td colSpan={colSpan}>
                  <EmptyState message={t.common.empty} />
                </td>
              </tr>
            )}
            {filtered.map((row, index) => (
              <tr
                key={String(row[cfg.idKey] ?? index)}
                className="border-b border-brand-200/60 transition last:border-0 hover:bg-surface/70"
              >
                {cfg.columns.map((col) => (
                  <td key={col.key} className="px-4 py-3 text-brand-900">
                    {formatCell(row, col)}
                  </td>
                ))}
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onDelete(row)}
                    className="rounded-button px-3 py-1.5 text-caption font-semibold text-red-600 transition hover:bg-red-50"
                  >
                    {t.common.delete}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-brand-900/40"
            onClick={() => {
              if (!busy) setFormOpen(false);
            }}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.resource.createTitle}
            className="relative max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-card border border-brand-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-title font-bold text-brand-900">
                {t.resource.createTitle}
                <span className="ml-2 text-label font-medium text-slate-brand">
                  {entityLabel}
                </span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  if (!busy) setFormOpen(false);
                }}
                aria-label={t.common.close}
                className="rounded-button p-2 text-slate-brand hover:bg-surface"
              >
                ✕
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="mt-4 rounded-button border border-red-200 bg-red-50 px-4 py-3 text-label text-red-700"
              >
                {formError}
              </div>
            )}

            <form onSubmit={onSubmit} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {cfg.createFields.map((field) => (
                <FieldInput
                  key={field.key}
                  field={field}
                  label={t.fields[field.key]}
                  value={values[field.key]}
                  relationOptions={
                    field.type === "relation"
                      ? getRelationOptions(field.key)
                      : undefined
                  }
                  selectPlaceholder={t.resource.selectOption}
                  emptyRelationLabel={t.resource.noRelationOptions}
                  onChange={(v) => handleFieldChange(field.key, v)}
                />
              ))}
              <div className="col-span-full mt-2 flex justify-end gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => setFormOpen(false)}
                >
                  {t.common.cancel}
                </Button>
                <Button type="submit" loading={busy}>
                  {busy ? t.common.saving : t.common.create}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function FieldInput({
  field,
  label,
  value,
  relationOptions,
  selectPlaceholder,
  emptyRelationLabel,
  onChange,
}: {
  field: FieldCfg;
  label: string;
  value: string | boolean | undefined;
  relationOptions?: SelectOption[];
  selectPlaceholder: string;
  emptyRelationLabel: string;
  onChange: (value: string | boolean) => void;
}) {
  if (field.type === "boolean") {
    return (
      <label className="flex cursor-pointer items-center gap-3 rounded-button border border-brand-200 bg-surface px-4 py-3 text-label font-semibold text-brand-900">
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
          className="h-4 w-4 accent-[#118C69]"
        />
        {label}
      </label>
    );
  }

  if (field.type === "select" || field.type === "relation") {
    const options: SelectOption[] =
      field.type === "relation"
        ? relationOptions ?? []
        : (field.options ?? []).map((opt) => ({ value: opt, label: opt }));
    const empty = field.type === "relation" && options.length === 0;

    return (
      <label className="flex flex-col gap-1.5 text-label">
        <span className="font-semibold text-brand-900">{label}</span>
        <select
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
          required={field.required}
          className="rounded-button border border-brand-200 bg-white px-3.5 py-2.5 text-body text-brand-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
        >
          <option value="" disabled>
            {empty ? emptyRelationLabel : selectPlaceholder}
          </option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  const inputType =
    field.type === "number"
      ? "number"
      : field.type === "email"
        ? "email"
        : field.type === "date"
          ? "date"
          : "text";

  return (
    <Input
      label={label}
      type={inputType}
      required={field.required}
      value={String(value ?? "")}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
