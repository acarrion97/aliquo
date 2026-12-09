"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/modules/core/application/auth-context";
import { useLocale } from "@/lib/i18n";
import type { Dict } from "@/lib/i18n/dictionaries";
import { api, apiRequest, ApiError } from "@/infrastructure/api/client";
import {
  ENTITIES,
  RELATIONS,
  type EntityCfg,
  type FieldKey,
} from "@/lib/api/entities";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { Dialog } from "@/shared/ui/Dialog";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { Drawer } from "@/shared/ui/Drawer";
import { Tabs, type TabItem } from "@/shared/ui/Tabs";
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
import { Spinner } from "@/shared/ui/Spinner";
import QRCode from "qrcode";
import { CheckCircle2, Copy, Download, Share2 } from "lucide-react";
import { formatDate, formatMoney } from "@/shared/utils/format";
import { AdjuntoField, type ExtractedFileMeta } from "@/components/AdjuntoField";
import {
  isViewableFile,
  objectUrl,
  removeDocumentFile,
  uploadDocumentFile,
} from "@/infrastructure/storage/document-storage";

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
        return;
      }
      if (field.type === "json") {
        try {
          JSON.parse(value);
        } catch {
          ctx.addIssue({ code: "custom", message: t.validation.json });
        }
      }
    });
  }

  return z.object(shape);
}

type ParentFilter = {
  key: FieldKey;
  value: unknown;
  comunidadId?: unknown;
};

/** Pase QR emitido por el API para compartir una invitacion por WhatsApp. */
type SharePass = {
  token: string;
  url: string;
  fecha_expiracion?: string;
};

