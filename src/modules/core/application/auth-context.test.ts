import { describe, expect, it } from "vitest";
import { esVigente } from "@/modules/core/application/auth-context";
import type { Membresia } from "@/lib/types";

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
