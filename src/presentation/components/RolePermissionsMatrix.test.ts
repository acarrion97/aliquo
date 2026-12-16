import { describe, expect, it } from "vitest";
import { buildPermissionMatrix } from "@/presentation/components/RolePermissionsMatrix";

describe("buildPermissionMatrix", () => {
  it("maps active grants to screen actions and ignores inactive or malformed catalog entries", () => {
    const matrix = buildPermissionMatrix(
      [
        { permiso_id: 1, nombre: "tickets:read", estado: "activo" },
        { permiso_id: 2, nombre: "tickets:update", estado: "activo" },
        { permiso_id: 3, nombre: "tickets:delete", estado: "inactivo" },
        { permiso_id: 4, nombre: "tickets:approve", estado: "activo" },
        { permiso_id: 5, nombre: "legacy permission", estado: "activo" },
      ],
      [
        { rol_permiso_id: 11, rol_id: 7, permiso_id: 1, estado: "activo" },
        { rol_permiso_id: 12, rol_id: 7, permiso_id: 2, estado: "inactivo" },
        { rol_permiso_id: 13, rol_id: 8, permiso_id: 2, estado: "activo" },
      ],
      7
    );

    expect(matrix).toEqual([
      { id: 1, screen: "tickets", action: "read", enabled: true },
      { id: 2, screen: "tickets", action: "update", enabled: false },
    ]);
  });
});
