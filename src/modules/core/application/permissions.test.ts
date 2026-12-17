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
    expect(normalizeRoleName("Superadmin ALIQUO")).toBe("superadmin");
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
  it("el guardia solo ve garita y bitacora de Access; nunca el resto", () => {
    // Fuera de Access no ve nada, y dentro solo las 3 pantallas de garita:
    // ni visitantes, ni cupos, ni dispositivos, ni nada financiero.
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
      "visitantes", "invitaciones", "credenciales-qr", "cupos-invitaciones",
      "movimientos-cupos", "dispositivos-acceso", "guardias-puntos-acceso",
      "media-acceso", "auditorias-eventos",
      "plantillas-notificacion", "notificaciones",
      "deliveries-notificaciones", "consentimientos-notificaciones",
    ];
    for (const slug of screens) {
      expect(canAccessEntity(slug, "guardia")).toBe(false);
    }

    const secciones = visibleSections("guardia");
    expect(secciones.map((s) => s.labelKey)).toEqual(["sectionAliquoAccess"]);
    expect(secciones[0].slugs).toEqual([
      "puntos-acceso",
      "sesiones-dispositivos",
      "eventos-de-acceso",
    ]);
  });

  it("tesoreria recibe Cobranzas (M03/M04) y Comunicaciones (M07); directiva sigue sin CRUD hasta M05", () => {
    const secciones = visibleSections("tesoreria");
    expect(secciones.map((s) => s.labelKey)).toEqual([
      "sectionCobranzas",
      "sectionComunicaciones",
    ]);
    expect(secciones[0].slugs).toHaveLength(7);
    expect(secciones[1].slugs).toEqual([
      "plantillas-notificacion",
      "notificaciones",
      "consentimientos-notificaciones",
    ]);
    const ids = availableModules("tesoreria").map((m) => m.id);
    expect(ids).toContain("M03");
    expect(ids).toContain("M04");
    expect(ids).toContain("M07");
    expect(ids).not.toContain("M05");
    expect(visibleSections("directiva")).toEqual([]);
    expect(availableModules("directiva")).toEqual([]);
  });

  it("el superadmin gestiona SaaS y soporte tecnico, no datos rutinarios de clientes", () => {
    expect(canAccessEntity("empresas", "superadmin")).toBe(true);
    expect(canAccessEntity("comunidades", "superadmin")).toBe(false);
    expect(canAccessEntity("suscripciones", "superadmin")).toBe(true);
    expect(canAccessEntity("planes-suscripcion", "superadmin")).toBe(true);
    expect(canAccessEntity("facturas-suscripcion", "superadmin")).toBe(true);
    expect(canAccessEntity("dispositivos-acceso", "superadmin")).toBe(true);
    expect(canAccessEntity("visitantes", "superadmin")).toBe(false);
    expect(canAccessEntity("invitaciones", "superadmin")).toBe(false);
    expect(canAccessEntity("eventos-de-acceso", "superadmin")).toBe(false);
    expect(canAccessEntity("cargos", "superadmin")).toBe(false);
    expect(canAccessEntity("pagos", "superadmin")).toBe(false);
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
    // Documentos y soporte (M08/M09) si es de su comunidad.
    expect(canAccessEntity("documentos", "administrador")).toBe(true);
    expect(canAccessEntity("tickets", "administrador")).toBe(true);
    // El guardia solo opera la garita: nunca expediente ni tickets.
    expect(canAccessEntity("documentos", "guardia")).toBe(false);
    expect(canAccessEntity("tickets", "guardia")).toBe(false);
  });

  it("un rol desconocido no ve nada", () => {
    expect(visibleSections("desconocido")).toEqual([]);
    expect(canAccessEntity("comunidades", "desconocido")).toBe(false);
  });

  it("muestra la gestion unificada de roles y oculta el catalogo de permisos del menu", () => {
    const platform = visibleSections("administrador").find(
      (section) => section.labelKey === "sectionPlataforma"
    );
    expect(platform?.slugs).toContain("roles");
    expect(platform?.slugs).not.toContain("permisos");
  });

  it("propietario e inquilino reciben solo su portal, invitaciones y soporte", () => {
    for (const role of ["propietario", "inquilino"] as RoleCode[]) {
      expect(canAccessEntity("invitaciones", role)).toBe(true);
      expect(canAccessEntity("credenciales-qr", role)).toBe(true);
      expect(canAccessEntity("documentos", role)).toBe(true);
      expect(canAccessEntity("tickets", role)).toBe(true);
      expect(canAccessEntity("pagos", role)).toBe(true);
      expect(canAccessEntity("cargos", role)).toBe(true);
      expect(canAccessEntity("eventos-de-acceso", role)).toBe(false);

      const slugs = visibleSections(role).flatMap((section) => section.slugs);
      expect(new Set(slugs).size).toBe(slugs.length);
    }
  });

  it("los modulos pendientes no aparecen como disponibles", () => {
    // M05 y A04 siguen sin pantallas.
    for (const role of ["administrador", "tesoreria", "directiva", "guardia"] as RoleCode[]) {
      const ids = availableModules(role).map((m) => m.id);
      expect(ids).not.toContain("M05");
      expect(ids).not.toContain("A04");
    }
    // A03 (bitacora de auditoria) ya tiene pantalla: solo puede abrirla el
    // administrador, asi que el modulo queda disponible unicamente para el.
    expect(availableModules("administrador").map((m) => m.id)).toContain("A03");
    for (const role of ["tesoreria", "directiva", "guardia"] as RoleCode[]) {
      expect(availableModules(role).map((m) => m.id)).not.toContain("A03");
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
    // A01/A02 (Access): solo quien puede abrir una de sus pantallas.
    for (const role of ["tesoreria", "directiva", "guardia"] as RoleCode[]) {
      expect(availableModules(role).map((m) => m.id)).not.toContain("A01");
    }
    for (const role of ["propietario", "inquilino"] as RoleCode[]) {
      expect(availableModules(role).map((m) => m.id)).toContain("A01");
    }
    expect(availableModules("guardia").map((m) => m.id)).toContain("A02");
  });

  it("administrador y superadmin gestionan ALIQUO Access (A01/A02)", () => {
    const access = [
      "visitantes", "invitaciones", "credenciales-qr", "cupos-invitaciones",
      "movimientos-cupos", "puntos-acceso", "dispositivos-acceso",
      "guardias-puntos-acceso", "sesiones-dispositivos",
      "eventos-de-acceso", "media-acceso",
    ];
    for (const slug of access) {
      expect(canAccessEntity(slug, "administrador")).toBe(true);
    }
    for (const slug of [
      "puntos-acceso",
      "dispositivos-acceso",
      "guardias-puntos-acceso",
      "sesiones-dispositivos",
    ]) {
      expect(canAccessEntity(slug, "superadmin")).toBe(true);
    }
    for (const slug of [
      "visitantes",
      "invitaciones",
      "credenciales-qr",
      "eventos-de-acceso",
      "media-acceso",
    ]) {
      expect(canAccessEntity(slug, "superadmin")).toBe(false);
    }
    for (const role of ["administrador", "superadmin"] as RoleCode[]) {
      const ids = availableModules(role).map((m) => m.id);
      expect(ids).toContain("A02");
    }
    expect(availableModules("administrador").map((m) => m.id)).toContain("A01");
    expect(availableModules("superadmin").map((m) => m.id)).not.toContain("A01");
    // Tesoreria y directiva quedan fuera del dominio Access.
    expect(canAccessEntity("visitantes", "tesoreria")).toBe(false);
    expect(canAccessEntity("eventos-de-acceso", "directiva")).toBe(false);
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

  it("administrador y superadmin gestionan Documentos y soporte (M08/M09)", () => {
    const soporte = [
      "documentos", "adjuntos", "permisos-documentos",
      "tickets", "tickets-eventos", "adjuntos-tickets",
    ];
    for (const slug of soporte) {
      expect(canAccessEntity(slug, "administrador")).toBe(true);
      expect(canAccessEntity(slug, "superadmin")).toBe(false);
    }
    // M08/M09 entran en la audiencia del administrador (seccion 04/05); el
    // superadmin abre las pantallas pero su catalogo de modulos es SaaS.
    const adminModules = availableModules("administrador").map((m) => m.id);
    expect(adminModules).toContain("M08");
    expect(adminModules).toContain("M09");
    // Soporte operativo: propietarios e inquilinos ven expediente y tickets.
    for (const role of ["tesoreria", "directiva", "guardia"] as RoleCode[]) {
      for (const slug of soporte) expect(canAccessEntity(slug, role)).toBe(false);
      expect(availableModules(role).map((m) => m.id)).not.toContain("M08");
    }
    for (const role of ["propietario", "inquilino"] as RoleCode[]) {
      expect(canAccessEntity("documentos", role)).toBe(true);
      expect(canAccessEntity("tickets", role)).toBe(true);
      expect(availableModules(role).map((m) => m.id)).toContain("M08");
      expect(availableModules(role).map((m) => m.id)).toContain("M09");
    }
  });

  it("la bitacora de auditoria (A03) es de administrador y superadmin", () => {
    expect(canAccessEntity("auditorias-eventos", "administrador")).toBe(true);
    expect(canAccessEntity("auditorias-eventos", "superadmin")).toBe(true);
    // Seccion 04: sin acceso para perfiles que no administran la comunidad.
    for (const role of [
      "tesoreria",
      "directiva",
      "guardia",
      "propietario",
      "inquilino",
      "desconocido",
    ] as RoleCode[]) {
      expect(canAccessEntity("auditorias-eventos", role)).toBe(false);
      expect(visibleSections(role).map((s) => s.labelKey)).not.toContain(
        "sectionAuditoria"
      );
    }
    expect(visibleSections("administrador").map((s) => s.labelKey)).toContain(
      "sectionAuditoria"
    );
    // El guardia sigue viendo solo su garita: la bitacora expone cambios de
    // rol y configuracion que el perfil no debe consultar.
    expect(visibleSections("guardia").map((s) => s.labelKey)).toEqual([
      "sectionAliquoAccess",
    ]);
  });

  it("comunicaciones (M07) es de administrador y tesoreria", () => {
    const comunicaciones = [
      "plantillas-notificacion",
      "notificaciones",
      "deliveries-notificaciones",
      "consentimientos-notificaciones",
    ];
    for (const role of ["administrador", "tesoreria"] as RoleCode[]) {
      for (const slug of comunicaciones) {
        expect(canAccessEntity(slug, role)).toBe(true);
      }
      expect(visibleSections(role).map((s) => s.labelKey)).toContain(
        "sectionComunicaciones"
      );
      expect(availableModules(role).map((m) => m.id)).toContain("M07");
    }
    // Seccion 04: sin acceso para perfiles que no administran la comunidad
    // ni la cartera (directiva es solo lectura; guardia y residentes no).
    for (const role of [
      "directiva",
      "superadmin",
      "guardia",
      "propietario",
      "inquilino",
      "desconocido",
    ] as RoleCode[]) {
      for (const slug of comunicaciones) {
        expect(canAccessEntity(slug, role)).toBe(false);
      }
      expect(visibleSections(role).map((s) => s.labelKey)).not.toContain(
        "sectionComunicaciones"
      );
      expect(availableModules(role).map((m) => m.id)).not.toContain("M07");
    }
    // La bitacora (A03) sigue sin abrirse a tesoreria: son pantallas
    // distintas dentro del mismo dominio 06.
    expect(canAccessEntity("auditorias-eventos", "tesoreria")).toBe(false);
  });

  it("cuando hay permisos de membresia, la pantalla y sus acciones usan el catalogo RBAC", () => {
    const granted = ["invitaciones:read", "invitaciones:create"];
    expect(canAccessEntity("invitaciones", "inquilino", granted)).toBe(true);
    expect(canAccessEntity("pagos", "inquilino", granted)).toBe(false);
    expect(canAccessEntity("invitaciones", "inquilino", granted, "create")).toBe(true);
    expect(canAccessEntity("invitaciones", "inquilino", granted, "delete")).toBe(false);
    expect(visibleSections("inquilino", granted).flatMap((s) => s.slugs)).toEqual([
      "invitaciones",
    ]);
  });
});
