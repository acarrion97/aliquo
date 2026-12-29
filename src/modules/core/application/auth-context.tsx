import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase } from "@/infrastructure/auth/supabase";
import { api, onUnauthorized } from "@/infrastructure/api/client";
import { ApiError } from "@/infrastructure/api/errors";
import {
  normalizeRoleName,
  ROLE_LABELS,
  type RoleCode,
} from "@/modules/core/domain/roles";
import {
  canAccessEntity,
  type PermissionAction,
} from "@/modules/core/application/permissions";
import {
  readPreference,
  removePreference,
  writePreference,
} from "@/infrastructure/storage/local-storage";
import { STORAGE_KEYS } from "@/shared/constants/storage-keys";
import { env } from "@/infrastructure/configuration/env";
import { useToast } from "@/shared/ui/Toast";
import { useLocale } from "@/lib/i18n";
import type {
  Comunidad,
  Membresia,
  Permiso,
  Rol,
  RolPermiso,
  Usuario,
} from "@/lib/types";

export type CommunityOption = {
  comunidad_id: number;
  nombre: string;
  rol: RoleCode;
  rolNombre: string;
  rolId: number;
  permissions: string[];
};

type ProfileStatus = "idle" | "loading" | "ready" | "error" | "missing";

type AuthCtx = {
  session: Session | null;
  /** true mientras se resuelve la sesion inicial o el perfil. */
  loading: boolean;
  /** Error de configuracion o de carga de perfil (null = ok). */
  error: string | null;
  /** Falta configurar Supabase (variables de entorno). */
  configError: string | null;
  /** El ultimo fallo de perfil fue de red (API caida). */
  offline: boolean;
  /** Sesion valida sin fila en la tabla usuarios. */
  missingProfile: boolean;
  usuario: Usuario | null;
  /** Rol derivado de la membresia vigente de la comunidad activa. */
  role: RoleCode;
  roleLabel: string;
  communities: CommunityOption[];
  activeCommunity: CommunityOption | null;
  setActiveCommunity: (id: number) => void;
  /** Codigos de permisos del rol de la comunidad activa (§04). */
  permissions: string[];
  can: (slug: string, action?: PermissionAction) => boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Reintenta la carga del perfil (botón "Reintentar"). */
  reloadProfile: () => void;
};

const Context = createContext<AuthCtx | null>(null);

/** Configuracion de Supabase: detectable en render, sin efectos. */
const CONFIG_ERROR: string | null =
  env.supabaseBrowserKeyError ??
  (!env.supabaseUrl || !env.supabaseAnonKey
    ? "Falta VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY (copia .env.example a .env.local)"
    : null);

/** Fecha local en formato YYYY-MM-DD para comparar vigencias. */
export function hoyStr(): string {
  return new Date().toLocaleDateString("sv-SE");
}

/**
 * Membresia vigente: estado activo y fecha dentro del rango (seccion
 * "Relaciones y autorizacion" del documento maestro).
 */
export function esVigente(m: Membresia, hoy = hoyStr()): boolean {
  if (m.estado !== "activo") return false;
  const desde = m.vigente_desde ? m.vigente_desde.slice(0, 10) : null;
  const hasta = m.vigente_hasta ? m.vigente_hasta.slice(0, 10) : null;
  if (desde && desde > hoy) return false;
  if (hasta && hasta < hoy) return false;
  return true;
}

