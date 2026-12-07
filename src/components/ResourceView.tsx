"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/modules/core/application/auth-context";
import { useLocale } from "@/lib/i18n";
import type { Dict } from "@/lib/i18n/dictionaries";
import { api, ApiError } from "@/infrastructure/api/client";
import {
  ENTITIES,
  RELATIONS,
  type EntityCfg,
  type FieldKey,
} from "@/lib/api/entities";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { Dialog } from "@/shared/ui/Dialog";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { SearchInput } from "@/shared/ui/SearchInput";
import { Button } from "@/shared/ui/Button";
import { Input } from "@/shared/ui/Input";
import { Select } from "@/shared/ui/Select";
import { Checkbox } from "@/shared/ui/Checkbox";
import { Alert } from "@/shared/ui/Alert";
import { Badge } from "@/shared/ui/Badge";
import { ScreenState } from "@/shared/ui/ScreenState";
import { Pagination } from "@/shared/ui/Pagination";
import { useToast } from "@/shared/ui/Toast";
import { formatDate, formatMoney } from "@/shared/utils/format";

type Row = Record<string, unknown>;
type FormValues = Record<string, string | boolean>;
type SelectOption = { value: string; label: string };

const PAGE_SIZE = 25;

/**
 * Campos de Cobranzas (Documento Maestro v2.3, 10.3) cuya lista de opciones
 * se restringe a la comunidad elegida en el formulario.
 */
const COBRANZA_COMMUNITY_FIELDS: FieldKey[] = [
  "concepto_id",
  "tarifa_id",
  "cuenta_receptora_id",
  "emision_periodo_id",
  "cargo_id",
  "pago_id",
  "credito_unidad_id",
];

function str(value: unknown): string {
  return typeof value === "string"
    ? value
    : value == null
      ? ""
      : String(value);
}

/**
 * Esquema Zod dinamico generado desde la allowlist de campos que acepta el
 * API (handlers.go). No se envian campos fuera de esa lista.
 */
function buildSchema(cfg: EntityCfg, t: Dict): z.ZodObject<Record<string, z.ZodType>> {
  const shape: Record<string, z.ZodType> = {};

  for (const field of cfg.createFields) {
    if (field.type === "boolean") {
      shape[field.key] = z.boolean();
      continue;
    }

    shape[field.key] = z.string().superRefine((value, ctx) => {
      if (value === "" || value == null) {
        if (field.required) {
          ctx.addIssue({ code: "custom", message: t.validation.required });
        }
        return;
      }
      if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        ctx.addIssue({ code: "custom", message: t.validation.email });
        return;
      }
      if (field.type === "number" && !Number.isFinite(Number(value))) {
        ctx.addIssue({ code: "custom", message: t.validation.number });
      }
    });
  }

  return z.object(shape);
}

