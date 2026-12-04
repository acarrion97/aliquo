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
    ];
    for (const slug of screens) {
      expect(canAccessEntity(slug, "guardia")).toBe(false);
    }
    expect(visibleSections("guardia")).toEqual([]);
  });

  it("tesoreria y directiva no reciben pantallas CRUD hasta M03-M05", () => {
    expect(visibleSections("tesoreria")).toEqual([]);
    expect(visibleSections("directiva")).toEqual([]);
    expect(availableModules("tesoreria")).toEqual([]);
  });

  it("el superadmin accede a todo lo de plataforma, incluida empresas (M10)", () => {
    expect(canAccessEntity("empresas", "superadmin")).toBe(true);
    expect(canAccessEntity("comunidades", "superadmin")).toBe(true);
    // Plataforma + Suscripciones SaaS + Estructura + Acceso + Operacion.
    expect(visibleSections("superadmin").length).toBe(5);
    expect(canAccessEntity("suscripciones", "superadmin")).toBe(true);
    expect(canAccessEntity("planes-suscripcion", "superadmin")).toBe(true);
    expect(canAccessEntity("facturas-suscripcion", "superadmin")).toBe(true);
  });

  it("el administrador gestiona su comunidad pero NO el dominio SaaS (M10)", () => {
    expect(canAccessEntity("empresas", "administrador")).toBe(false);
    expect(canAccessEntity("comunidades", "administrador")).toBe(true);
    expect(canAccessEntity("membresias", "administrador")).toBe(true);
    expect(canAccessEntity("suscripciones", "administrador")).toBe(false);
    expect(canAccessEntity("planes-suscripcion", "administrador")).toBe(false);
    expect(canAccessEntity("pagos-suscripcion", "administrador")).toBe(false);
  });

  it("un rol desconocido no ve nada", () => {
    expect(visibleSections("desconocido")).toEqual([]);
    expect(canAccessEntity("comunidades", "desconocido")).toBe(false);
  });

  it("los modulos P0 pendientes no aparecen como disponibles", () => {
    // M03/M04/M05 no tienen endpoints: ningun rol los ve "disponibles".
    for (const role of ["administrador", "tesoreria", "directiva", "guardia"] as RoleCode[]) {
      const ids = availableModules(role).map((m) => m.id);
      expect(ids).not.toContain("M03");
      expect(ids).not.toContain("M04");
      expect(ids).not.toContain("M05");
      expect(ids).not.toContain("A01");
      expect(ids).not.toContain("A02");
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
