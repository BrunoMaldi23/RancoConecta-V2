import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, BriefcaseBusiness, MapPin, MessageCircle, ReceiptText, ShieldCheck } from "lucide-react";
import { DataUnavailable, Notice, WorkspaceFrame } from "@/components/workspace/WorkspaceUI";
import { PublicPlanCatalog } from "@/components/workspace/PublicPlanCatalog";
import { createClient } from "@/lib/supabase/server";

const verificationSteps = [
  { title: "Identidad y actividad", body: "Revisamos la información comercial que entrega cada proveedor antes de asignar el sello de verificación." },
  { title: "Cobertura y trabajos", body: "La ficha identifica las comunas de atención y permite mostrar fotografías reales del portafolio." },
  { title: "Seguimiento", body: "Las empresas pueden enviar una solicitud de cotización y continuar la conversación directamente con el proveedor." },
];

async function PlanCatalogSection() {
  const supabase = await createClient();
  const [{ data: plans, error }, { data: { user } }] = await Promise.all([
    supabase.from("subscription_plans").select("*").eq("is_active", true).order("sort_order"),
    supabase.auth.getUser(),
  ]);
  const { data: provider } = user
    ? await supabase.from("providers").select("id").eq("owner_id", user.id).maybeSingle()
    : { data: null };
  const destination = provider ? "/panel/planes" : "/registro-proveedor";

  return error ? <div className="mx-auto max-w-[1220px] border-t border-[#E2E8F0] py-12"><DataUnavailable>No pudimos cargar los planes. Inténtalo nuevamente más tarde.</DataUnavailable></div>
    : !plans?.length ? <div className="mx-auto max-w-[1220px] border-t border-[#E2E8F0] py-12"><Notice tone="warning">No hay planes activos publicados en este momento.</Notice></div>
      : <PublicPlanCatalog plans={plans} destination={destination} />;
}

function PlanCatalogFallback() {
  return <section aria-hidden="true" className="mx-auto max-w-[1220px] animate-pulse border-t border-[#E2E8F0] py-12"><div className="h-8 w-64 rounded bg-[#F1F5F9]" /><div className="mt-6 grid gap-4 md:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-64 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]" />)}</div></section>;
}

export default function BusinessInformationPage() {
  return <WorkspaceFrame width="max-w-none" >
    <section className="-mx-4 -mt-8 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-12 md:-mx-8 md:-mt-10 md:px-8 md:py-16 xl:-mx-10">
      <div className="mx-auto grid w-full max-w-[1220px] grid-cols-1 items-center gap-8 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <p className="text-sm font-semibold text-[#15803D]">Empresas mandantes</p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-[#0F172A] md:text-[44px]">Proveedores locales para obras y servicios en la cuenca</h1>
          <p className="mt-5 text-base leading-7 text-[#475569]">Encuentra comercios, oficios y empresas de Futrono, Lago Ranco, Llifén y sectores cercanos. Revisa su cobertura, consulta por facturación y solicita una cotización B2B.</p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link href="/?invoice=true" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#15803D] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#166534]">Explorar proveedores <ArrowRight size={17} /></Link>
            <Link href="/registro-proveedor" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800">Publicar mi negocio</Link>
          </div>
        </div>
        <aside className="w-full min-w-0 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-5" aria-label="Ventajas del directorio">
          <h2 className="text-base font-semibold text-[#0F172A]">Información clara para decidir</h2>
          <p className="mt-1 text-sm leading-5 text-[#475569]">Encuentra opciones locales con datos útiles desde el primer contacto.</p>
          <ul className="mt-5 space-y-4">
            {[
              [MapPin, "Cobertura local", "Comunas y sectores de atención visibles, con información sobre emisión de factura."],
              [ShieldCheck, "Fichas revisadas", "El sello identifica negocios cuya información fue revisada por RancoConecta."],
              [MessageCircle, "Contacto directo", "Escribe por WhatsApp o envía una solicitud de cotización B2B."],
            ].map(([Icon, title, body]) => {
              const ItemIcon = Icon as typeof BadgeCheck;
              return <li key={String(title)} className="flex min-w-0 gap-3">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><ItemIcon size={17} strokeWidth={1.8} /></span>
                <div className="min-w-0"><h3 className="text-sm font-semibold text-slate-800">{title as string}</h3><p className="mt-0.5 text-sm leading-5 text-slate-600">{body as string}</p></div>
              </li>;
            })}
          </ul>
        </aside>
      </div>
    </section>
    <section id="verificacion" className="mx-auto max-w-[1220px] space-y-8 py-12 md:py-16"><div className="max-w-2xl"><h2 className="text-2xl font-semibold text-[#0F172A] md:text-[28px]">Cómo funciona la verificación</h2><p className="mt-3 text-sm leading-6 text-[#475569]">El sello identifica fichas revisadas por RancoConecta. No constituye una garantía de solvencia, calidad futura ni cumplimiento contractual.</p></div><div className="grid gap-4 md:grid-cols-3">{verificationSteps.map((step, index) => <article key={step.title} className="border-t-2 border-[#15803D] bg-white py-5"><span className="text-sm font-semibold text-[#15803D]">Paso {index + 1}</span><h3 className="mt-3 font-semibold text-[#0F172A]">{step.title}</h3><p className="mt-2 text-sm leading-6 text-[#475569]">{step.body}</p></article>)}</div></section>
    <section className="mx-auto grid max-w-[1220px] gap-4 border-t border-[#E2E8F0] py-12 md:grid-cols-3 md:py-14">{[[BriefcaseBusiness, "Cobertura visible", "Filtra proveedores por categoría y comuna."], [ReceiptText, "Emisión de factura", "Consulta la ficha para saber si el proveedor declara emitir factura."], [ShieldCheck, "Identidad revisada", "El sello de verificación identifica el estado aprobado por el equipo de RancoConecta."]].map(([Icon, title, body]) => { const Component = Icon as typeof BadgeCheck; return <article key={String(title)} className="flex gap-3 rounded-xl border border-slate-200/70 bg-[#F8FAFC] p-5"><Component size={20} className="mt-0.5 shrink-0 text-[#15803D]" /><div><h3 className="font-semibold text-[#0F172A]">{title as string}</h3><p className="mt-1 text-sm leading-6 text-[#475569]">{body as string}</p></div></article>; })}</section>
    <Suspense fallback={<PlanCatalogFallback />}><PlanCatalogSection /></Suspense>
    <section className="mx-auto max-w-[1220px] border-t border-[#E2E8F0] py-12"><div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-6 md:flex-row md:items-center md:p-8"><div><h2 className="text-xl font-semibold text-[#0F172A]">¿Ofreces un servicio en el Ranco?</h2><p className="mt-2 text-sm leading-6 text-[#475569]">Crea una ficha y comparte las comunas donde trabajas.</p></div><Link href="/registro-proveedor" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#166534]">Registrar negocio <ArrowRight size={16} /></Link></div></section>
  </WorkspaceFrame>;
}