export function ResourceView({ slug }: { slug: string }) {
  const cfg = ENTITIES[slug];
  const { session } = useAuth();
  const { t, lang } = useLocale();
  const { push } = useToast();
  const token = session?.access_token ?? null;
  const queryClient = useQueryClient();

  const [queryText, setQueryText] = useState("");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [deletingRow, setDeletingRow] = useState<Row | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const entityLabel =
    t.entities[cfg.slug as keyof typeof t.entities] ?? cfg.slug;

  /* ---------- datos: lista + relaciones en una query ---------- */
  const relatedSlugs = useMemo(() => {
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
  }, [cfg]);

  const dataQuery = useQuery({
    queryKey: ["entity", slug],
    queryFn: async () => {
      const [rows, relEntries] = await Promise.all([
        api.list<Row>(slug, token),
        Promise.all(
          relatedSlugs.map(async (relSlug) => {
            try {
              const list = await api.list<Row>(relSlug, token);
              return [relSlug, list] as const;
            } catch {
              return [relSlug, [] as Row[]] as const;
            }
          })
        ),
      ]);
      return {
        rows,
        relations: Object.fromEntries(relEntries) as Record<string, Row[]>,
      };
    },
  });

  const relationLabels = useMemo(() => {
    const maps: Partial<Record<FieldKey, Map<string, string>>> = {};
    const relations = dataQuery.data?.relations ?? {};
    for (const key of Object.keys(RELATIONS) as FieldKey[]) {
      const rel = RELATIONS[key];
      if (!rel) continue;
      const list = relations[rel.entity];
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
  }, [dataQuery.data]);

  /* ---------- busqueda y paginacion (cliente; el API no pagina aun) ---------- */
  const filtered = useMemo(() => {
    const rows = dataQuery.data?.rows ?? [];
    const q = queryText.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      Object.entries(row).some(([key, value]) => {
        if (str(value).toLowerCase().includes(q)) return true;
        const label = relationLabels[key as FieldKey]?.get(String(value ?? ""));
        return label ? label.toLowerCase().includes(q) : false;
      })
    );
  }, [dataQuery.data, queryText, relationLabels]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  /* ---------- formulario de alta (RHF + Zod) ---------- */
  const schema = useMemo(() => buildSchema(cfg, t), [cfg, t]);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {},
  });

  const watchedEmpresa = useWatch({ control: form.control, name: "empresa_id" });
  const watchedComunidad = useWatch({
    control: form.control,
    name: "comunidad_id",
  });
  const watchedPersona = useWatch({ control: form.control, name: "persona_id" });
  const watchedUnidad = useWatch({ control: form.control, name: "unidad_id" });
  const watchedSuscripcion = useWatch({
    control: form.control,
    name: "suscripcion_id",
  });
  const watchedCargo = useWatch({ control: form.control, name: "cargo_id" });
  const watchedPagoRel = useWatch({ control: form.control, name: "pago_id" });
  const watchedConcepto = useWatch({ control: form.control, name: "concepto_id" });
  const watchedTarifa = useWatch({ control: form.control, name: "tarifa_id" });
  const watchedCuenta = useWatch({
    control: form.control,
    name: "cuenta_receptora_id",
  });
  const watchedEmision = useWatch({
    control: form.control,
    name: "emision_periodo_id",
  });
  const relations = dataQuery.data?.relations;

  /* Relaciones cruzadas: al cambiar el padre se limpia el hijo; al elegir el
     hijo se autocompleta el padre (misma UX que la version anterior). */
  useEffect(() => {
    if (!formOpen) return;
    if (form.getValues("empresa_id") !== watchedEmpresa) {
      form.setValue("persona_id", "");
    }
  }, [watchedEmpresa, formOpen, form]);

  useEffect(() => {
    if (!formOpen) return;
    if (form.getValues("comunidad_id") !== watchedComunidad) {
      form.setValue("unidad_id", "");
    }
  }, [watchedComunidad, formOpen, form]);

  useEffect(() => {
    if (!formOpen || !watchedPersona) return;
    if (form.getValues("empresa_id")) return;
    const persona = (relations?.personas ?? []).find(
      (p) => String(p.persona_id) === String(watchedPersona)
    );
    if (persona?.empresa_id != null) {
      form.setValue("empresa_id", String(persona.empresa_id));
    }
  }, [watchedPersona, formOpen, relations, form]);

  useEffect(() => {
    if (!formOpen || !watchedUnidad) return;
    if (form.getValues("comunidad_id")) return;
    const unidad = (relations?.unidades ?? []).find(
      (u) => String(u.unidad_id) === String(watchedUnidad)
    );
    if (unidad?.comunidad_id != null) {
      form.setValue("comunidad_id", String(unidad.comunidad_id));
    }
  }, [watchedUnidad, formOpen, relations, form]);

  /* Suscripciones: si la comunidad elegida no pertenece a la empresa
     seleccionada, se limpia (evita enviar un par empresa/comunidad incoherente). */
  useEffect(() => {
    if (!formOpen || !watchedEmpresa) return;
    const comunidadId = form.getValues("comunidad_id");
    if (!comunidadId) return;
    const comunidad = (relations?.comunidades ?? []).find(
      (c) => String(c.comunidad_id) === String(comunidadId)
    );
    if (
      comunidad &&
      comunidad.empresa_id != null &&
      String(comunidad.empresa_id) !== String(watchedEmpresa)
    ) {
      form.setValue("comunidad_id", "");
    }
  }, [watchedEmpresa, formOpen, relations, form]);

  /* Complementos: al elegir suscripcion se autocompleta su comunidad. */
  useEffect(() => {
    if (!formOpen || !watchedSuscripcion) return;
    if (form.getValues("comunidad_id")) return;
    const suscripcion = (relations?.suscripciones ?? []).find(
      (s) => String(s.suscripcion_id) === String(watchedSuscripcion)
    );
    if (suscripcion?.comunidad_id != null) {
      form.setValue("comunidad_id", String(suscripcion.comunidad_id));
    }
  }, [watchedSuscripcion, formOpen, relations, form]);

  /* Cobranzas: al elegir un registro relacionado (cargo, pago, concepto,
     tarifa, cuenta receptora o emision) se autocompleta su comunidad. */
  useEffect(() => {
    if (!formOpen || form.getValues("comunidad_id")) return;
    const picks: Array<[FieldKey, unknown]> = [
      ["cargo_id", watchedCargo],
      ["pago_id", watchedPagoRel],
      ["concepto_id", watchedConcepto],
      ["tarifa_id", watchedTarifa],
      ["cuenta_receptora_id", watchedCuenta],
      ["emision_periodo_id", watchedEmision],
    ];
    for (const [key, value] of picks) {
      if (!value) continue;
      const rel = RELATIONS[key];
      if (!rel) continue;
      const row = (relations?.[rel.entity] ?? []).find(
        (item) => String(item[rel.idKey]) === String(value)
      );
      if (row?.comunidad_id != null) {
        form.setValue("comunidad_id", String(row.comunidad_id));
        return;
      }
    }
  }, [
    formOpen,
    watchedCargo,
    watchedPagoRel,
    watchedConcepto,
    watchedTarifa,
    watchedCuenta,
    watchedEmision,
    relations,
    form,
  ]);

  function getRelationOptions(fieldKey: FieldKey): SelectOption[] {
    const rel = RELATIONS[fieldKey];
    if (!rel) return [];
    let list = relations?.[rel.entity] ?? [];
    const values = form.getValues();

    if (fieldKey === "persona_id" && values.empresa_id) {
      const empresaId = String(values.empresa_id);
      list = list.filter((p) => String(p.empresa_id ?? "") === empresaId);
    }
    if (fieldKey === "unidad_id" && values.comunidad_id) {
      const comunidadId = String(values.comunidad_id);
      list = list.filter((u) => String(u.comunidad_id ?? "") === comunidadId);
    }
    // Suscripciones: comunidades de la empresa seleccionada.
    if (fieldKey === "comunidad_id" && values.empresa_id) {
      const empresaId = String(values.empresa_id);
      list = list.filter((c) => String(c.empresa_id ?? "") === empresaId);
    }
    // Complementos: comunidades de la suscripcion seleccionada.
    if (fieldKey === "comunidad_id" && values.suscripcion_id) {
      const suscripcionId = String(values.suscripcion_id);
      const suscripcion = (relations?.suscripciones ?? []).find(
        (s) => String(s.suscripcion_id) === suscripcionId
      );
      if (suscripcion?.comunidad_id != null) {
        const comunidadId = String(suscripcion.comunidad_id);
        list = list.filter((c) => String(c.comunidad_id ?? "") === comunidadId);
      }
    }
    // Complementos / facturas: suscripciones de la comunidad seleccionada.
    if (fieldKey === "suscripcion_id" && values.comunidad_id) {
      const comunidadId = String(values.comunidad_id);
      list = list.filter((s) => String(s.comunidad_id ?? "") === comunidadId);
    }
    // Cobranzas: conceptos, tarifas, cuentas, emisiones, creditos, cargos y
    // pagos pertenecen a una comunidad concreta.
    if (
      values.comunidad_id &&
      COBRANZA_COMMUNITY_FIELDS.includes(fieldKey)
    ) {
      const comunidadId = String(values.comunidad_id);
      list = list.filter(
        (item) => String(item.comunidad_id ?? "") === comunidadId
      );
    }

    return list
      .filter((item) => item[rel.idKey] != null)
      .map((item) => ({
        value: String(item[rel.idKey]),
        label: rel.format(item) || String(item[rel.idKey]),
      }));
  }

  const createMutation = useMutation({
    mutationFn: (body: Row) => api.create(slug, body, token),
    onSuccess: () => {
      push("success", t.resource.created);
      setFormOpen(false);
      setFormError(null);
      form.reset();
      void queryClient.invalidateQueries({ queryKey: ["entity", slug] });
    },
    onError: (error) => {
      setFormError(
        error instanceof ApiError ? error.message : t.common.error
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.remove(slug, id, token),
    onSuccess: () => {
      push("success", t.resource.deleted);
      setDeletingRow(null);
      void queryClient.invalidateQueries({ queryKey: ["entity", slug] });
    },
    onError: (error) => {
      push("error", error instanceof ApiError ? error.message : t.common.error);
      setDeletingRow(null);
    },
  });

  function openCreate() {
    const initial: FormValues = {};
    for (const field of cfg.createFields) {
      initial[field.key] = field.type === "boolean" ? false : "";
    }
    form.reset(initial);
    setFormError(null);
    setFormOpen(true);
  }

  function onSubmit(values: FormValues) {
    const body: Row = {};
    for (const field of cfg.createFields) {
      const value = values[field.key];
      if (field.type === "boolean") {
        body[field.key] = Boolean(value);
        continue;
      }
      if (value === "" || value === undefined || value === null) continue;
      body[field.key] =
        field.type === "number" || field.type === "relation"
          ? Number(value)
          : value;
    }
    createMutation.mutate(body);
  }

  /* ---------- celdas ---------- */
  function formatCell(row: Row, col: (typeof cfg.columns)[number]) {
    const value = row[col.key];
    if (value === null || value === undefined || value === "") return "—";
    switch (col.kind) {
      case "badge":
        return <Badge value={String(value)} />;
      case "boolean":
        return <Badge value={value ? t.common.yes : t.common.no} />;
      case "date":
      case "datetime":
        return formatDate(str(value), lang);
      case "money":
        return formatMoney(Number(value), lang);
      case "relation":
        return relationLabels[col.key]?.get(String(value)) ?? String(value);
      default:
        return String(value);
    }
  }

  const columns: Column<Row>[] = cfg.columns.map((col) => ({
    key: col.key,
    header: t.fields[col.key],
    render: (row) => formatCell(row, col),
  }));

  const queryError = dataQuery.error;
  const offline = queryError instanceof ApiError && queryError.isNetwork;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-display font-extrabold text-brand-900">
            {entityLabel}
          </h1>
          <p className="mt-1 text-label text-slate-brand">
            {(filtered.length ?? 0) + " " + t.dashboard.records}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-64 max-w-full">
            <SearchInput
              label={t.resource.searchPlaceholder}
              placeholder={t.resource.searchPlaceholder}
              value={queryText}
              onChange={(event) => {
                setQueryText(event.target.value);
                setPage(1);
              }}
            />
          </div>
          <Button onClick={openCreate}>+ {t.resource.newRecord}</Button>
        </div>
      </header>

      {dataQuery.isError ? (
        <ScreenState
          variant={offline ? "offline" : "error"}
          title={offline ? t.states.offline : t.states.error}
          message={
            queryError instanceof Error ? queryError.message : t.resource.loadError
          }
          action={
            <Button onClick={() => void dataQuery.refetch()}>
              {t.common.retry}
            </Button>
          }
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={pageRows}
            rowKey={(row, index) => String(row[cfg.idKey] ?? index)}
            loading={dataQuery.isPending}
            emptyMessage={t.common.empty}
            caption={entityLabel}
            actionsLabel={t.resource.actions}
            actions={(row) => (
              <button
                type="button"
                onClick={() => setDeletingRow(row)}
                className="rounded-button px-3 py-1.5 text-caption font-semibold text-red-600 transition hover:bg-red-50"
              >
                {t.common.delete}
              </button>
            )}
          />
          <Pagination
            page={currentPage}
            pageCount={pageCount}
            onPageChange={setPage}
            total={filtered.length}
            pageSize={PAGE_SIZE}
          />
        </>
      )}

      {/* Alta de registro */}
      <Dialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={t.resource.createTitle + " · " + entityLabel}
        dismissible={!createMutation.isPending}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setFormOpen(false)}
              disabled={createMutation.isPending}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              form="entity-create-form"
              loading={createMutation.isPending}
            >
              {t.common.create}
            </Button>
          </>
        }
      >
        {formError && (
          <Alert tone="danger" className="mb-4">
            {formError}
          </Alert>
        )}
        <form
          id="entity-create-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          noValidate
        >
          {cfg.createFields.map((field) => {
            const error = form.formState.errors[field.key]?.message as
              | string
              | undefined;
            const label = t.fields[field.key];

            if (field.type === "boolean") {
              return (
                <div key={field.key} className="sm:col-span-2">
                  <Checkbox
                    label={label}
                    error={error}
                    {...form.register(field.key)}
                  />
                </div>
              );
            }

            if (field.type === "select" || field.type === "relation") {
              const options: SelectOption[] =
                field.type === "relation"
                  ? getRelationOptions(field.key)
                  : (field.options ?? []).map((option) => ({
                      value: option,
                      label: option,
                    }));
              return (
                <Select
                  key={field.key}
                  label={label}
                  options={options}
                  placeholder={
                    options.length === 0 && field.type === "relation"
                      ? t.resource.noRelationOptions
                      : t.resource.selectOption
                  }
                  error={error}
                  {...form.register(field.key)}
                />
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
                key={field.key}
                label={label}
                type={inputType}
                error={error}
                {...form.register(field.key)}
              />
            );
          })}
        </form>
      </Dialog>

      {/* Confirmacion de borrado */}
      <ConfirmDialog
        open={deletingRow !== null}
        onClose={() => setDeletingRow(null)}
        onConfirm={() => {
          const id = deletingRow?.[cfg.idKey];
          if (id != null) deleteMutation.mutate(Number(id));
        }}
        title={t.common.delete + " · " + entityLabel}
        message={t.resource.confirmDelete}
        confirmLabel={t.common.delete}
        danger
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