export function effectivePermissionsForRoles(
  roleIds: readonly number[],
  rolePermissions: readonly RolPermiso[],
  permissions: readonly Permiso[]
): string[] {
  const activeRoleIds = new Set(roleIds);
  const activePermissionIds = new Set(
    rolePermissions
      .filter(
        (assignment) =>
          assignment.estado === "activo" && activeRoleIds.has(assignment.rol_id)
      )
      .map((assignment) => assignment.permiso_id)
  );
  return Array.from(
    new Set(
      permissions
        .filter(
          (permission) =>
            permission.estado === "activo" &&
            activePermissionIds.has(permission.permiso_id)
        )
        .map((permission) => permission.nombre)
    )
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { push } = useToast();
  const { t } = useLocale();

  const [session, setSession] = useState<Session | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>("idle");
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileOffline, setProfileOffline] = useState(false);
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [communities, setCommunities] = useState<CommunityOption[]>([]);
  const [activeCommunity, setActiveCommunityState] =
    useState<CommunityOption | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [reloadKey, setReloadKey] = useState(0);

  const profileUserIdRef = useRef<string | null>(null);

  /** Limpia el perfil al cerrar sesion (invocado desde el callback de auth). */
  const clearProfile = useCallback(() => {
    profileUserIdRef.current = null;
    setProfileStatus("idle");
    setProfileError(null);
    setProfileOffline(false);
    setUsuario(null);
    setCommunities([]);
    setActiveCommunityState(null);
    setPermissions([]);
  }, []);

  /* ---------- sesion (Supabase Auth, cookies) ---------- */
  useEffect(() => {
    if (CONFIG_ERROR) return; // sin configuracion no hay cliente que crear
    let alive = true;
    const supabase = getSupabase();

    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session);
      setInitialLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (event, next) => {
        if (!alive) return;
        setSession(next);
        if (!next || event === "SIGNED_OUT") clearProfile();
      }
    );
    return () => {
      alive = false;
      subscription.subscription.unsubscribe();
    };
  }, [clearProfile]);

  /* ---------- perfil: usuario, membresias, roles, permisos ---------- */
  type ProfileResult = {
    usuario: Usuario | null;
    communities: CommunityOption[];
  };

  const loadProfile = useCallback(async (sess: Session): Promise<ProfileResult> => {
    const token = sess.access_token;
    const email = (sess.user.email ?? "").toLowerCase();

    const [usuarios, membresias, roles, permisos, rolPermisos, comunidades] =
      await Promise.all([
        api.list<Usuario>("usuarios", token),
        api.list<Membresia>("membresias", token),
        api.list<Rol>("roles", token),
        api.list<Permiso>("permisos", token),
        api.list<RolPermiso>("roles-permisos", token),
        api.list<Comunidad>("comunidades", token),
      ]);

    const found =
      usuarios.find((u) => (u.email ?? "").toLowerCase() === email) ?? null;
    if (!found) return { usuario: null, communities: [] };

    const hoy = hoyStr();
    const rolesById = new Map(roles.map((r) => [r.rol_id, r]));
    const permissionsById = new Map(
      permisos
        .filter((permission) => permission.estado === "activo")
        .map((permission) => [permission.permiso_id, permission.nombre])
    );
    const permissionsByRole = new Map<number, string[]>();
    for (const rolePermission of rolPermisos) {
      if (rolePermission.estado !== "activo") continue;
      const permissionName = permissionsById.get(rolePermission.permiso_id);
      if (!permissionName) continue;
      const current = permissionsByRole.get(rolePermission.rol_id) ?? [];
      current.push(permissionName);
      permissionsByRole.set(rolePermission.rol_id, current);
    }
    const comunidadesById = new Map(
      comunidades.map((c) => [c.comunidad_id, c])
    );

    const vigentes = membresias.filter(
      (m) => m.usuario_id === found.usuario_id && esVigente(m, hoy)
    );

    const membershipsByCommunity = new Map<number, Membresia[]>();
    for (const m of vigentes) {
      const communityMemberships =
        membershipsByCommunity.get(m.comunidad_id) ?? [];
      communityMemberships.push(m);
      membershipsByCommunity.set(m.comunidad_id, communityMemberships);
    }

    const options: CommunityOption[] = [];
    for (const [comunidadId, communityMemberships] of membershipsByCommunity) {
      const primaryRoleId = communityMemberships[0].rol_id;
      const rolNombre = rolesById.get(primaryRoleId)?.nombre ?? "Rol";
      options.push({
        comunidad_id: comunidadId,
        nombre:
          comunidadesById.get(comunidadId)?.nombre ??
          "Comunidad #" + comunidadId,
        rol: normalizeRoleName(rolNombre),
        rolNombre,
        rolId: primaryRoleId,
        permissions: effectivePermissionsForRoles(
          communityMemberships.map((membership) => membership.rol_id),
          rolPermisos,
          permisos
        ),
      });
    }

    return {
      usuario: found,
      communities: options,
    };
  }, []);

  useEffect(() => {
    if (!session) return; // la limpieza la hace clearProfile (callback de auth)

    const uid = session.user.id;
    if (profileUserIdRef.current === uid) return;
    profileUserIdRef.current = uid;

    let alive = true;
    setProfileStatus("loading");
    setProfileError(null);
    setProfileOffline(false);

    loadProfile(session)
      .then((result) => {
        if (!alive) return;
        if (!result.usuario) {
          setUsuario(null);
          setCommunities([]);
          setActiveCommunityState(null);
          setPermissions([]);
          setProfileStatus("missing");
          return;
        }
        const options = result.communities;
        setUsuario(result.usuario);
        setCommunities(options);

        const savedId = Number(readPreference(STORAGE_KEYS.activeCommunity));
        const active =
          options.find((o) => o.comunidad_id === savedId) ?? options[0] ?? null;
        setActiveCommunityState(active);
        setPermissions(active?.permissions ?? []);
        setProfileStatus("ready");
      })
      .catch((e) => {
        if (!alive) return;
        if (e instanceof ApiError && e.isUnauthorized) return; // la cierra onUnauthorized
        setProfileOffline(e instanceof ApiError && e.isNetwork);
        setProfileError(
          e instanceof ApiError ? e.message : t.states.profileError
        );
        setProfileStatus("error");
      });

    return () => {
      alive = false;
    };
  }, [session, reloadKey, loadProfile, t.states.profileError]);

  /* ---------- 401 global: cerrar sesion y avisar ---------- */
  useEffect(() => {
    return onUnauthorized(() => {
      try {
        void getSupabase().auth.signOut();
      } catch {
        /* sin cliente no hay sesion que cerrar */
      }
      push("warning", t.auth.expired);
    });
  }, [push, t.auth.expired]);

  const setActiveCommunity = useCallback(
    (id: number) => {
      const option = communities.find((o) => o.comunidad_id === id);
      if (!option) return;
      writePreference(STORAGE_KEYS.activeCommunity, String(id));
      setActiveCommunityState(option);
      setPermissions(option.permissions);
    },
    [communities]
  );

  const reloadProfile = useCallback(() => {
    profileUserIdRef.current = null;
    setReloadKey((k) => k + 1);
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await getSupabase().auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw new Error(error.message);
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const { error } = await getSupabase().auth.signUp({ email, password });
    if (error) throw new Error(error.message);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    const { error } = await getSupabase().auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/login",
    });
    if (error) throw new Error(error.message);
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    const { error } = await getSupabase().auth.updateUser({ password });
    if (error) throw new Error(error.message);
  }, []);

  const signOut = useCallback(async () => {
    removePreference(STORAGE_KEYS.activeCommunity);
    await getSupabase().auth.signOut();
  }, []);

  const role: RoleCode = activeCommunity?.rol ?? "desconocido";
  const can = useCallback(
    (slug: string, action: PermissionAction = "read") =>
      canAccessEntity(slug, role, permissions, action),
    [role, permissions]
  );

  const value = useMemo<AuthCtx>(
    () => ({
      session,
      loading: (initialLoading && !CONFIG_ERROR) || profileStatus === "loading",
      error: CONFIG_ERROR ?? (profileStatus === "error" ? profileError : null),
      configError: CONFIG_ERROR,
      offline: profileStatus === "error" && profileOffline,
      missingProfile: profileStatus === "missing",
      usuario,
      role,
      roleLabel: activeCommunity?.rolNombre ?? ROLE_LABELS.desconocido,
      communities,
      activeCommunity,
      setActiveCommunity,
      permissions,
      can,
      signIn,
      signUp,
      resetPassword,
      updatePassword,
      signOut,
      reloadProfile,
    }),
    [
      session,
      initialLoading,
      profileStatus,
      profileError,
      profileOffline,
      usuario,
      role,
      activeCommunity,
      communities,
      setActiveCommunity,
      permissions,
      can,
      signIn,
      signUp,
      resetPassword,
      updatePassword,
      signOut,
      reloadProfile,
    ]
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useAuth(): AuthCtx {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return ctx;
}
