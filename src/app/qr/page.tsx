import { QRPassClient } from "@/components/QRPassClient";

/**
 * Ruta publica: puede bloquear en el servidor (lee el token de la URL y el
 * shell monta AuthProvider), por lo que se opta de la validacion instantanea.
 */
export const instant = false;

/**
 * Página pública del pase QR (Documento Maestro v2.0, secciones 08.A y 12).
 *
 * El residente genera el QR desde su portal y lo comparte por WhatsApp: el
 * invitado abre este enlace en el navegador, sin instalar ninguna aplicación,
 * y el personal de garita ve el resultado del pase. No exige sesión.
 */
export const metadata = {
  title: "ALIQUO · Pase de acceso",
  description: "Pase de acceso compartido por el residente",
};

type Search = { [key: string]: string | string[] | undefined };

function first(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

export default async function QRPassPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const query = await searchParams;
  return <QRPassClient token={first(query.token)} />;
}
