import { describe, expect, it } from "vitest";
import { formatDate, formatMoney } from "@/shared/utils/format";

describe("formatMoney (USD, Ecuador)", () => {
  it("formatea con dos decimales y separadores de miles (es-EC)", () => {
    // Ecuador usa "." de miles y "," decimal: $1.234,50
    expect(formatMoney(1234.5)).toBe("$1.234,50");
    expect(formatMoney(0)).toBe("$0,00");
  });

  it("no calcula ni redondea: solo presenta el valor recibido", () => {
    // 0.1 + 0.2 en float = 0.30000000000000004; el backend nunca debe
    // enviar esto, pero el formateo lo redondea solo a 2 decimales de
    // presentacion (no hay recalculo de dinero aqui).
    expect(formatMoney(0.1 + 0.2)).toBe("$0,30");
  });

  it("muestra guion para valores no finitos", () => {
    expect(formatMoney(Number.NaN)).toBe("—");
    expect(formatMoney(Number.POSITIVE_INFINITY)).toBe("—");
  });
});

describe("formatDate (America/Guayaquil)", () => {
  it("presenta fechas en locale es-EC con zona America/Guayaquil", () => {
    const result = formatDate("2026-01-15T12:00:00Z");
    expect(result).toContain("2026");
    expect(result).toContain("ene");
  });

  it("muestra guion para fechas ausentes o invalidas", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDate("")).toBe("—");
    expect(formatDate("no-es-fecha")).toBe("—");
  });
});
