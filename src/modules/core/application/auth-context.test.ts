import { describe, expect, it } from "vitest";
import {
  effectivePermissionsForRoles,
  esVigente,
} from "@/modules/core/application/auth-context";
import type { Membresia, Permiso, RolPermiso } from "@/lib/types";

function membresia(overrides: Partial<Membresia> = {}): Membresia {
  return {
    membresia_id: 1,
    usuario_id: 10,
    comunidad_id: 5,
    rol_id: 3,
    estado: "activo",
    fecha_creacion: "",
    fecha_modificacion: "",
    vigente_desde: "2026-01-01",
    vigente_hasta: null,
    ...overrides,
  };
}

describe("esVigente (membresias)", () => {
  const hoy = "2026-06-15";

  it("acepta una membresia activa sin fecha de fin", () => {
    expect(esVigente(membresia(), hoy)).toBe(true);
  });

  it("acepta una dentro del rango de vigencia", () => {
    expect(
      esVigente(
        membresia({ vigente_desde: "2026-01-01", vigente_hasta: "2026-12-31" }),
        hoy
      )
    ).toBe(true);
  });

  it("rechaza estado distinto de activo", () => {
    expect(esVigente(membresia({ estado: "inactivo" }), hoy)).toBe(false);
  });

  it("rechaza membresias vencidas y futuras", () => {
    expect(
      esVigente(membresia({ vigente_hasta: "2026-06-01" }), hoy)
    ).toBe(false);
    expect(
      esVigente(membresia({ vigente_desde: "2026-07-01" }), hoy)
    ).toBe(false);
  });
});

describe("effectivePermissionsForRoles", () => {
  it("combines active grants from every role and ignores inactive grants and permissions", () => {
    const roles: RolPermiso[] = [
      { rol_permiso_id: 1, rol_id: 3, permiso_id: 10, estado: "activo", fecha_creacion: "", fecha_modificacion: "" },
      { rol_permiso_id: 2, rol_id: 4, permiso_id: 11, estado: "activo", fecha_creacion: "", fecha_modificacion: "" },
      { rol_permiso_id: 3, rol_id: 4, permiso_id: 12, estado: "inactivo", fecha_creacion: "", fecha_modificacion: "" },
      { rol_permiso_id: 4, rol_id: 9, permiso_id: 13, estado: "activo", fecha_creacion: "", fecha_modificacion: "" },
    ];
    const permissions: Permiso[] = [
      { permiso_id: 10, nombre: "tickets:read", estado: "activo", fecha_creacion: "", fecha_modificacion: "" },
      { permiso_id: 11, nombre: "tickets:create", estado: "activo", fecha_creacion: "", fecha_modificacion: "" },
      { permiso_id: 12, nombre: "tickets:update", estado: "activo", fecha_creacion: "", fecha_modificacion: "" },
      { permiso_id: 13, nombre: "pagos:read", estado: "activo", fecha_creacion: "", fecha_modificacion: "" },
      { permiso_id: 14, nombre: "pagos:update", estado: "inactivo", fecha_creacion: "", fecha_modificacion: "" },
    ];

    expect(effectivePermissionsForRoles([3, 4], roles, permissions)).toEqual([
      "tickets:read",
      "tickets:create",
    ]);
  });
});
