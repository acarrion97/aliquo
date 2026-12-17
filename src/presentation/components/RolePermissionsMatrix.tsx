import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { NAV_SECTIONS, ENTITIES, type NavSection } from "@/lib/api/entities";
import { useAuth } from "@/modules/core/application/auth-context";
import type { PermissionAction } from "@/modules/core/application/permissions";
import { useLocale } from "@/lib/i18n";
import { api } from "@/infrastructure/api/client";
import { useToast } from "@/shared/ui/Toast";
import { SearchInput } from "@/shared/ui/SearchInput";
import { Switch } from "@/shared/ui/Switch";
import { ScreenState } from "@/shared/ui/ScreenState";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { Select } from "@/shared/ui/Select";

type MatrixPermission = {
  id: number;
  screen: string;
  action: PermissionAction;
  enabled: boolean;
};

type Props = {
  roleId: number;
  assignments: Array<Record<string, unknown>>;
  permissions: Array<Record<string, unknown>>;
};

const ACTIONS: PermissionAction[] = ["read", "create", "update", "delete"];
const ASSIGNABLE_SCREENS = Object.keys(ENTITIES).filter(
  (slug) => slug !== "roles-permisos"
);

const EXTRA_SECTIONS: Record<string, NavSection["labelKey"]> = {
  dashboard: "sectionPlataforma",
  "roles-permisos": "sectionPlataforma",
  "errores-importacion": "sectionPlataforma",
  "caracteristicas-planes": "sectionSuscripciones",
  "suscripciones-complementos": "sectionSuscripciones",
  "ajustes-de-cargos": "sectionCobranzas",
  "asignaciones-pagos": "sectionCobranzas",
  "pagos-eventos": "sectionCobranzas",
  "credenciales-qr": "sectionAliquoAccess",
  "movimientos-cupos": "sectionAliquoAccess",
  "media-acceso": "sectionAliquoAccess",
  "permisos-documentos": "sectionDocumentosSoporte",
  "adjuntos-tickets": "sectionDocumentosSoporte",
  "tickets-eventos": "sectionDocumentosSoporte",
  "adjuntos": "sectionDocumentosSoporte",
  "deliveries-notificaciones": "sectionComunicaciones",
};

const ACTION_SET = new Set<string>(ACTIONS);

export function buildPermissionMatrix(
  permissions: Array<Record<string, unknown>>,
  assignments: Array<Record<string, unknown>>,
  roleId: number
): MatrixPermission[] {
  const activeIds = new Set(
    assignments
      .filter(
        (assignment) =>
          String(assignment.rol_id) === String(roleId) &&
          assignment.estado === "activo"
      )
      .map((assignment) => String(assignment.permiso_id))
  );

  return permissions.flatMap((permission) => {
    if (permission.estado !== "activo" || typeof permission.nombre !== "string") {
      return [];
    }
    const id = Number(permission.permiso_id);
    if (!Number.isInteger(id) || id <= 0) return [];
    const separator = permission.nombre.lastIndexOf(":");
    if (separator <= 0) return [];
    const screen = permission.nombre.slice(0, separator);
    const action = permission.nombre.slice(separator + 1);
    if (!ACTION_SET.has(action)) return [];
    return [{
      id,
      screen,
      action: action as PermissionAction,
      enabled: activeIds.has(String(id)),
    }];
  });
}

function sectionForScreen(screen: string): NavSection["labelKey"] {
  for (const section of NAV_SECTIONS) {
    if (section.slugs.includes(screen)) return section.labelKey;
  }
  return EXTRA_SECTIONS[screen] ?? "sectionPlataforma";
}

