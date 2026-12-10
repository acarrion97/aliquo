import type { Metadata, Viewport } from "next";
import { Manrope, Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/composition/providers";
import { RegisterSW } from "@/components/RegisterSW";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ALIQUO — Gestion residencial",
  description: "Plataforma de gestion de comunidades residenciales ALIQUO",
  icons: {
    icon: [{ url: "/aliquo-icon.png", type: "image/png", sizes: "512x512" }],
  },
  appleWebApp: { capable: true, title: "ALIQUO", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#053E34",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className={manrope.variable + " " + inter.variable}>
      <body className="min-h-dvh antialiased">
        <Providers>{children}</Providers>
        <RegisterSW />
      </body>
    </html>
  );
}
