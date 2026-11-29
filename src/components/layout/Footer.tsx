import Link from "next/link";

const locations = ["Futrono", "Lago Ranco", "Llifén", "Riñinahue", "Bahía Coique", "Nontuelá", "Calcurrupe", "Ilihue"];

export function Footer() {
  return <footer className="border-t border-[#E2E8F0] bg-[#F8FAFC]">
    <div className="mx-auto grid max-w-[1360px] gap-8 px-4 py-10 md:grid-cols-[1.2fr_1fr_1.5fr] md:px-8 xl:px-10">
      <div><Link href="/" className="font-semibold tracking-tight text-[#0F172A]">RancoConecta</Link><p className="mt-2 max-w-xs text-sm leading-6 text-[#475569]">Servicios y proveedores locales para conectar la cuenca del Lago Ranco.</p></div>
      <nav aria-label="Enlaces legales y para empresas" className="flex flex-col items-start gap-3 text-sm"><Link href="/empresas" className="text-[#475569] hover:text-[#15803D]">Empresas y verificación</Link><Link href="/terminos" className="text-[#475569] hover:text-[#15803D]">Términos</Link><Link href="/privacidad" className="text-[#475569] hover:text-[#15803D]">Privacidad</Link></nav>
      <div><h2 className="text-sm font-semibold text-[#0F172A]">En la cuenca del Ranco</h2><ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-[#475569]">{locations.map((location) => <li key={location}>{location}</li>)}</ul></div>
    </div>
    <div className="border-t border-[#E2E8F0] px-4 py-4 text-center text-xs text-[#475569]">© 2026 RancoConecta</div>
  </footer>;
}