export function RolePermissionsMatrix({
  roleId,
  assignments,
  permissions,
}: Props) {
  const { session, can, reloadProfile } = useAuth();
  const { t } = useLocale();
  const { push } = useToast();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [addPermissionOpen, setAddPermissionOpen] = useState(false);
  const [selectedScreen, setSelectedScreen] = useState("");
  const [selectedAction, setSelectedAction] =
    useState<PermissionAction>("read");
  const token = session?.access_token ?? null;

  const matrix = useMemo(
    () => buildPermissionMatrix(permissions, assignments, roleId),
    [permissions, assignments, roleId]
  );
  const activePermissionIds = useMemo(
    () => new Set(matrix.filter((permission) => permission.enabled).map((permission) => String(permission.id))),
    [matrix]
  );

  const mutation = useMutation({
    mutationFn: async ({
      permissionId,
      enabled,
    }: {
      permissionId: number;
      enabled: boolean;
    }) => {
      const current = assignments.filter(
        (assignment) =>
          String(assignment.rol_id) === String(roleId) &&
          String(assignment.permiso_id) === String(permissionId)
      );
      const active = current.find((assignment) => assignment.estado === "activo");
      if (enabled === Boolean(active)) return;

      const target = active ?? current[0];
      if (target) {
        const assignmentId = Number(target.rol_permiso_id);
        if (!Number.isInteger(assignmentId) || assignmentId <= 0) {
          throw new Error(t.common.error);
        }
        return api.update(
          "roles-permisos",
          assignmentId,
          { estado: enabled ? "activo" : "inactivo" },
          token
        );
      }
      if (!enabled) return;

      return api.create(
        "roles-permisos",
        { rol_id: roleId, permiso_id: permissionId, estado: "activo" },
        token
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["entity", "roles-permisos"] });
      reloadProfile();
      push("success", t.resource.permissionUpdated);
    },
    onError: (error) => {
      push(
        "error",
        error instanceof Error ? error.message : t.common.error
      );
    },
  });

  const addPermissionMutation = useMutation({
    mutationFn: async ({
      screen,
      action,
    }: {
      screen: string;
      action: PermissionAction;
    }) => {
      if (!can("roles-permisos", "create")) {
        throw new Error(t.states.forbiddenBody);
      }

      const permissionName = `${screen}:${action}`;
      let permission = permissions.find(
        (item) => item.nombre === permissionName
      );
      let createdPermissionId: number | null = null;

      if (permission?.estado !== "activo") {
        if (permission) {
          const permissionId = Number(permission.permiso_id);
          if (!Number.isInteger(permissionId) || permissionId <= 0) {
            throw new Error(t.common.error);
          }
          await api.update(
            "permisos",
            permissionId,
            { estado: "activo" },
            token
          );
          permission = { ...permission, estado: "activo" };
        } else {
          const created = await api.create(
            "permisos",
            { nombre: permissionName, estado: "activo" },
            token
          );
          const permissionId = Number(
            (created.data as Record<string, unknown> | undefined)?.permiso_id
          );
          if (!Number.isInteger(permissionId) || permissionId <= 0) {
            throw new Error(t.common.error);
          }
          createdPermissionId = permissionId;
          permission = {
            permiso_id: permissionId,
            nombre: permissionName,
            estado: "activo",
          };
        }
      }

      const permissionId = Number(permission.permiso_id);
      if (!Number.isInteger(permissionId) || permissionId <= 0) {
        throw new Error(t.common.error);
      }
      const roleAssignments = assignments.filter(
        (assignment) =>
          String(assignment.rol_id) === String(roleId) &&
          String(assignment.permiso_id) === String(permissionId)
      );
      if (roleAssignments.some((assignment) => assignment.estado === "activo")) {
        throw new Error(t.resource.permissionAlreadyAssigned);
      }

      try {
        const inactiveAssignment = roleAssignments[0];
        if (inactiveAssignment) {
          const assignmentId = Number(inactiveAssignment.rol_permiso_id);
          if (!Number.isInteger(assignmentId) || assignmentId <= 0) {
            throw new Error(t.common.error);
          }
          return await api.update(
            "roles-permisos",
            assignmentId,
            { estado: "activo" },
            token
          );
        }
        return await api.create(
          "roles-permisos",
          { rol_id: roleId, permiso_id: permissionId, estado: "activo" },
          token
        );
      } catch (error) {
        if (createdPermissionId !== null) {
          try {
            await api.remove("permisos", createdPermissionId, token);
          } catch (cleanupError) {
            const original =
              error instanceof Error ? error.message : t.common.error;
            const cleanup =
              cleanupError instanceof Error
                ? cleanupError.message
                : t.common.error;
            throw new Error(`${original} — ${t.resource.permissionCleanupError}: ${cleanup}`);
          }
        }
        throw error;
      }
    },
    onSuccess: () => {
      setAddPermissionOpen(false);
      setSelectedScreen("");
      setSelectedAction("read");
      void queryClient.invalidateQueries({ queryKey: ["entity", "roles-permisos"] });
      void queryClient.invalidateQueries({ queryKey: ["entity", "permisos"] });
      reloadProfile();
      push("success", t.resource.permissionAdded);
    },
    onError: (error) => {
      push(
        "error",
        error instanceof Error ? error.message : t.common.error
      );
    },
  });

  const grouped = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    const groups = new Map<string, MatrixPermission[]>();
    for (const permission of matrix) {
      const screenName =
        t.entities[permission.screen as keyof typeof t.entities] ??
        permission.screen;
      if (
        search &&
        !screenName.toLocaleLowerCase().includes(search) &&
        !permission.screen.toLocaleLowerCase().includes(search)
      ) {
        continue;
      }
      const section = sectionForScreen(permission.screen);
      const rows = groups.get(section) ?? [];
      rows.push(permission);
      groups.set(section, rows);
    }

    return NAV_SECTIONS.map((section) => ({
      label: t.nav[section.labelKey],
      rows: (groups.get(section.labelKey) ?? []).sort((a, b) =>
        a.screen.localeCompare(b.screen)
      ),
    })).filter((group) => group.rows.length > 0);
  }, [matrix, query, t.entities, t.nav]);

  const enabledCount = activePermissionIds.size;
  const canCreate = can("roles-permisos", "create");
  const canUpdate = can("roles-permisos", "update");

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 className="text-body font-bold text-brand-900">
            {t.resource.permissionMatrix}
          </h3>
          <p className="mt-1 text-label text-slate-brand">
            {t.resource.permissionMatrixHint}
          </p>
          <p className="mt-2 text-caption font-semibold text-brand-700" aria-live="polite">
            {enabledCount} / {matrix.length} {t.resource.permissionsEnabled}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-64 max-w-full">
            <SearchInput
              label={t.resource.searchPlaceholder}
              placeholder={t.resource.searchPlaceholder}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          {canCreate && (
            <Button onClick={() => setAddPermissionOpen(true)}>
              + {t.resource.addPermission}
            </Button>
          )}
        </div>
      </header>

      {matrix.length === 0 ? (
        <ScreenState
          variant="empty"
          title={t.resource.permissionsEmpty}
          message={t.resource.permissionsEmptyBody}
        />
      ) : grouped.length === 0 ? (
        <p className="rounded-card border border-dashed border-brand-200 p-6 text-center text-label text-slate-brand">
          {t.resource.permissionSearchEmpty}
        </p>
      ) : (
        <div className="flex flex-col gap-5">
          {grouped.map((group) => (
            <section
              key={group.label}
              className="overflow-hidden rounded-card border border-brand-200 bg-white"
            >
              <h4 className="border-b border-brand-200 bg-surface px-4 py-3 text-label font-bold text-brand-900">
                {group.label}
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[660px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-brand-100 text-caption text-slate-brand">
                      <th scope="col" className="px-4 py-3 font-semibold">
                        {t.resource.permissionScreen}
                      </th>
                      {ACTIONS.map((action) => (
                        <th
                          key={action}
                          scope="col"
                          className="px-3 py-3 text-center font-semibold"
                        >
                          {t.resource.permissionActions[action]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from(new Set(group.rows.map((row) => row.screen))).map(
                      (screen) => {
                        const screenPermissions = group.rows.filter(
                          (row) => row.screen === screen
                        );
                        const screenName =
                          t.entities[screen as keyof typeof t.entities] ?? screen;
                        const byAction = new Map(
                          screenPermissions.map((permission) => [
                            permission.action,
                            permission,
                          ])
                        );

                        return (
                          <tr
                            key={screen}
                            className="border-b border-brand-100 last:border-b-0 hover:bg-surface/60"
                          >
                            <th
                              scope="row"
                              className="px-4 py-3 text-label font-semibold text-brand-900"
                            >
                              {screenName}
                            </th>
                            {ACTIONS.map((action) => {
                              const permission = byAction.get(action);
                              if (!permission) {
                                return (
                                  <td
                                    key={action}
                                    className="px-3 py-3 text-center text-caption text-slate-brand/50"
                                  >
                                    —
                                  </td>
                                );
                              }
                              const enabled = activePermissionIds.has(
                                String(permission.id)
                              );
                              const canChange = enabled
                                ? canUpdate
                                : assignments.some(
                                      (assignment) =>
                                        String(assignment.rol_id) === String(roleId) &&
                                        String(assignment.permiso_id) ===
                                          String(permission.id)
                                    )
                                  ? canUpdate
                                  : canCreate;

                              return (
                                <td key={action} className="px-3 py-3">
                                  <div className="flex justify-center">
                                    <Switch
                                      checked={enabled}
                                      disabled={!canChange || mutation.isPending}
                                      aria-label={`${screenName}: ${t.resource.permissionActions[action]}`}
                                      onCheckedChange={(checked) =>
                                        mutation.mutate({
                                          permissionId: permission.id,
                                          enabled: checked,
                                        })
                                      }
                                    />
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      }
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}

      <Dialog
        open={addPermissionOpen}
        onClose={() => {
          if (addPermissionMutation.isPending) return;
          setAddPermissionOpen(false);
        }}
        title={t.resource.addPermission}
        dismissible={!addPermissionMutation.isPending}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setAddPermissionOpen(false)}
              disabled={addPermissionMutation.isPending}
            >
              {t.common.cancel}
            </Button>
            <Button
              onClick={() =>
                addPermissionMutation.mutate({
                  screen: selectedScreen,
                  action: selectedAction,
                })
              }
              disabled={!selectedScreen || addPermissionMutation.isPending}
              loading={addPermissionMutation.isPending}
            >
              {t.resource.addPermission}
            </Button>
          </>
        }
      >
        <p className="mb-4 text-label leading-relaxed text-slate-brand">
          {t.resource.addPermissionHint}
        </p>
        <div className="flex flex-col gap-4">
          <Select
            label={t.resource.permissionScreen}
            value={selectedScreen}
            onChange={(event) => setSelectedScreen(event.target.value)}
            options={ASSIGNABLE_SCREENS.map((screen) => ({
              value: screen,
              label:
                t.entities[screen as keyof typeof t.entities] ?? screen,
            })).sort((a, b) => a.label.localeCompare(b.label))}
            placeholder={t.resource.selectPermissionScreen}
          />
          <Select
            label={t.resource.permissionAction}
            value={selectedAction}
            onChange={(event) =>
              setSelectedAction(event.target.value as PermissionAction)
            }
            options={ACTIONS.map((action) => ({
              value: action,
              label: t.resource.permissionActions[action],
            }))}
          />
        </div>
      </Dialog>
    </section>
  );
}
