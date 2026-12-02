import { Suspense, type ReactNode } from "react";
import { Footer } from "@/components/layout/Footer";
import { NavbarData } from "@/components/layout/NavbarData";

export function SiteShell({ children }: { children: ReactNode }) {
  return <div className="flex min-h-dvh flex-col">
    <Suspense fallback={<div className="h-16 shrink-0 border-b border-[#E2E8F0] bg-white md:h-20" aria-label="Cargando navegación" />}><NavbarData /></Suspense>
    <div className="flex min-w-0 flex-1 flex-col [&>main]:min-w-0 [&>main]:flex-1">{children}</div>
    <Footer />
  </div>;
}
