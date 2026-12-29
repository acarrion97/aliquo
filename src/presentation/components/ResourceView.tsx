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
import { DetailModal } from "@/shared/ui/DetailModal";
import type { TabItem } from "@/shared/ui/Tabs";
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
import {
  ArrowRightLeft,
  CheckCircle2,
  Copy,
  Download,
  Pencil,
  Share2,
  XCircle,
} from "lucide-react";
import { formatDate, formatMoney } from "@/shared/utils/format";
import { AdjuntoField, extractFileMetadata, type ExtractedFileMeta } from "@/components/AdjuntoField";
import { RolePermissionsMatrix } from "@/presentation/components/RolePermissionsMatrix";
import { CsvImportDialog } from "@/presentation/components/CsvImportDialog";
import {
  isViewableFile,
  objectUrl,
  removeDocumentFile,
  uploadDocumentFile,
} from "@/infrastructure/storage/document-storage";

type Row = Record<string, unknown>;
type FormValues = Record<string, string | boolean>;
type SelectOption = { value: string; label: string };
type PersonFormField = {
  key: string;
  type: EntityCfg["createFields"][number]["type"];
  required?: boolean;
};
type PersonDraft = {
  fieldKey: FieldKey;
  body: Row;
  id?: number | string;
};
type PersonLookupState = {
  identifier: string;
  communityId: string;
  status: "loading" | "found" | "not-found" | "error";
  person?: Row;
};
type VisitorDraft = {
  body: Row;
};

const PERSON_FORM_PREFIX = "__person__";
const VISITOR_FORM_PREFIX = "__visitor__";

function personValueKey(relationKey: FieldKey, fieldKey: FieldKey): string {
  return `${PERSON_FORM_PREFIX}${relationKey}__${fieldKey}`;
}

function visitorValueKey(fieldKey: FieldKey): string {
  return `${VISITOR_FORM_PREFIX}${fieldKey}`;
}

function isPersonRelation(field: { key: FieldKey; type: string }): boolean {
  return (
    field.type === "relation" && RELATIONS[field.key]?.entity === "personas"
  );
}

function personRelationFields(fields: EntityCfg["createFields"]) {
  return fields.filter(isPersonRelation);
}

const PAGE_SIZE = 25;
const PAYMENT_TRANSITIONS: Record<string, string[]> = {
  reportado: ["en_revision", "confirmado", "rechazado"],
  en_revision: ["confirmado", "rechazado"],
};
const TICKET_STATUSES = ["abierto", "en_proceso", "resuelto", "cerrado"];
const AUDIT_USER_FIELDS = new Set([
  "creado_por",
  "creado_por_id",
  "creado_por_usuario_id",
  "created_by",
  "reportado_por",
  "modificado_por",
  "actualizado_por",
  "updated_by",
]);

