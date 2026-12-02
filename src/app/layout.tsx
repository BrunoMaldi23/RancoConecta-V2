import type { Metadata } from "next";
import { Suspense } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Footer } from "@/components/layout/Footer";
import { NavbarData } from "@/components/layout/NavbarData";
import { getSiteOrigin } from "@/lib/site-origin";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "RancoConecta | Servicios y proveedores de la cuenca",
  description: "Encuentra comercios, oficios y servicios locales en la cuenca del Lago Ranco.",
  metadataBase: new URL(getSiteOrigin()),
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", sizes: "96x96", type: "image/png" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: "es_CL",
    siteName: "RancoConecta",
    title: "RancoConecta | Servicios y proveedores de la cuenca",
    description: "Encuentra comercios, oficios y servicios locales en la cuenca del Lago Ranco.",
    images: [{ url: "/brand/logo-rancoconecta.png", width: 1024, height: 768, alt: "RancoConecta" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "RancoConecta",
    description: "Servicios y proveedores de la cuenca del Lago Ranco.",
    images: [{ url: "/brand/logo-rancoconecta.png", alt: "RancoConecta" }],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" data-scroll-behavior="smooth" className={`${jakarta.variable} min-h-full antialiased`}>
      <body className="flex min-h-dvh flex-col overflow-x-clip">
        <Suspense fallback={<div className="h-16 border-b border-[#E2E8F0] bg-white md:h-20" aria-label="Cargando navegación" />}><NavbarData /></Suspense>
        <div className="flex min-w-0 flex-1 flex-col [&>main]:min-w-0 [&>main]:flex-1">
          {children}
        </div>
        <Footer />
      </body>
    </html>
  );
}
