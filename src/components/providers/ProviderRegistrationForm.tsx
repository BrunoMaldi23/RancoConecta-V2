"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Camera, CheckCircle2, ChevronLeft, FileText, MapPin, Store } from "lucide-react";
import { registerProviderAction } from "@/app/actions/providers";
import type { FormActionState } from "@/app/actions/providers";
import type { Database } from "@/types/database";

type Category = Database["public"]["Tables"]["categories"]["Row"];
type Location = Database["public"]["Tables"]["locations"]["Row"];

export function ProviderRegistrationForm({ categories, locations }: { categories: Category[]; locations: Location[] }) {
  const [state, action, pending] = useActionState<FormActionState, FormData>(registerProviderAction, {});
  const [selectedPhotos, setSelectedPhotos] = useState(0);
  return <main className="flex-1 px-4 py-8 md:px-8 md:py-12">
    <section className="mx-auto max-w-[760px]">
      <Link href="/" className="inline-flex items-center gap-1 text-sm font-medium text-[#475569] hover:text-[#15803D]"><ChevronLeft size={17} />Volver al catálogo</Link>
      <div className="mt-5 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_8px_28px_rgba(15,23,42,0.05)] md:p-8">
        <header className="mb-7"><div className="flex size-11 items-center justify-center rounded-full bg-[#DCFCE7] text-[#14532D]"><Store size={20} /></div><h1 className="mt-4 text-2xl font-semibold tracking-tight text-[#0F172A] md:text-[28px]">Registra tu negocio u oficio</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#475569]">Completa tu ficha para que personas y empresas de la cuenca puedan encontrar tus servicios.</p></header>
        {state.error && <p role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
        <form action={action} className="space-y-6">
          <section className="space-y-4"><h2 className="border-b border-[#E2E8F0] pb-2 text-sm font-semibold text-[#0F172A]">Información del negocio</h2>
            <label className="grid gap-1.5 text-sm font-medium text-[#0F172A]">Nombre comercial<input name="business_name" required minLength={2} maxLength={120} placeholder="Ej. Servicios Eléctricos del Ranco" className="rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 font-normal focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20" /></label>
            <div className="grid gap-4 sm:grid-cols-2"><label className="grid gap-1.5 text-sm font-medium">Categoría<select name="category_id" required defaultValue="" className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 font-normal focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20"><option value="" disabled>Selecciona una categoría</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><label className="grid gap-1.5 text-sm font-medium">Ubicación principal<select name="main_location_id" required defaultValue="" className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 font-normal focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20"><option value="" disabled>Selecciona una localidad</option>{locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label></div>
            <fieldset><legend className="mb-2 text-sm font-medium">Zonas de cobertura <span className="font-normal text-[#475569]">(puedes elegir varias)</span></legend><div className="grid grid-cols-2 gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:grid-cols-3">{locations.map((location) => <label key={location.id} className="flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-sm text-[#475569] hover:bg-white"><input type="checkbox" name="coverage_location_ids" value={location.id} className="size-4 shrink-0 accent-[#15803D]" /><span className="truncate">{location.name}</span></label>)}</div></fieldset>
            <div className="grid gap-4 sm:grid-cols-2"><label className="grid gap-1.5 text-sm font-medium">WhatsApp de contacto<input name="phone_whatsapp" type="tel" required autoComplete="tel" placeholder="+56 9 1234 5678" className="rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 font-normal focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20" /></label><label className="grid gap-1.5 text-sm font-medium">Años de experiencia<input name="years_experience" type="number" min="0" max="80" defaultValue="0" required className="rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 font-normal focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20" /></label></div>
            <label className="grid gap-1.5 text-sm font-medium">Descripción<textarea name="description" minLength={20} maxLength={2000} rows={4} required placeholder="Describe tus servicios, experiencia y el tipo de trabajos que realizas…" className="resize-y rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 font-normal leading-6 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20" /></label>
            <label className="grid gap-1.5 text-sm font-medium">RUT de empresa <span className="font-normal text-[#475569]">(opcional)</span><input name="rut_company" maxLength={20} placeholder="76.123.456-7" className="rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 font-normal focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20" /></label>
            <label className="flex items-start gap-2.5 rounded-lg border border-[#E2E8F0] p-3.5 text-sm text-[#0F172A]"><input name="emits_invoice" type="checkbox" className="mt-0.5 size-4 accent-[#15803D]" /><span className="flex items-center gap-2"><FileText size={17} className="text-[#475569]" />Emite factura</span></label>
          </section>
          <section className="space-y-3"><div><h2 className="text-sm font-semibold text-[#0F172A]">Fotos de tus trabajos</h2><p className="mt-1 text-sm leading-5 text-[#475569]">Hasta 5 imágenes JPG, PNG o WebP, máximo 8 MB cada una. La primera será la portada.</p></div><label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-5 py-7 text-center hover:border-[#15803D]"><Camera size={22} className="text-[#15803D]" /><span className="mt-2 text-sm font-semibold text-[#0F172A]">Seleccionar fotos</span><span className="mt-1 text-xs text-[#475569]">{selectedPhotos ? `${selectedPhotos} seleccionada${selectedPhotos === 1 ? "" : "s"}` : "También puedes continuar sin fotos"}</span><input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(event) => setSelectedPhotos(Math.min(event.target.files?.length ?? 0, 5))} /></label></section>
          <p className="text-xs leading-5 text-[#475569]"><MapPin size={13} className="mr-1 inline" />Tu ficha se publicará para la cuenca del Lago Ranco. La verificación de identidad o empresa puede realizarse más adelante.</p>
          <button disabled={pending} className="w-full rounded-lg bg-[#15803D] py-3 font-semibold text-white hover:bg-[#166534] disabled:cursor-wait disabled:opacity-60">{pending ? "Creando ficha…" : "Crear ficha del negocio"}</button>
        </form>
        {state.message && <p role="status" className="mt-4 flex items-center gap-2 text-sm text-[#14532D]"><CheckCircle2 size={17} />{state.message}</p>}
      </div>
    </section>
  </main>;
}