function countCsvDataRows(content: string): number {
  let rows = 0;
  let inQuotes = false;
  let hasContent = false;
  for (let index = 0; index < content.length; index += 1) {
    const char = content[index];
    if (char === '"') {
      if (inQuotes && content[index + 1] === '"') index += 1;
      else inQuotes = !inQuotes;
      hasContent = true;
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (hasContent) rows += 1;
      hasContent = false;
      if (char === "\r" && content[index + 1] === "\n") index += 1;
    } else if (!/\s/.test(char)) {
      hasContent = true;
    }
  }
  if (hasContent) rows += 1;
  return Math.max(0, rows - 1);
}
const CURRENT_USER_FIELDS: FieldKey[] = [
  "creado_por",
  "reportado_por",
  "revisado_por",
  "confirmado_por",
  "ejecutada_por",
  "actor_id",
];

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
function buildSchema(
  t: Dict,
  fields: EntityCfg["createFields"],
  personRelations: EntityCfg["createFields"],
  visitorEnabled: boolean
) {
  const shape: Record<string, z.ZodType> = {};

  const schemaFields: PersonFormField[] = [
    ...fields.filter((field) => !isPersonRelation(field)),
    ...personRelations.flatMap((relation) =>
      ENTITIES.personas.createFields.map((field) => ({
        ...field,
        key: personValueKey(relation.key, field.key),
        required: relation.required ? field.required : false,
      }))
    ),
    ...(visitorEnabled
      ? ENTITIES.visitantes.createFields
          .filter(
            (field) =>
              field.key !== "comunidad_id" && field.key !== "estado"
          )
          .map((field) => ({
            ...field,
            key: visitorValueKey(field.key),
          }))
      : []),
  ];

  for (const field of schemaFields) {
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

  return z.object(shape).superRefine((values, ctx) => {
    for (const relation of personRelations) {
      if (relation.required) continue;
      const personFields = ENTITIES.personas.createFields;
      const hasAnyValue = personFields.some(
        (field) =>
          field.key !== "empresa_id" &&
          values[personValueKey(relation.key, field.key)] !== ""
      );
      if (!hasAnyValue) continue;

      for (const field of personFields) {
        const key = personValueKey(relation.key, field.key);
        if (field.required && !values[key]) {
          ctx.addIssue({
            code: "custom",
            message: t.validation.required,
            path: [key],
          });
        }
      }
    }
  });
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
  const { session, can, usuario, role, activeCommunity } = useAuth();
  const { t, lang } = useLocale();
  const { push } = useToast();
  const token = session?.access_token ?? null;
  const queryClient = useQueryClient();

  const [queryText, setQueryText] = useState("");
  const [importDataOpen, setImportDataOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importType, setImportType] = useState("unidades");
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPending, setImportPending] = useState(false);
  const [retryingImportId, setRetryingImportId] = useState<number | null>(null);
  const [createFormKey, setCreateFormKey] = useState(0);
  const [editingRow, setEditingRow] = useState<Row | null>(null);
  const [personLookups, setPersonLookups] = useState<Record<string, PersonLookupState>>({});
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
  const [transitionRow, setTransitionRow] = useState<Row | null>(null);
  const [transitionStatus, setTransitionStatus] = useState("");
  const [transitionReason, setTransitionReason] = useState("");
  const [revokingRow, setRevokingRow] = useState<Row | null>(null);
  const [draggingTicketId, setDraggingTicketId] = useState<string | null>(null);

  const visibleDetailTabs = useMemo(
    () =>
      parentFilter
        ? []
        : (cfg.detailTabs ?? []).filter((tab) => can(tab.slug)),
    [cfg.detailTabs, can, parentFilter]
  );

  const entityLabel =
    t.entities[cfg.slug as keyof typeof t.entities] ?? cfg.slug;
  const isRolePermissionsDetail =
    slug === "roles-permisos" && parentFilter?.key === "rol_id";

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
    if (slug === "cargos") {
      slugs.add("relaciones-unidad");
      slugs.add("personas");
    }
    if (
      cfg.createFields.some(
        (field) =>
          (field.type === "relation" || field.type === "adjunto") &&
          RELATIONS[field.key]?.entity === "personas"
      )
    ) {
      slugs.add("empresas");
    }
    return Array.from(slugs);
  }, [cfg, slug]);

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

  const cargoOwnerLabels = useMemo(() => {
    const result = new Map<string, string>();
    if (slug !== "cargos") return result;
    const people = new Map(
      (dataQuery.data?.relations.personas ?? []).map((person) => [
        String(person.persona_id),
        [str(person.nombres), str(person.apellidos)].filter(Boolean).join(" "),
      ])
    );
    for (const relation of dataQuery.data?.relations["relaciones-unidad"] ?? []) {
      const tipo = str(relation.tipo).toLowerCase();
      const isOwner = tipo.includes("propietario") || tipo.includes("dueno") || tipo.includes("dueño");
      if (!isOwner && !relation.es_responsable_pago) continue;
      const unitId = String(relation.unidad_id ?? "");
      const personName = people.get(String(relation.persona_id ?? ""));
      if (!unitId || !personName) continue;
      const existing = result.get(unitId);
      result.set(unitId, existing ? `${existing}, ${personName}` : personName);
    }
    return result;
  }, [dataQuery.data, slug]);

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
        if (label?.toLowerCase().includes(q)) return true;
        return key === "unidad_id" && (cargoOwnerLabels.get(String(value ?? "")) ?? "").toLowerCase().includes(q);
      })
    );
  }, [dataQuery.data, parentFilter, queryText, relationLabels, cargoOwnerLabels]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  /* ---------- formulario de alta (RHF + Zod) ---------- */
  const formFields = editingRow
    ? (cfg.updateFields ?? cfg.createFields)
    : cfg.createFields;
  const visibleFormFields = formFields.filter((field) => {
    if (
      role !== "superadmin" &&
      (AUDIT_USER_FIELDS.has(field.key) || CURRENT_USER_FIELDS.includes(field.key))
    ) return false;
    if (!editingRow && role !== "superadmin" && field.key === "comunidad_id") {
      return false;
    }
    if (
      !editingRow && slug === "invitaciones" &&
      ["usuario_id", "relacion_unidad_id"].includes(field.key)
    ) return false;
    return true;
  });
  const personFields = useMemo(
    () => personRelationFields(formFields),
    [formFields]
  );
  const visitorEnabled = !editingRow && slug === "invitaciones";
  const schema = useMemo(
    () => buildSchema(t, formFields, personFields, visitorEnabled),
    [t, formFields, personFields, visitorEnabled]
  );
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

  useEffect(() => {
    if (!formOpen || editingRow || personFields.length === 0) return;
    const timers: ReturnType<typeof setTimeout>[] = [];

    for (const relation of personFields) {
      const identifierKey = personValueKey(relation.key, "numero_identificacion");
      const identifier = str(watchedFormValues[identifierKey]).trim();
      const communityId = String(
        watchedFormValues.comunidad_id ?? activeCommunity?.comunidad_id ?? ""
      );
      if (identifier.length < 3 || !communityId) {
        if (personLookups[relation.key]) {
          setPersonLookups((current) => {
            const next = { ...current };
            delete next[relation.key];
            return next;
          });
        }
        continue;
      }

      const previous = personLookups[relation.key];
      if (
        previous?.identifier === identifier &&
        previous.communityId === communityId
      ) continue;

      setPersonLookups((current) => ({
        ...current,
        [relation.key]: { identifier, communityId, status: "loading" },
      }));
      const timer = setTimeout(() => {
        void apiRequest<{ data: Row | null }>(
          "/api/v1/personas/buscar-identificacion",
          {
            token,
            query: {
              numero_identificacion: identifier,
              comunidad_id: communityId,
              contexto: slug,
            },
          }
        ).then((result) => {
          const currentIdentifier = str(form.getValues(identifierKey)).trim();
          const currentCommunityId = String(
            form.getValues("comunidad_id") ?? activeCommunity?.comunidad_id ?? ""
          );
          if (currentIdentifier !== identifier || currentCommunityId !== communityId) return;

          if (!result.data) {
            setPersonLookups((current) => ({
              ...current,
              [relation.key]: { identifier, communityId, status: "not-found" },
            }));
            return;
          }

          for (const personField of ENTITIES.personas.createFields) {
            const raw = result.data[personField.key];
            const value = personField.type === "boolean"
              ? Boolean(raw)
              : raw == null
                ? ""
                : String(raw);
            form.setValue(personValueKey(relation.key, personField.key), value, {
              shouldDirty: false,
              shouldValidate: true,
            });
          }
          form.setValue(relation.key, String(result.data.persona_id ?? ""), {
            shouldDirty: false,
            shouldValidate: true,
          });
          setPersonLookups((current) => ({
            ...current,
            [relation.key]: { identifier, communityId, status: "found", person: result.data ?? undefined },
          }));
        }).catch(() => {
          const currentIdentifier = str(form.getValues(identifierKey)).trim();
          if (currentIdentifier !== identifier) return;
          setPersonLookups((current) => ({
            ...current,
            [relation.key]: { identifier, communityId, status: "error" },
          }));
        });
      }, 400);
      timers.push(timer);
    }

    return () => timers.forEach(clearTimeout);
  }, [
    activeCommunity?.comunidad_id,
    editingRow,
    form,
    formOpen,
    personFields,
    personLookups,
    slug,
    token,
    watchedFormValues,
  ]);

  /* El perfil embebido hereda la empresa del formulario o de la comunidad. */
  useEffect(() => {
    if (!formOpen || personFields.length === 0) return;
    const selectedCommunity = (relations?.comunidades ?? []).find(
      (community) =>
        String(community.comunidad_id) ===
        String(form.getValues("comunidad_id") ?? "")
    );
    const companyId = form.getValues("empresa_id") ?? selectedCommunity?.empresa_id;
    for (const relation of personFields) {
      const key = personValueKey(relation.key, "empresa_id");
      if (companyId != null) {
        form.setValue(key, String(companyId), {
          shouldDirty: false,
          shouldValidate: true,
        });
      } else if (watchedEmpresa || watchedComunidad) {
        form.setValue(key, "", { shouldDirty: false });
      }
    }
  }, [
    watchedEmpresa,
    watchedComunidad,
    formOpen,
    personFields,
    relations,
    form,
  ]);

  useEffect(() => {
    if (!formOpen || personFields.length === 0) return;
    for (const relation of personFields) {
      for (const field of ENTITIES.personas.createFields) {
        const key = personValueKey(relation.key, field.key);
        if (form.getValues(key) === undefined) {
          form.setValue(key, field.type === "boolean" ? false : "");
        }
      }
    }
  }, [formOpen, personFields, form]);

  useEffect(() => {
    if (!formOpen || !editingRow || personFields.length === 0) return;
    for (const relation of personFields) {
      const personId = editingRow[relation.key];
      if (personId == null) continue;
      const person = (relations?.personas ?? []).find(
        (item) => String(item.persona_id) === String(personId)
      );
      if (!person) continue;
      for (const field of ENTITIES.personas.createFields) {
        const key = personValueKey(relation.key, field.key);
        form.setValue(key, str(person[field.key]), {
          shouldDirty: false,
          shouldValidate: false,
        });
      }
    }
  }, [formOpen, editingRow, personFields, relations, form]);

  useEffect(() => {
    if (!formOpen) return;
    if (form.getValues("comunidad_id") !== watchedComunidad) {
      form.setValue("unidad_id", "");
    }
  }, [watchedComunidad, formOpen, form]);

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
    mutationFn: async ({
      body,
      personDrafts,
      visitorDraft,
    }: {
      body: Row;
      personDrafts: PersonDraft[];
      visitorDraft?: VisitorDraft;
    }) => {
      // El alta de un adjunto de ticket sube el archivo y crea el registro
      // "adjuntos" en el mismo guardado: no se elige un adjunto existente.
      const linkToTicket = slug === "adjuntos-tickets";
      const payload = { ...body };
      let uploadedPath: string | null = null;
      let createdAdjuntoId: number | null = null;
      const createdPersonIds: Array<number | string> = [];
      let createdVisitorId: number | string | null = null;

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
        for (const draft of personDrafts) {
          const created = await api.create("personas", draft.body, token);
          const person = (created.data as Row | undefined) ?? undefined;
          if (person?.persona_id == null) {
            throw new Error(t.common.error);
          }
          createdPersonIds.push(person.persona_id as number | string);
          payload[draft.fieldKey] = Number(person.persona_id);
        }

        if (visitorDraft) {
          const created = await api.create("visitantes", visitorDraft.body, token);
          const visitor = (created.data as Row | undefined) ?? undefined;
          if (visitor?.visitante_id == null) {
            throw new Error(t.common.error);
          }
          createdVisitorId = visitor.visitante_id as number | string;
          payload.visitante_id = Number(visitor.visitante_id);
        }

        if (linkToTicket) {
          const created = await api.create(
            "adjuntos",
            {
              storage_path: payload.storage_path,
              mime_type: payload.mime_type,
              tamanio: Number(payload.tamanio),
              checksum: payload.checksum,
              comunidad_id: payload.comunidad_id,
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
          delete payload.storage_path;
          delete payload.mime_type;
          delete payload.tamanio;
          delete payload.checksum;
          payload.adjunto_id = adjuntoId;
        }

        return await api.create(slug, payload, token);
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
        for (const personId of createdPersonIds.reverse()) {
          try {
            await api.remove("personas", Number(personId), token);
          } catch {
            cleanup.push(t.resource.cleanupPersonError);
          }
        }
        if (createdVisitorId != null) {
          try {
            await api.remove("visitantes", Number(createdVisitorId), token);
          } catch {
            cleanup.push(t.resource.cleanupPersonError);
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
      if (personFields.length > 0) {
        void queryClient.invalidateQueries({ queryKey: ["entity", "personas"] });
      }
      if (slug === "invitaciones") {
        void queryClient.invalidateQueries({ queryKey: ["entity", "visitantes"] });
      }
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

  const updateMutation = useMutation({
    mutationFn: async ({
      id,
      body,
      personDrafts = [],
    }: {
      id: number | string;
      body: Row;
      personDrafts?: PersonDraft[];
    }) => {
      const payload = { ...body };
      const createdPersonIds: Array<number | string> = [];
      try {
        for (const draft of personDrafts) {
          if (draft.id != null) {
            await api.update("personas", draft.id, draft.body, token);
          } else {
            const created = await api.create("personas", draft.body, token);
            const person = (created.data as Row | undefined) ?? undefined;
            if (person?.persona_id == null) {
              throw new Error(t.common.error);
            }
            createdPersonIds.push(person.persona_id as number | string);
            payload[draft.fieldKey] = Number(person.persona_id);
          }
        }
        return await api.update(slug, id, payload, token);
      } catch (error) {
        const cleanup: string[] = [];
        for (const personId of createdPersonIds.reverse()) {
          try {
            await api.remove("personas", Number(personId), token);
          } catch {
            cleanup.push(t.resource.cleanupPersonError);
          }
        }
        if (cleanup.length > 0) {
          const message = error instanceof Error ? error.message : t.common.error;
          throw new Error(`${message} — ${cleanup.join(" · ")}`);
        }
        throw error;
      }
    },
    onSuccess: () => {
      push("success", t.resource.updated);
      setFormOpen(false);
      setEditingRow(null);
      setFormError(null);
      form.reset();
      void queryClient.invalidateQueries({ queryKey: ["entity", slug] });
      if (personFields.length > 0) {
        void queryClient.invalidateQueries({ queryKey: ["entity", "personas"] });
      }
    },
    onError: (error) => {
      setFormError(error instanceof ApiError ? error.message : t.common.error);
    },
  });

  const transitionMutation = useMutation({
    mutationFn: ({
      id,
      estado,
      motivo,
    }: {
      id: number | string;
      estado: string;
      motivo: string;
    }) =>
      apiRequest("/api/v1/pagos/" + id + "/estado", {
        method: "POST",
        body: { estado, motivo },
        token,
      }),
    onSuccess: () => {
      push("success", t.resource.statusUpdated);
      setTransitionRow(null);
      setTransitionStatus("");
      setTransitionReason("");
      void queryClient.invalidateQueries({ queryKey: ["entity", "pagos"] });
      void queryClient.invalidateQueries({ queryKey: ["entity", "pagos-eventos"] });
      void queryClient.invalidateQueries({ queryKey: ["entity", "auditorias-eventos"] });
    },
    onError: (error) => {
      push("error", error instanceof ApiError ? error.message : t.common.error);
    },
  });

  const revokeInvitationMutation = useMutation({
    mutationFn: (id: number | string) =>
      apiRequest("/api/v1/invitaciones/" + id + "/revocar", {
        method: "POST",
        token,
      }),
    onSuccess: () => {
      push("success", t.resource.invitationRevoked);
      setRevokingRow(null);
      void queryClient.invalidateQueries({ queryKey: ["entity", "invitaciones"] });
      void queryClient.invalidateQueries({ queryKey: ["entity", "credenciales-qr"] });
      void queryClient.invalidateQueries({ queryKey: ["entity", "auditorias-eventos"] });
    },
    onError: (error) => {
      push("error", error instanceof ApiError ? error.message : t.common.error);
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
    setEditingRow(null);
    setPersonLookups({});
    const initial: FormValues = {};
    for (const field of cfg.createFields) {
      initial[field.key] = field.type === "boolean" ? false : "";
    }
    if (role !== "superadmin" && activeCommunity && cfg.createFields.some((field) => field.key === "comunidad_id")) {
      initial.comunidad_id = String(activeCommunity.comunidad_id);
    }
    if (usuario?.usuario_id != null) {
      for (const field of cfg.createFields) {
        if (AUDIT_USER_FIELDS.has(field.key) || CURRENT_USER_FIELDS.includes(field.key)) {
          initial[field.key] = String(usuario.usuario_id);
        }
      }
    }
    if (slug === "invitaciones") {
      if (usuario?.usuario_id != null) {
        initial.usuario_id = String(usuario.usuario_id);
      }
      for (const field of ENTITIES.visitantes.createFields) {
        if (field.key === "comunidad_id" || field.key === "estado") continue;
        initial[visitorValueKey(field.key)] =
          field.type === "boolean" ? false : "";
      }
    }
    for (const relation of personRelationFields(cfg.createFields)) {
      for (const field of ENTITIES.personas.createFields) {
        initial[personValueKey(relation.key, field.key)] =
          field.type === "boolean" ? false : "";
      }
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
    if (role !== "superadmin" && activeCommunity?.comunidad_id != null) {
      initial.comunidad_id = String(activeCommunity.comunidad_id);
    }
    form.reset(initial);
    setFormError(null);
    setSelectedDocumentFile(null);
    setCreateFormKey((key) => key + 1);
    setFormOpen(true);
  }

  function openEdit(row: Row) {
    setPersonLookups({});
    const fields = cfg.updateFields ?? cfg.createFields;
    const initial: FormValues = {};
    for (const field of fields) {
      const value = row[field.key];
      if (field.type === "boolean") {
        initial[field.key] = Boolean(value);
      } else if (field.type === "json" && value != null) {
        initial[field.key] =
          typeof value === "string" ? value : JSON.stringify(value);
      } else if (field.type === "date" && value != null) {
        initial[field.key] = str(value).slice(0, 10);
      } else {
        initial[field.key] = str(value);
      }
    }
    for (const relation of personRelationFields(fields)) {
      const personId = row[relation.key];
      const person = (relations?.personas ?? []).find(
        (item) => String(item.persona_id) === String(personId)
      );
      for (const field of ENTITIES.personas.createFields) {
        initial[personValueKey(relation.key, field.key)] = person
          ? str(person[field.key])
          : "";
      }
    }
    setEditingRow(row);
    form.reset(initial);
    setFormError(null);
    setSelectedDocumentFile(null);
    setCreateFormKey((key) => key + 1);
    setFormOpen(true);
  }

  function openPaymentTransition(row: Row) {
    const currentStatus = str(row.estado);
    const nextStatuses = PAYMENT_TRANSITIONS[currentStatus] ?? [];
    if (nextStatuses.length === 0) return;
    setTransitionRow(row);
    setTransitionStatus(nextStatuses[0]);
    setTransitionReason("");
  }

  function onSubmit(values: FormValues) {
    if (!can(slug, editingRow ? "update" : "create")) {
      setFormError(t.states.forbiddenBody);
      return;
    }

    const body: Row = {};
    const personRelationKeys = new Set(
      personFields.map((field) => field.key)
    );
    for (const field of formFields) {
      if (personRelationKeys.has(field.key)) continue;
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
    if (!editingRow && role !== "superadmin" && activeCommunity && cfg.createFields.some((field) => field.key === "comunidad_id")) {
      body.comunidad_id = activeCommunity.comunidad_id;
    }
    if (!editingRow && role !== "superadmin" && usuario?.usuario_id != null) {
      for (const field of cfg.createFields) {
        if (AUDIT_USER_FIELDS.has(field.key) || CURRENT_USER_FIELDS.includes(field.key)) {
          body[field.key] = usuario.usuario_id;
        }
      }
    }
    if (!editingRow && slug === "invitaciones") {
      if (activeCommunity?.comunidad_id != null) {
        body.comunidad_id = activeCommunity.comunidad_id;
      }
    }
    if (!editingRow && slug === "invitaciones") {
      if (usuario?.usuario_id != null) {
        body.usuario_id = usuario.usuario_id;
      }
    }

    const personDrafts: PersonDraft[] = [];
    for (const relation of personFields) {
      const lookup = personLookups[relation.key];
      if (lookup?.status === "found" && lookup.person?.persona_id != null) {
        body[relation.key] = Number(lookup.person.persona_id);
        continue;
      }
      const personBody: Row = {};
      let hasPersonValue = false;
      for (const field of ENTITIES.personas.createFields) {
        const value = values[personValueKey(relation.key, field.key)];
        if (value === "" || value === undefined || value === null) continue;
        if (field.key !== "empresa_id") hasPersonValue = true;
        personBody[field.key] =
          field.type === "relation" || field.type === "number"
            ? Number(value)
            : value;
      }

      const existingId = editingRow?.[relation.key];
      if (existingId != null) {
        body[relation.key] = Number(existingId);
        if (!hasPersonValue) continue;

        const existingPerson = (relations?.personas ?? []).find(
          (person) =>
            String(person.persona_id) === String(existingId)
        );
        if (!existingPerson) {
          setFormError(t.resource.personDataUnavailable);
          return;
        }
        const changed = Object.entries(personBody).some(
          ([key, value]) => String(existingPerson[key] ?? "") !== String(value)
        );
        if (changed) {
          personDrafts.push({
            fieldKey: relation.key,
            id: existingId as number | string,
            body: personBody,
          });
        }
      } else if (hasPersonValue) {
        personDrafts.push({ fieldKey: relation.key, body: personBody });
      } else if (relation.required) {
        setFormError(t.validation.required);
        return;
      }
    }

    let visitorDraft: VisitorDraft | undefined;
    if (!editingRow && visitorEnabled) {
      const visitorBody: Row = {};
      for (const field of ENTITIES.visitantes.createFields) {
        if (field.key === "comunidad_id" || field.key === "estado") continue;
        const value = values[visitorValueKey(field.key)];
        if (value === "" || value === undefined || value === null) continue;
        visitorBody[field.key] =
          field.type === "number" || field.type === "relation"
            ? Number(value)
            : value;
      }
      visitorDraft = {
        body: {
          ...visitorBody,
          comunidad_id: body.comunidad_id,
          estado: "activo",
        },
      };
    }

    if (editingRow) {
      const id = editingRow[cfg.idKey];
      if (id != null) {
        updateMutation.mutate({
          id: id as number | string,
          body,
          personDrafts,
        });
      }
      return;
    }
    createMutation.mutate({ body, personDrafts, visitorDraft });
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
        if (slug === "cargos" && col.key === "unidad_id") {
          const unitLabel = relationLabels.unidad_id?.get(String(value)) ?? String(value);
          const owner = cargoOwnerLabels.get(String(value));
          return owner ? `${unitLabel} · Propietario: ${owner}` : unitLabel;
        }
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
  if (slug === "cargos") {
    columns.push({
      key: "propietario",
      header: "Propietario",
      render: (row) => cargoOwnerLabels.get(String(row.unidad_id ?? "")) ?? "—",
    });
  }

  const queryError = dataQuery.error;
  const offline = queryError instanceof ApiError && queryError.isNetwork;

  const canCreate = !cfg.readOnly && can(slug, "create");
  const canImportData =
    slug === "importaciones" &&
    (can("unidades", "create") || can("personas", "create"));
  const canDelete = !cfg.immutable && !cfg.readOnly && can(slug, "delete");
  const canEdit =
    !cfg.readOnly &&
    can(slug, "update") &&
    (cfg.updateFields ?? cfg.createFields).length > 0;
  const canShare = cfg.slug === "invitaciones" && can("credenciales-qr");
  const canTransitionPayment = cfg.slug === "pagos" && can(slug, "update");
  const canRevokeInvitation =
    cfg.slug === "invitaciones" && can(slug, "update");
  const hasActions =
    canDelete ||
    canEdit ||
    canTransitionPayment ||
    canRevokeInvitation ||
    visibleDetailTabs.length > 0 ||
    (slug === "importaciones" && canCreate) ||
    canShare;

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

  function ticketStatusLabel(status: string) {
    const labels: Record<string, [string, string]> = {
      abierto: ["Abierto", "Open"],
      en_proceso: ["En proceso", "In progress"],
      resuelto: ["Resuelto", "Resolved"],
      cerrado: ["Cerrado", "Closed"],
    };
    return labels[status]?.[lang === "es" ? 0 : 1] ?? status;
  }

  function moveTicket(row: Row, nextStatus: string) {
    if (!can(slug, "update")) return;
    if (str(row.estado) === nextStatus) return;
    const id = row[cfg.idKey];
    if (id != null) {
      updateMutation.mutate({ id: id as number | string, body: { estado: nextStatus } });
    }
  }

  function renderTicketBoard() {
    if (slug !== "tickets") return null;

    return (
      <section aria-label={t.resource.board} className="overflow-x-auto pb-2">
        <div className="grid min-w-[920px] grid-cols-4 gap-4">
          {TICKET_STATUSES.map((status) => {
            const tickets = filtered.filter((row) => str(row.estado) === status);
            return (
              <div
                key={status}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  if (!can(slug, "update")) return;
                  const ticketId = draggingTicketId ?? event.dataTransfer.getData("text/ticket-id");
                  const row = filtered.find(
                    (item) => String(item[cfg.idKey]) === ticketId
                  );
                  if (row) moveTicket(row, status);
                  setDraggingTicketId(null);
                }}
                className="min-h-64 rounded-card border border-brand-200 bg-surface/70 p-3"
              >
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-label font-bold text-brand-900">
                    {ticketStatusLabel(status)}
                  </h2>
                  <span className="rounded-full bg-white px-2.5 py-1 text-caption font-bold text-slate-brand">
                    {tickets.length}
                  </span>
                </div>
                <div className="flex flex-col gap-3">
                  {tickets.length === 0 ? (
                    <p className="rounded-button border border-dashed border-brand-200 p-4 text-center text-caption text-slate-brand">
                      {t.resource.boardEmpty}
                    </p>
                  ) : (
                    tickets.map((row) => (
                      <article
                        key={String(row[cfg.idKey])}
                        draggable={can(slug, "update")}
                        onDragStart={(event) => {
                          const id = String(row[cfg.idKey]);
                          setDraggingTicketId(id);
                          event.dataTransfer.effectAllowed = "move";
                          event.dataTransfer.setData("text/ticket-id", id);
                        }}
                        onDragEnd={() => setDraggingTicketId(null)}
                        className={
                          "cursor-grab rounded-card border border-brand-200 bg-white p-4 shadow-sm transition hover:border-brand-500 hover:shadow-md " +
                          (updateMutation.isPending ? "opacity-60" : "")
                        }
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-label font-bold text-brand-900">
                            {str(row.titulo)}
                          </h3>
                          {row.prioridad != null && (
                            <Badge value={String(row.prioridad)} />
                          )}
                        </div>
                        {row.descripcion != null && str(row.descripcion) !== "" && (
                          <p className="mt-2 line-clamp-3 text-caption leading-relaxed text-slate-brand">
                            {str(row.descripcion)}
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-brand-100 pt-3">
                          <span className="text-caption text-slate-brand">
                            #{String(row[cfg.idKey])}
                          </span>
                          <div className="flex gap-1">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openEdit(row)}
                                className="rounded-button px-2 py-1 text-caption font-semibold text-brand-700 hover:bg-brand-50"
                              >
                                {t.common.edit}
                              </button>
                            )}
                            {visibleDetailTabs.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDetailRow(row);
                                  setActiveDetailTab(visibleDetailTabs[0].slug);
                                }}
                                className="rounded-button px-2 py-1 text-caption font-semibold text-brand-700 hover:bg-brand-50"
                              >
                                {t.resource.detail}
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  async function submitImport() {
    if (!importFile || importPending) return;
    if (activeCommunity?.comunidad_id == null || usuario?.usuario_id == null) {
      push("error", "Se requiere un usuario y una comunidad activos para registrar la importación.");
      return;
    }

    setImportPending(true);
    let storagePath: string | null = null;
    let adjuntoId: number | null = null;
    let importId: number | null = null;
    try {
      const metadata = await extractFileMetadata(importFile, String(activeCommunity.comunidad_id));
      await uploadDocumentFile(metadata.storage_path, importFile, metadata.mime_type);
      storagePath = metadata.storage_path;

      const adjuntoResponse = await api.create("adjuntos", {
        comunidad_id: activeCommunity.comunidad_id,
        subido_por: usuario.usuario_id,
        ...metadata,
        estado_escaneo: "pendiente",
        estado: "activo",
      }, token);
      const adjunto = adjuntoResponse.data as Row | undefined;
      adjuntoId = Number(adjunto?.adjunto_id ?? 0);
      if (!Number.isFinite(adjuntoId) || adjuntoId <= 0) {
        throw new Error(t.adjunto.createRecordError);
      }

      const filasTotal = importFile.name.toLowerCase().endsWith(".csv")
        ? countCsvDataRows(await importFile.text())
        : 0;
      const importResponse = await api.create("importaciones", {
        comunidad_id: activeCommunity.comunidad_id,
        tipo: importType,
        adjunto_id: adjuntoId,
        filas_total: filasTotal,
        filas_ok: 0,
        filas_error: 0,
        creado_por: usuario.usuario_id,
        estado: "pendiente",
      }, token);
      importId = Number((importResponse.data as Row | undefined)?.importacion_id ?? 0);
      if (!Number.isFinite(importId) || importId <= 0) {
        throw new Error("No se pudo obtener el identificador de la importación.");
      }

      const result = await api.processImport(importId, importFile, token);

      setImportOpen(false);
      setImportFile(null);
      if (result.estado === "error") {
        push("warning", `Importación procesada con ${String(result.filas_error ?? 0)} filas con error.`);
      } else {
        push("success", `Importación completada: ${String(result.filas_ok ?? 0)} filas agregadas.`);
      }
      void queryClient.invalidateQueries({ queryKey: ["entity", "importaciones"] });
      void queryClient.invalidateQueries({ queryKey: ["entity", "adjuntos"] });
      void queryClient.invalidateQueries({ queryKey: ["entity", "unidades"] });
      void queryClient.invalidateQueries({ queryKey: ["entity", "errores-importacion"] });
    } catch (error) {
      const cleanup: string[] = [];
      if (importId == null) {
        if (adjuntoId != null) {
          try {
            await api.remove("adjuntos", adjuntoId, token);
          } catch {
            cleanup.push(t.adjunto.cleanupRecordError);
          }
        }
        if (storagePath) {
          try {
            await removeDocumentFile(storagePath);
          } catch {
            cleanup.push(t.adjunto.cleanupError);
          }
        }
      }
      const message = error instanceof Error ? error.message : t.common.error;
      const registeredMessage = importId != null
        ? `La importación #${importId} quedó registrada, pero no se pudo procesar. Puedes reintentar desde sus acciones.`
        : message;
      push("error", cleanup.length > 0 ? `${registeredMessage} · ${cleanup.join(" · ")}` : registeredMessage);
      if (importId != null) {
        setImportOpen(false);
        setImportFile(null);
        void queryClient.invalidateQueries({ queryKey: ["entity", "importaciones"] });
      }
    } finally {
      setImportPending(false);
    }
  }

  async function retryImport(row: Row) {
    const importId = Number(row.importacion_id);
    const adjuntoId = Number(row.adjunto_id);
    const attachment = relations?.adjuntos?.find(
      (item) => Number(item.adjunto_id) === adjuntoId
    );
    const path = str(attachment?.storage_path);
    if (!Number.isFinite(importId) || !path) {
      push("error", "No se encontró el archivo adjunto de esta importación.");
      return;
    }
    setRetryingImportId(importId);
    try {
      const response = await fetch(objectUrl(path));
      if (!response.ok) throw new Error("No se pudo descargar el archivo para reintentar.");
      const blob = await response.blob();
      const fileName = path.split("/").pop() || `importacion-${importId}.csv`;
      const file = new File([blob], fileName, { type: str(attachment?.mime_type) || "text/csv" });
      const result = await api.processImport(importId, file, token);
      push(result.estado === "error" ? "warning" : "success", result.estado === "error"
        ? `Importación procesada con ${String(result.filas_error ?? 0)} filas con error.`
        : `Importación completada: ${String(result.filas_ok ?? 0)} filas agregadas.`);
      void queryClient.invalidateQueries({ queryKey: ["entity", "importaciones"] });
      void queryClient.invalidateQueries({ queryKey: ["entity", "unidades"] });
      void queryClient.invalidateQueries({ queryKey: ["entity", "errores-importacion"] });
    } catch (error) {
      push("error", error instanceof Error ? error.message : t.common.error);
    } finally {
      setRetryingImportId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {!isRolePermissionsDetail && (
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
          {slug === "importaciones" && canCreate ? (
            <Button onClick={() => { setImportFile(null); setImportOpen(true); }}>+ Importar archivo</Button>
          ) : canCreate && (
            <Button onClick={openCreate}>+ {t.resource.newRecord}</Button>
          )}
          {canImportData && (
            <Button onClick={() => setImportDataOpen(true)}>+ Importar unidades/personas</Button>
          )}
        </div>
      </header>
      )}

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
      ) : isRolePermissionsDetail ? (
        <RolePermissionsMatrix
          roleId={Number(parentFilter.value)}
          assignments={filtered}
          permissions={relations?.permisos ?? []}
        />
      ) : (
        <>
          {slug === "tickets" ? (
            renderTicketBoard()
          ) : (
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
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openEdit(row)}
                          className="inline-flex items-center gap-1 rounded-button px-3 py-1.5 text-caption font-semibold text-brand-700 transition hover:bg-brand-50"
                        >
                          <Pencil className="size-3.5" aria-hidden />
                          {t.common.edit}
                        </button>
                      )}
                      {slug === "importaciones" && canCreate && (
                        str(row.estado) === "pendiente" ||
                        (str(row.estado) === "error" && Number(row.filas_ok ?? 0) === 0)
                      ) && (
                        <button
                          type="button"
                          disabled={retryingImportId === Number(row.importacion_id)}
                          onClick={() => void retryImport(row)}
                          className="rounded-button px-3 py-1.5 text-caption font-semibold text-brand-700 transition hover:bg-brand-50 disabled:opacity-60"
                        >
                          {retryingImportId === Number(row.importacion_id) ? "Procesando…" : "Procesar"}
                        </button>
                      )}
                      {canTransitionPayment &&
                        (PAYMENT_TRANSITIONS[str(row.estado)] ?? []).length > 0 && (
                          <button
                            type="button"
                            onClick={() => openPaymentTransition(row)}
                            className="inline-flex items-center gap-1 rounded-button px-3 py-1.5 text-caption font-semibold text-brand-700 transition hover:bg-brand-50"
                          >
                            <ArrowRightLeft className="size-3.5" aria-hidden />
                            {t.resource.changeStatus}
                          </button>
                        )}
                      {canRevokeInvitation && str(row.estado) === "vigente" && (
                        <button
                          type="button"
                          onClick={() => setRevokingRow(row)}
                          disabled={revokeInvitationMutation.isPending}
                          className="inline-flex items-center gap-1 rounded-button px-3 py-1.5 text-caption font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                        >
                          <XCircle className="size-3.5" aria-hidden />
                          {t.resource.revoke}
                        </button>
                      )}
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
          )}
          {slug !== "tickets" && (
            <Pagination
              page={currentPage}
              pageCount={pageCount}
              onPageChange={setPage}
              total={filtered.length}
              pageSize={PAGE_SIZE}
            />
          )}
        </>
      )}

      {/* Alta de registro */}
      <Dialog
        open={slug === "importaciones" && importOpen}
        onClose={() => { if (!importPending) setImportOpen(false); }}
        title="Importar datos"
        className="max-w-lg"
        dismissible={!importPending}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={importPending} onClick={() => setImportOpen(false)}>Cancelar</Button>
            <Button disabled={!importFile} loading={importPending} onClick={() => void submitImport()}>Importar filas</Button>
          </div>
        }
      >
        <div className="space-y-5">
          <p className="text-label leading-relaxed text-slate-brand">Carga un archivo CSV para agregar unidades a la comunidad activa. Las columnas deben usar los nombres de campos del sistema.</p>
          <label className="block text-label font-semibold text-brand-900" htmlFor="import-type">Tipo de información</label>
          <select id="import-type" value={importType} onChange={(event) => setImportType(event.target.value)} className="-mt-3 w-full rounded-input border border-brand-200 bg-white px-3 py-2.5 text-label text-brand-900 outline-none focus:border-brand-500">
            <option value="unidades">Unidades</option>
          </select>
          <label htmlFor="import-file" className="flex min-h-[68px] cursor-pointer items-center justify-center rounded-card border border-dashed border-brand-400 bg-brand-50/40 px-4 text-center text-label font-semibold text-brand-900 transition hover:bg-brand-50">
            {importFile ? importFile.name : "Seleccionar archivo CSV .csv"}
          </label>
          <input id="import-file" type="file" accept=".csv,text/csv" disabled={importPending} className="sr-only" onChange={(event) => setImportFile(event.target.files?.[0] ?? null)} />
          <div className="text-caption leading-relaxed text-slate-brand">
            <p>Campos requeridos para {importType}: nombre, codigo, tipo, monto_base, torre_bloque, estado. La comunidad activa se asigna automáticamente.</p>
            <button type="button" className="mt-2 font-semibold text-brand-700 underline underline-offset-2" onClick={() => {
              const content = "nombre,codigo,tipo,monto_base,torre_bloque,estado\n";
              const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
              const anchor = document.createElement("a"); anchor.href = url; anchor.download = `plantilla-${importType}.csv`; anchor.click(); URL.revokeObjectURL(url);
            }}>Descargar plantilla CSV</button>
          </div>
        </div>
      </Dialog>

      {/* Alta de registro */}
      <Dialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={
          (editingRow ? t.resource.editTitle : t.resource.createTitle) +
          " · " +
          entityLabel
        }
        dismissible={!createMutation.isPending && !updateMutation.isPending}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setFormOpen(false)}
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              form="entity-create-form"
              loading={createMutation.isPending || updateMutation.isPending}
            >
              {editingRow ? t.common.save : t.common.create}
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
          {visibleFormFields.map((field) => {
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

            if (isPersonRelation(field)) {
              const selectedCommunity = (relations?.comunidades ?? []).find(
                (community) =>
                  String(community.comunidad_id) ===
                  String(watchedFormValues.comunidad_id ?? "")
              );
              const parentCompany =
                watchedFormValues.empresa_id || selectedCommunity?.empresa_id;
              const inheritedCompanyId =
                parentCompany == null ? "" : String(parentCompany);
              const lookup = personLookups[field.key];
              const lookupIdentifier = str(
                watchedFormValues[personValueKey(field.key, "numero_identificacion")]
              ).trim();
              const lookupFound =
                lookup?.status === "found" && lookup.identifier === lookupIdentifier;

              return (
                <section
                  key={field.key}
                  className="sm:col-span-2 rounded-card border border-brand-200 bg-white p-4"
                >
                  <h3 className="mb-1 text-label font-bold text-brand-900">
                    {label}
                  </h3>
                  {!field.required && (
                    <p className="mb-3 text-caption text-slate-brand">
                      {t.resource.optionalPerson}
                    </p>
                  )}
                  {lookup?.identifier === lookupIdentifier && lookup.status === "loading" && (
                    <p className="mb-3 text-caption text-slate-brand">Buscando persona…</p>
                  )}
                  {lookupFound && (
                    <p className="mb-3 text-caption font-medium text-emerald-700">
                      Persona encontrada. Los datos cargados están bloqueados para edición.
                    </p>
                  )}
                  {lookup?.identifier === lookupIdentifier && lookup.status === "not-found" && (
                    <p className="mb-3 text-caption text-slate-brand">
                      No se encontró una persona con ese número. Completa sus datos para registrarla.
                    </p>
                  )}
                  {lookup?.identifier === lookupIdentifier && lookup.status === "error" && (
                    <p className="mb-3 text-caption text-red-600">
                      No se pudo buscar la persona. Puedes completar sus datos manualmente.
                    </p>
                  )}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {ENTITIES.personas.createFields.map((personField) => {
                      const key = personValueKey(field.key, personField.key);
                      const personError = form.formState.errors[key]?.message as
                        | string
                        | undefined;
                      const personLabel = t.fields[personField.key];

                      if (
                        personField.key === "empresa_id" &&
                        inheritedCompanyId
                      ) {
                        return (
                          <input
                            key={key}
                            type="hidden"
                            value={inheritedCompanyId}
                            {...form.register(key)}
                          />
                        );
                      }

                      if (personField.type === "select") {
                        return (
                          <Select
                            key={key}
                            label={personLabel}
                            options={(personField.options ?? []).map(
                              (option) => ({ value: option, label: option })
                            )}
                            placeholder={t.resource.selectOption}
                            error={personError}
                            disabled={
                              createMutation.isPending ||
                              updateMutation.isPending ||
                              lookupFound
                            }
                            {...form.register(key)}
                          />
                        );
                      }

                      if (personField.type === "relation") {
                        const options = getRelationOptions(personField.key);
                        return (
                          <Select
                            key={key}
                            label={personLabel}
                            options={options}
                            placeholder={
                              options.length === 0
                                ? t.resource.noRelationOptions
                                : t.resource.selectOption
                            }
                            error={personError}
                            disabled={
                              createMutation.isPending ||
                              updateMutation.isPending ||
                              lookupFound
                            }
                            {...form.register(key)}
                          />
                        );
                      }

                      const inputType =
                        personField.type === "number"
                          ? "number"
                          : personField.type === "email"
                            ? "email"
                            : personField.type === "date"
                              ? "date"
                              : "text";
                      const registration = form.register(key);
                      return (
                        <Input
                          key={key}
                          label={personLabel}
                          type={inputType}
                          error={personError}
                          disabled={
                            createMutation.isPending ||
                            updateMutation.isPending
                          }
                          readOnly={
                            lookupFound && personField.key !== "numero_identificacion"
                          }
                          className={
                            lookupFound && personField.key !== "numero_identificacion"
                              ? "bg-slate-50 text-slate-600"
                              : undefined
                          }
                          {...registration}
                          onChange={(event) => {
                            void registration.onChange(event);
                            if (
                              personField.key !== "numero_identificacion" ||
                              !lookupFound ||
                              event.currentTarget.value.trim() === lookup.identifier
                            ) return;

                            setPersonLookups((current) => {
                              const next = { ...current };
                              delete next[field.key];
                              return next;
                            });
                            form.setValue(field.key, "", {
                              shouldDirty: true,
                              shouldValidate: true,
                            });
                            for (const relatedField of ENTITIES.personas.createFields) {
                              if (
                                relatedField.key === "numero_identificacion" ||
                                relatedField.key === "empresa_id"
                              ) continue;
                              form.setValue(
                                personValueKey(field.key, relatedField.key),
                                relatedField.type === "boolean" ? false : "",
                                { shouldDirty: true, shouldValidate: true }
                              );
                            }
                          }}
                        />
                      );
                    })}
                  </div>
                </section>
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
          {visitorEnabled && (
            <section className="sm:col-span-2 rounded-card border border-brand-200 bg-white p-4">
              <h3 className="mb-1 text-label font-bold text-brand-900">
                {t.entities.visitantes}
              </h3>
              <p className="mb-3 text-caption text-slate-brand">
                {t.resource.visitorDataRequired}
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {ENTITIES.visitantes.createFields
                  .filter(
                    (field) =>
                      field.key !== "comunidad_id" && field.key !== "estado"
                  )
                  .map((visitorField) => {
                    const key = visitorValueKey(visitorField.key);
                    const visitorError = form.formState.errors[
                      key
                    ]?.message as string | undefined;
                    const visitorLabel = t.fields[visitorField.key];

                    if (visitorField.type === "select") {
                      return (
                        <Select
                          key={key}
                          label={visitorLabel}
                          options={(visitorField.options ?? []).map(
                            (option) => ({ value: option, label: option })
                          )}
                          placeholder={t.resource.selectOption}
                          error={visitorError}
                          disabled={
                            createMutation.isPending ||
                            updateMutation.isPending
                          }
                          {...form.register(key)}
                        />
                      );
                    }

                    const inputType =
                      visitorField.type === "number"
                        ? "number"
                        : visitorField.type === "email"
                          ? "email"
                          : visitorField.type === "date"
                            ? "date"
                            : "text";
                    return (
                      <Input
                        key={key}
                        label={visitorLabel}
                        type={inputType}
                        error={visitorError}
                        disabled={
                          createMutation.isPending ||
                          updateMutation.isPending
                        }
                        {...form.register(key)}
                      />
                    );
                  })}
              </div>
            </section>
          )}
        </form>
      </Dialog>

      <Dialog
        open={transitionRow !== null}
        onClose={() => setTransitionRow(null)}
        title={t.resource.changeStatus + " · " + entityLabel}
        dismissible={!transitionMutation.isPending}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setTransitionRow(null)}
              disabled={transitionMutation.isPending}
            >
              {t.common.cancel}
            </Button>
            <Button
              loading={transitionMutation.isPending}
              disabled={
                !transitionStatus ||
                (transitionStatus === "rechazado" && !transitionReason.trim())
              }
              onClick={() => {
                const id = transitionRow?.[cfg.idKey];
                if (id == null) return;
                transitionMutation.mutate({
                  id: id as number | string,
                  estado: transitionStatus,
                  motivo: transitionReason.trim(),
                });
              }}
            >
              {t.common.save}
            </Button>
          </>
        }
      >
        {transitionRow && (
          <div className="flex flex-col gap-4">
            <p className="text-caption text-slate-brand">
              {t.resource.currentStatus}: {str(transitionRow.estado)}
            </p>
            <Select
              label={t.fields.estado_nuevo}
              options={(PAYMENT_TRANSITIONS[str(transitionRow.estado)] ?? []).map(
                (estado) => ({ value: estado, label: estado })
              )}
              value={transitionStatus}
              onChange={(event) => setTransitionStatus(event.target.value)}
            />
            <Input
              label={t.fields.motivo}
              value={transitionReason}
              onChange={(event) => setTransitionReason(event.target.value)}
              required={transitionStatus === "rechazado"}
              hint={
                transitionStatus === "rechazado"
                  ? t.resource.rejectionReasonRequired
                  : undefined
              }
            />
          </div>
        )}
      </Dialog>

      {/* Confirmacion de borrado */}
      <ConfirmDialog
        open={deletingRow !== null}
        onClose={() => setDeletingRow(null)}
        onConfirm={() => {
          const id = deletingRow?.[cfg.idKey];
          if (id != null && can(slug, "delete")) {
            deleteMutation.mutate(Number(id));
          }
        }}
        title={t.common.delete + " · " + entityLabel}
        message={t.resource.confirmDelete}
        confirmLabel={t.common.delete}
        danger
        loading={deleteMutation.isPending}
      />
      <ConfirmDialog
        open={revokingRow !== null}
        onClose={() => setRevokingRow(null)}
        onConfirm={() => {
          const id = revokingRow?.[cfg.idKey];
          if (id != null && can(slug, "update")) {
            revokeInvitationMutation.mutate(id as number | string);
          }
        }}
        title={t.resource.revoke + " · " + entityLabel}
        message={t.resource.confirmRevokeInvitation}
        confirmLabel={t.resource.revoke}
        danger
        loading={revokeInvitationMutation.isPending}
      />
      {/* Panel maestro-detalle reutilizable: bitacoras y subtablas del registro */}
      <DetailModal
        open={detailRow !== null}
        onClose={() => setDetailRow(null)}
        title={
          entityLabel +
          (detailRow?.[cfg.idKey] != null ? ` #${String(detailRow[cfg.idKey])}` : "")
        }
        tabs={detailTabsItems}
        activeTab={activeDetailTab}
        onTabChange={setActiveDetailTab}
        tabsLabel={t.resource.detailTabs}
      />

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
      <CsvImportDialog open={importDataOpen} onClose={() => setImportDataOpen(false)} />
    </div>
  );
}
