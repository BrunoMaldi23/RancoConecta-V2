import type { Metadata } from "next";
import { Suspense } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Footer } from "@/components/layout/Footer";
import { NavbarData } from "@/components/layout/NavbarData";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "RancoConecta | Servicios y proveedores de la cuenca",
  description: "Encuentra comercios, oficios y servicios locales en la cuenca del Lago Ranco.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" data-scroll-behavior="smooth" className={`${jakarta.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Suspense fallback={<div className="h-16 border-b border-[#E2E8F0] bg-white md:h-20" aria-label="Cargando navegación" />}><NavbarData /></Suspense>
        {children}
        <Footer />
      </body>
    </html>
  );
}
