import type { Metadata } from "next";
import { Geist, Geist_Mono, DM_Sans } from "next/font/google";
import "./globals.css";
import "./fonts.css";
import MetaPixel from "./MetaPixel";
import GoogleTagManager from "./GoogleTagManager";
import { Analytics } from "@vercel/analytics/next";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Newake (títulos, vía fonts.css) + DM Sans (copy) — usadas por la
// landing principal (antes /landing-2, ahora /).
const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  title: "Omni Reports · Inteligencia Competitiva con IA",
  description: "Reportes de inteligencia competitiva automatizados con IA para PYMES en México y LATAM.",
  // Verificación del dominio en Meta Business (<meta name="facebook-domain-verification">).
  other: { "facebook-domain-verification": "a1979u258hgyrkjxfcnb1c0er5uwem" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${dmSans.variable} h-full antialiased`}
    >
      <head>
        {/* Plus Jakarta Sans: la tipografía del dashboard, la cuenta, el checkout y los módulos. Estas pantallas la piden
            por nombre ("Plus Jakarta Sans") y hasta ahora no se cargaba en ningún lado, así que los clientes veían la
            fuente del sistema. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&family=Inter+Tight:wght@500;600;700&display=swap" />
      </head>
      <body className="min-h-full flex flex-col">
        <GoogleTagManager />
        {children}
        <MetaPixel />
        <Analytics />
      </body>
    </html>
  );
}