export function ResourceView({
  slug,
  parentFilter,
}: {
  slug: string;
  parentFilter?: ParentFilter;
}) {
  const cfg = ENTITIES[slug];
  const { session, can, usuario } = useAuth();
  const { t, lang } = useLocale();
  const { push } = useToast();
  const token = session?.access_token ?? null;
  const queryClient = useQueryClient();

  const [queryText, setQueryText] = useState("");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [createFormKey, setCreateFormKey] = useState(0);
  const [selectedDocumentFile, setSelectedDocumentFile] = useState<File | null>(
    null
  );
  const [deletingRow, setDeletingRow] = useState<Row | null>(null);
  const [detailRow, setDetailRow] = useState<Row | null>(null);
  const [activeDetailTab, setActiveDetailTab] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);
  // Compartir QR de una invitacion (v2.0 seccion 12): fila elegida + pase emitido.
  const [shareRow, setShareRow] = useState<Row | null>(null);
  const [sharePass, setSharePass] = useState<SharePass | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  const visibleDetailTabs = useMemo(
    () =>
      parentFilter
        ? []
        : (cfg.detailTabs ?? []).filter((tab) => can(tab.slug)),
    [cfg.detailTabs, can, parentFilter]
  );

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
      if (field.type === "relation" || field.type === "adjunto") {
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
    let rows = dataQuery.data?.rows ?? [];
    if (parentFilter) {
      const target = String(parentFilter.value ?? "");
      rows = rows.filter((row) => String(row[parentFilter.key] ?? "") === target);
    }
    const q = queryText.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      Object.entries(row).some(([key, value]) => {
        if (str(value).toLowerCase().includes(q)) return true;
        const label = relationLabels[key as FieldKey]?.get(String(value ?? ""));
        return label ? label.toLowerCase().includes(q) : false;
      })
    );
  }, [dataQuery.data, parentFilter, queryText, relationLabels]);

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
  const watchedFormValues = useWatch({ control: form.control });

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
    if (fieldKey === "adjunto_id") {
      const comunidadId = String(values.comunidad_id ?? "");
      list = comunidadId
        ? list.filter((item) => String(item.comunidad_id ?? "") === comunidadId)
        : [];
    }

    return list
      .filter((item) => item[rel.idKey] != null)
      .map((item) => ({
        value: String(item[rel.idKey]),
        label: rel.format(item) || String(item[rel.idKey]),
      }));
  }

  const createMutation = useMutation({
    mutationFn: async (body: Row) => {
      // El alta de un adjunto de ticket sube el archivo y crea el registro
      // "adjuntos" en el mismo guardado: no se elige un adjunto existente.
      const linkToTicket = slug === "adjuntos-tickets";
      let uploadedPath: string | null = null;
      let createdAdjuntoId: number | null = null;

      if (slug === "adjuntos" || linkToTicket) {
        if (!selectedDocumentFile) {
          throw new Error(t.adjunto.selectFileFirst);
        }
        if (linkToTicket && usuario?.usuario_id == null) {
          throw new Error(t.adjunto.noProfile);
        }
        uploadedPath = String(body.storage_path ?? "");
        await uploadDocumentFile(
          uploadedPath,
          selectedDocumentFile,
          String(body.mime_type ?? "application/octet-stream")
        );
      }

      try {
        if (linkToTicket) {
          const created = await api.create(
            "adjuntos",
            {
              storage_path: body.storage_path,
              mime_type: body.mime_type,
              tamanio: Number(body.tamanio),
              checksum: body.checksum,
              comunidad_id: body.comunidad_id,
              // Metadatos de gestion que el formulario no pregunta: el
              // archivo acaba de llegar y aun no ha sido escaneado.
              estado_escaneo: "pendiente",
              estado: "activo",
              subido_por: usuario?.usuario_id,
            },
            token
          );
          const adjuntoId = Number(
            (created.data as Row | undefined)?.adjunto_id ?? 0
          );
          if (!Number.isFinite(adjuntoId) || adjuntoId <= 0) {
            throw new Error(t.adjunto.createRecordError);
          }
          createdAdjuntoId = adjuntoId;
          // El enlace al ticket solo lleva ids: los campos del archivo ya
          // se consumieron al crear el registro adjuntos.
          delete body.storage_path;
          delete body.mime_type;
          delete body.tamanio;
          delete body.checksum;
          body.adjunto_id = adjuntoId;
        }

        return await api.create(slug, body, token);
      } catch (error) {
        // Limpieza a la inversa: primero el registro y luego el fichero.
        const cleanup: string[] = [];
        if (createdAdjuntoId != null) {
          try {
            await api.remove("adjuntos", createdAdjuntoId, token);
          } catch {
            cleanup.push(t.adjunto.cleanupRecordError);
          }
        }
        if (uploadedPath) {
          try {
            await removeDocumentFile(uploadedPath);
          } catch {
            cleanup.push(t.adjunto.cleanupError);
          }
        }
        if (cleanup.length > 0) {
          const originalMessage =
            error instanceof Error ? error.message : t.common.error;
          throw new Error(`${originalMessage} — ${cleanup.join(" · ")}`);
        }
        throw error;
      }
    },
    onSuccess: () => {
      push("success", t.resource.created);
      setFormOpen(false);
      setFormError(null);
      setSelectedDocumentFile(null);
      form.reset();
      void queryClient.invalidateQueries({ queryKey: ["entity", slug] });
      if (slug === "adjuntos-tickets") {
        // El alta crea ademas el registro "adjuntos" enlazado al ticket.
        void queryClient.invalidateQueries({ queryKey: ["entity", "adjuntos"] });
      }
    },
    onError: (error) => {
      setFormError(
        error instanceof Error ? error.message : t.common.error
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

  /* ---------- compartir QR (invitaciones) ---------- */
  const shareMutation = useMutation({
    mutationFn: (id: number | string) =>
      apiRequest<{ data: SharePass }>("/api/v1/invitaciones/" + id + "/qr", {
        method: "POST",
        token,
      }).then((r) => r.data),
    onSuccess: (pass) => {
      setSharePass(pass);
      setShareCopied(false);
    },
    onError: (error) => {
      push(
        "error",
        error instanceof ApiError ? error.message : t.shareQr.error
      );
      setShareRow(null);
    },
  });

  const shareQrImage = useQuery({
    queryKey: ["share-qr", sharePass?.url],
    queryFn: () =>
      QRCode.toDataURL(sharePass?.url ?? "", { margin: 1, width: 320 }),
    enabled: Boolean(sharePass?.url),
    retry: false,
  });

  function openShare(row: Row) {
    setShareRow(row);
    setSharePass(null);
    setShareCopied(false);
    const id = row[cfg.idKey];
    if (id != null) shareMutation.mutate(id as number | string);
  }

  function openCreate() {
    const initial: FormValues = {};
    for (const field of cfg.createFields) {
      initial[field.key] = field.type === "boolean" ? false : "";
    }
    if (parentFilter) {
      initial[parentFilter.key] = String(parentFilter.value ?? "");
      if (
        parentFilter.comunidadId != null &&
        cfg.createFields.some((f) => f.key === "comunidad_id")
      ) {
        initial.comunidad_id = String(parentFilter.comunidadId);
      }
    }
    form.reset(initial);
    setFormError(null);
    setSelectedDocumentFile(null);
    setCreateFormKey((key) => key + 1);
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
      if (
        field.type === "number" ||
        field.type === "relation" ||
        field.type === "adjunto"
      ) {
        body[field.key] = Number(value);
      } else if (field.type === "json" && typeof value === "string") {
        body[field.key] = JSON.parse(value);
      } else {
        body[field.key] = value;
      }
    }
    createMutation.mutate(body);
  }

  /* ---------- celdas ---------- */
  /**
   * Celda de adjunto: en vez del id o la ruta se ofrece abrir el fichero.
   * Se visualiza si el navegador sabe mostrarlo (imagen, PDF, texto,
   * audio o video) y se descarga en cualquier otro caso.
   */
  function adjuntoAction(adjuntoId: unknown) {
    const adjunto = relations?.adjuntos?.find(
      (item) => String(item.adjunto_id) === String(adjuntoId)
    );
    const path = str(adjunto?.storage_path);
    if (!path) return "—";

    const name = path.split("/").pop() ?? path;
    const viewable = isViewableFile(str(adjunto?.mime_type), name);

    // Enlace nativo: la visualizacion abre pestana nueva y la descarga
    // la resuelve el servidor con Content-Disposition (?download).
    return (
      <a
        href={objectUrl(path, !viewable)}
        target={viewable ? "_blank" : undefined}
        rel="noopener noreferrer"
        download={viewable ? undefined : name}
        className="inline-flex items-center justify-center gap-2 rounded-button border border-brand-200 bg-white px-3 py-1.5 text-caption font-semibold text-brand-900 transition hover:border-brand-500"
      >
        {viewable ? t.adjunto.view : t.adjunto.download}
      </a>
    );
  }

  function formatCell(row: Row, col: (typeof cfg.columns)[number]) {
    const value = row[col.key];
    if (value === null || value === undefined || value === "") return "—";
    if (col.key === "adjunto_id" && col.kind === "relation") {
      return adjuntoAction(value);
    }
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
      case "json":
        return typeof value === "string" ? value : JSON.stringify(value);
      default:
        return typeof value === "object" ? JSON.stringify(value) : String(value);
    }
  }

  const columns: Column<Row>[] = cfg.columns.map((col) => ({
    key: col.key,
    header: t.fields[col.key],
    render: (row) => formatCell(row, col),
  }));

  const queryError = dataQuery.error;
  const offline = queryError instanceof ApiError && queryError.isNetwork;

  const canDelete = !cfg.immutable && !cfg.readOnly;
  const canShare = cfg.slug === "invitaciones" && can("credenciales-qr");
  const hasActions = canDelete || visibleDetailTabs.length > 0 || canShare;

  const detailTabsItems: TabItem[] = detailRow
    ? visibleDetailTabs.map((tab) => ({
        id: tab.slug,
        label:
          t.entities[tab.slug as keyof typeof t.entities] ?? tab.slug,
        content: (
          <ResourceView
            key={tab.slug + "-" + String(detailRow[cfg.idKey])}
            slug={tab.slug}
            parentFilter={{
              key: tab.foreignKey,
              value: detailRow[cfg.idKey],
              comunidadId: detailRow.comunidad_id,
            }}
          />
        ),
      }))
    : [];

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          {parentFilter ? (
            <h3 className="text-body font-bold text-brand-900">
              {entityLabel}
            </h3>
          ) : (
            <h1 className="text-display font-extrabold text-brand-900">
              {entityLabel}
            </h1>
          )}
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
          {!cfg.readOnly && (
            <Button onClick={openCreate}>+ {t.resource.newRecord}</Button>
          )}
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
            actions={
              !hasActions
                ? undefined
                : (row) => (
                    <div className="flex items-center justify-end gap-1">
                      {visibleDetailTabs.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setDetailRow(row);
                            setActiveDetailTab(visibleDetailTabs[0].slug);
                          }}
                          className="rounded-button px-3 py-1.5 text-caption font-semibold text-brand-700 transition hover:bg-brand-50"
                        >
                          {t.resource.detail}
                        </button>
                      )}
                      {canShare && (
                        <button
                          type="button"
                          onClick={() => openShare(row)}
                          className="inline-flex items-center gap-1 rounded-button px-3 py-1.5 text-caption font-semibold text-brand-700 transition hover:bg-brand-50"
                        >
                          <Share2 className="size-3.5" aria-hidden />
                          {t.shareQr.action}
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setDeletingRow(row)}
                          className="rounded-button px-3 py-1.5 text-caption font-semibold text-red-600 transition hover:bg-red-50"
                        >
                          {t.common.delete}
                        </button>
                      )}
                    </div>
                  )
            }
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

            if (field.autoFromFile) {
              if (field.key !== "storage_path") return null;

              const extracted: Partial<ExtractedFileMeta> = {};
              if (typeof watchedFormValues.storage_path === "string") {
                extracted.storage_path = watchedFormValues.storage_path;
              }
              if (typeof watchedFormValues.mime_type === "string") {
                extracted.mime_type = watchedFormValues.mime_type;
              }
              if (
                typeof watchedFormValues.tamanio === "string" &&
                watchedFormValues.tamanio !== ""
              ) {
                extracted.tamanio = Number(watchedFormValues.tamanio);
              }
              if (typeof watchedFormValues.checksum === "string") {
                extracted.checksum = watchedFormValues.checksum;
              }

              return (
                <AdjuntoField
                  key={"file-metadata-" + createFormKey}
                  mode="metadata"
                  comunidadId={
                    typeof watchedFormValues.comunidad_id === "string"
                      ? watchedFormValues.comunidad_id
                      : undefined
                  }
                  extracted={extracted}
                  error={error}
                  onFileSelected={setSelectedDocumentFile}
                  onExtracted={(meta) => {
                    for (const key of [
                      "storage_path",
                      "mime_type",
                      "tamanio",
                      "checksum",
                    ] as const) {
                      form.setValue(key, meta ? String(meta[key]) : "", {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                    }
                  }}
                />
              );
            }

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

            if (field.type === "adjunto") {
              const options = getRelationOptions(field.key);
              return (
                <AdjuntoField
                  key={field.key}
                  mode="picker"
                  label={label}
                  options={options}
                  placeholder={
                    options.length === 0
                      ? typeof watchedFormValues.comunidad_id === "string" &&
                        watchedFormValues.comunidad_id
                        ? t.resource.noRelationOptions
                        : t.adjunto.selectCommunityFirst
                      : t.resource.selectOption
                  }
                  value={String(watchedFormValues[field.key] ?? "")}
                  error={error}
                  onSelect={(adjuntoId) =>
                    form.setValue(field.key, adjuntoId, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                />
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
      {/* Panel maestro-detalle: bitacoras y subtablas del registro */}
      <Drawer
        open={detailRow !== null}
        onClose={() => setDetailRow(null)}
        title={
          entityLabel +
          (detailRow?.[cfg.idKey] != null ? ` #${String(detailRow[cfg.idKey])}` : "")
        }
        className="w-[46rem] max-w-[95vw]"
      >
        <div className="p-4">
          {detailTabsItems.length > 0 && (
            <Tabs
              tabs={detailTabsItems}
              activeId={activeDetailTab || detailTabsItems[0].id}
              onChange={setActiveDetailTab}
              label={t.resource.detailTabs}
            />
          )}
        </div>
      </Drawer>

      {/* Compartir pase QR de la invitacion (WhatsApp) */}
      <Dialog
        open={shareRow !== null}
        onClose={() => {
          setShareRow(null);
          setSharePass(null);
        }}
        title={t.shareQr.title}
        dismissible={!shareMutation.isPending}
        footer={
          <Button
            variant="secondary"
            onClick={() => {
              setShareRow(null);
              setSharePass(null);
            }}
          >
            {t.common.cancel}
          </Button>
        }
      >
        <p className="mb-4 text-caption text-slate-brand">{t.shareQr.hint}</p>

        {shareMutation.isPending ? (
          <div className="flex flex-col items-center gap-3 py-8">
            <Spinner />
            <p className="text-caption text-slate-brand">
              {t.shareQr.generating}
            </p>
          </div>
        ) : shareMutation.isError || !sharePass ? (
          <Alert tone="danger">{t.shareQr.error}</Alert>
        ) : (
          <div className="flex flex-col items-center gap-4">
            <div className="flex flex-col items-center gap-2 rounded-xl border border-brand-100 bg-white p-4">
              {shareQrImage.isPending ? (
                <div className="flex size-56 items-center justify-center">
                  <Spinner />
                </div>
              ) : shareQrImage.isError ? (
                <Alert tone="danger">{t.shareQr.error}</Alert>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={shareQrImage.data}
                  alt={t.shareQr.qrAlt}
                  className="size-56 rounded-lg"
                />
              )}
              <p className="max-w-xs text-center text-caption text-slate-brand">
                {t.shareQr.scanHint}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              <Button
                onClick={() => {
                  const text =
                    t.shareQr.whatsappMessage + "\n" + sharePass.url;
                  window.open(
                    "https://wa.me/?text=" + encodeURIComponent(text),
                    "_blank",
                    "noopener,noreferrer"
                  );
                }}
                className="inline-flex items-center gap-2"
              >
                <Share2 className="size-4" aria-hidden />
                {t.shareQr.whatsapp}
              </Button>
              <Button
                variant="secondary"
                className="inline-flex items-center gap-2"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(sharePass.url);
                    setShareCopied(true);
                    window.setTimeout(() => setShareCopied(false), 2000);
                  } catch {
                    setShareCopied(false);
                  }
                }}
              >
                {shareCopied ? (
                  <CheckCircle2 className="size-4" aria-hidden />
                ) : (
                  <Copy className="size-4" aria-hidden />
                )}
                {shareCopied ? t.shareQr.copied : t.shareQr.copyLink}
              </Button>
              {shareQrImage.data ? (
                <a
                  href={shareQrImage.data}
                  download={
                    "aliquo-pase-" + String(shareRow?.[cfg.idKey] ?? "") + ".png"
                  }
                  className="inline-flex items-center gap-2 rounded-button bg-brand-100 px-4 py-2 text-caption font-semibold text-brand-900 transition hover:bg-brand-200"
                >
                  <Download className="size-4" aria-hidden />
                  {t.shareQr.download}
                </a>
              ) : null}
              <a
                href={sharePass.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-button border border-brand-200 px-4 py-2 text-caption font-semibold text-brand-900 transition hover:bg-brand-50"
              >
                {t.shareQr.openPass}
              </a>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
