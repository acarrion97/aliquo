import { useSearchParams } from "react-router-dom";
import { QRPassClient } from "@/presentation/components/QRPassClient";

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

export default function QRPassView() {
  const [searchParams] = useSearchParams();
  return <QRPassClient token={searchParams.get("token") ?? ""} />;
}
