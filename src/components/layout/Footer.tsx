import Link from "next/link";
import { BrandLogo } from "@/components/layout/BrandLogo";

const locations = ["Futrono", "Lago Ranco", "Llifén", "Riñinahue", "Bahía Coique", "Nontuelá", "Calcurrupe", "Ilihue"];

export function Footer() {
  return <footer className="shrink-0 border-t border-[#E2E8F0] bg-[#F8FAFC]">
    <div className="mx-auto grid min-w-0 max-w-[1360px] gap-8 px-4 py-10 md:grid-cols-[1.2fr_1fr_1.5fr] md:px-8 xl:px-10">
      <div className="min-w-0"><BrandLogo className="mb-2" /><p className="max-w-xs text-sm leading-6 text-[#475569]">Servicios y proveedores locales para conectar la cuenca del Lago Ranco.</p></div>
      <nav aria-label="Enlaces legales y para empresas" className="flex min-w-0 flex-col items-start gap-3 text-sm"><Link href="/empresas" className="text-[#475569] hover:text-[#15803D]">Empresas y verificación</Link><Link href="/terminos" className="text-[#475569] hover:text-[#15803D]">Términos</Link><Link href="/privacidad" className="text-[#475569] hover:text-[#15803D]">Privacidad</Link></nav>
      <div className="min-w-0"><h2 className="text-sm font-semibold text-[#0F172A]">En la cuenca del Ranco</h2><ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-[#475569]">{locations.map((location) => <li key={location} className="whitespace-nowrap">{location}</li>)}</ul></div>
    </div>
    <div className="border-t border-[#E2E8F0] px-4 py-4 text-center text-xs text-[#475569]">© 2026 RancoConecta</div>
  </footer>;
}
