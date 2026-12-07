import { describe, expect, it } from "vitest";
import {
  availableModules,
  canAccessEntity,
  modulesForRole,
  visibleSections,
} from "@/modules/core/application/permissions";
import { normalizeRoleName, ROLE_LABELS, type RoleCode } from "@/modules/core/domain/roles";

describe("normalizeRoleName", () => {
  it("normaliza sinonimos en espanol con y sin acentos", () => {
    expect(normalizeRoleName("Administrador")).toBe("administrador");
    expect(normalizeRoleName("Tesorería")).toBe("tesoreria");
    expect(normalizeRoleName("tesoreria")).toBe("tesoreria");
    expect(normalizeRoleName("Directiva")).toBe("directiva");
    expect(normalizeRoleName("Guardia")).toBe("guardia");
    expect(normalizeRoleName("Inquilino / Residente")).toBe("inquilino");
    expect(normalizeRoleName("Super Admin")).toBe("superadmin");
  });

  it("un rol no reconocido es 'desconocido' (defensa por defecto)", () => {
    expect(normalizeRoleName("visitante")).toBe("desconocido");
    expect(normalizeRoleName("")).toBe("desconocido");
    expect(normalizeRoleName("  ")).toBe("desconocido");
  });

  it("tiene etiqueta para todos los codigos", () => {
    const codes: RoleCode[] = [
      "superadmin", "administrador", "tesoreria", "directiva",
      "propietario", "inquilino", "guardia", "desconocido",
    ];
    for (const code of codes) expect(ROLE_LABELS[code]).toBeTruthy();
  });
});

describe("matriz de acceso (seccion 04 del documento maestro)", () => {
  it("el guardia NUNCA ve pantallas ni datos financieros", () => {
    const screens = [
      "empresas", "comunidades", "personas", "usuarios", "unidades",
      "roles", "permisos", "roles-permisos", "membresias",
      "relaciones-unidad", "importaciones", "errores-importacion",
      "planes-suscripcion", "caracteristicas", "caracteristicas-planes",
      "suscripciones", "suscripciones-complementos",
      "facturas-suscripcion", "pagos-suscripcion",
      "conceptos-cobro", "tarifas", "cuentas-receptoras", "emisiones-periodos",
      "cargos", "ajustes-de-cargos", "pagos", "asignaciones-pagos",
      "pagos-eventos", "creditos-unidades",
    ];
    for (const slug of screens) {
      expect(canAccessEntity(slug, "guardia")).toBe(false);
    }
    expect(visibleSections("guardia")).toEqual([]);
  });

  it("tesoreria recibe Cobranzas (M03/M04); directiva sigue sin CRUD hasta M05", () => {
    const secciones = visibleSections("tesoreria");
    expect(secciones.map((s) => s.labelKey)).toEqual(["sectionCobranzas"]);
    expect(secciones[0].slugs).toHaveLength(10);
    const ids = availableModules("tesoreria").map((m) => m.id);
    expect(ids).toContain("M03");
    expect(ids).toContain("M04");
    expect(ids).not.toContain("M05");
    expect(visibleSections("directiva")).toEqual([]);
    expect(availableModules("directiva")).toEqual([]);
  });

  it("el superadmin accede a todo lo de plataforma, incluida empresas (M10)", () => {
    expect(canAccessEntity("empresas", "superadmin")).toBe(true);
    expect(canAccessEntity("comunidades", "superadmin")).toBe(true);
    // Plataforma + Suscripciones SaaS + Cobranzas + Estructura + Acceso + Operacion.
    expect(visibleSections("superadmin").length).toBe(6);
    expect(canAccessEntity("suscripciones", "superadmin")).toBe(true);
    expect(canAccessEntity("planes-suscripcion", "superadmin")).toBe(true);
    expect(canAccessEntity("facturas-suscripcion", "superadmin")).toBe(true);
    expect(canAccessEntity("cargos", "superadmin")).toBe(true);
    expect(canAccessEntity("pagos", "superadmin")).toBe(true);
  });

  it("el administrador gestiona su comunidad pero NO el dominio SaaS (M10)", () => {
    expect(canAccessEntity("empresas", "administrador")).toBe(false);
    expect(canAccessEntity("comunidades", "administrador")).toBe(true);
    expect(canAccessEntity("membresias", "administrador")).toBe(true);
    expect(canAccessEntity("suscripciones", "administrador")).toBe(false);
    expect(canAccessEntity("planes-suscripcion", "administrador")).toBe(false);
    expect(canAccessEntity("pagos-suscripcion", "administrador")).toBe(false);
    // Cobranzas (M03/M04) si es de su comunidad.
    expect(canAccessEntity("cargos", "administrador")).toBe(true);
    expect(canAccessEntity("pagos", "administrador")).toBe(true);
    expect(canAccessEntity("conceptos-cobro", "administrador")).toBe(true);
  });

  it("un rol desconocido no ve nada", () => {
    expect(visibleSections("desconocido")).toEqual([]);
    expect(canAccessEntity("comunidades", "desconocido")).toBe(false);
  });

  it("los modulos pendientes no aparecen como disponibles", () => {
    // M05, A01 y A02 siguen sin endpoints: ningun rol los ve "disponibles".
    for (const role of ["administrador", "tesoreria", "directiva", "guardia"] as RoleCode[]) {
      const ids = availableModules(role).map((m) => m.id);
      expect(ids).not.toContain("M05");
      expect(ids).not.toContain("A01");
      expect(ids).not.toContain("A02");
    }
    // M03/M04 (Cobranzas) ya tienen pantallas para sus perfiles.
    for (const role of ["administrador", "tesoreria"] as RoleCode[]) {
      const ids = availableModules(role).map((m) => m.id);
      expect(ids).toContain("M03");
      expect(ids).toContain("M04");
    }
    for (const role of ["directiva", "guardia"] as RoleCode[]) {
      const ids = availableModules(role).map((m) => m.id);
      expect(ids).not.toContain("M03");
      expect(ids).not.toContain("M04");
    }
  });

  it("el guardia solo tiene modulos Access (A01/A02) en su audiencia", () => {
    const ids = modulesForRole("guardia").map((m) => m.id);
    expect(ids).toContain("A01");
    expect(ids).toContain("A02");
    expect(ids).not.toContain("M03");
    expect(ids).not.toContain("M04");
    expect(ids).not.toContain("M05");
    expect(ids).not.toContain("M06");
  });
});
