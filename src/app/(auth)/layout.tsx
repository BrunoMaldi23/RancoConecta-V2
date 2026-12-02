import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <div className="flex min-h-dvh flex-col bg-white">
    <header className="w-full shrink-0 border-b border-slate-200/80 bg-white">
      <div className="mx-auto flex w-full max-w-[1240px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <BrandLogo priority />
        <Link href="/" className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-2 text-sm font-medium text-[#475569] hover:text-[#15803D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]"><ArrowLeft size={16} aria-hidden="true" /> Volver al inicio</Link>
      </div>
    </header>
    <main className="flex min-w-0 flex-1 flex-col">{children}</main>
    <footer className="shrink-0 border-t border-[#E2E8F0] bg-white">
      <div className="mx-auto flex w-full max-w-[1240px] flex-col items-center justify-between gap-3 px-4 py-3 text-xs text-[#64748B] sm:flex-row sm:px-6 lg:px-8">
        <span>© 2026 RancoConecta</span>
        <nav aria-label="Enlaces de pie de página" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <Link href="/terminos" className="hover:text-[#15803D]">Términos</Link>
          <Link href="/privacidad" className="hover:text-[#15803D]">Privacidad</Link>
          <Link href="/empresas" className="hover:text-[#15803D]">Empresas</Link>
        </nav>
      </div>
    </footer>
  </div>;
}
