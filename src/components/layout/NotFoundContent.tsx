import Link from "next/link";
import { ArrowLeft, BriefcaseBusiness, SearchX } from "lucide-react";

export function NotFoundContent() {
  return <main className="flex min-w-0 flex-1 items-center justify-center px-4 py-12 sm:px-6 sm:py-16">
    <section className="w-full max-w-2xl rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-9">
      <div className="flex size-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800"><SearchX size={23} strokeWidth={1.8} aria-hidden="true" /></div>
      <p className="mt-6 text-sm font-semibold text-emerald-800">RancoConecta</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Esta página no está disponible</h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
        No encontramos la dirección que abriste. Si acabas de registrar un negocio, primero revisaremos la ficha; mientras esté pendiente, todavía no se muestra en el catálogo.
      </p>
      <div className="mt-7 flex flex-col gap-3 sm:flex-row">
        <Link href="/" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#166534] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] focus-visible:ring-offset-2"><ArrowLeft size={16} aria-hidden="true" />Volver al catálogo</Link>
        <Link href="/panel" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] focus-visible:ring-offset-2"><BriefcaseBusiness size={16} aria-hidden="true" />Revisar mi ficha</Link>
      </div>
    </section>
  </main>;
}
