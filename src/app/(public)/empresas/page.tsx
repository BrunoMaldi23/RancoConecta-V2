import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, BriefcaseBusiness, CheckCircle2, MapPin, MessageCircle, ReceiptText, ShieldCheck } from "lucide-react";
import { DataUnavailable, Notice, WorkspaceFrame } from "@/components/workspace/WorkspaceUI";
import { createClient } from "@/lib/supabase/server";
import { formatPlanPrice, planFeatures } from "@/lib/plans";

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

  return <section id="planes" className="mx-auto max-w-[1220px] border-t border-[#E2E8F0] py-12 md:py-16">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-2xl font-semibold text-[#0F172A]">Planes para proveedores</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-[#475569]">La membresía es opcional. Compara los beneficios configurados para cada plan y elige cuando te haga sentido.</p></div><Link href={destination} className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#CBD5E1] px-4 py-2 text-sm font-semibold text-[#0F172A] transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800">{provider ? "Gestionar membresía" : "Publicar mi negocio"}<ArrowRight size={16} className="ml-2" /></Link></div>
    {error ? <div className="mt-6"><DataUnavailable>No pudimos cargar los planes. Inténtalo nuevamente más tarde.</DataUnavailable></div> : !plans?.length ? <div className="mt-6"><Notice tone="warning">No hay planes activos publicados en este momento.</Notice></div> : <div className="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{plans.map((plan) => {
      const features = planFeatures(plan.features);
      return <article key={plan.id} className={`relative flex min-w-0 flex-col rounded-2xl border bg-white p-5 shadow-sm ${plan.is_featured ? "border-emerald-600 ring-1 ring-emerald-600/20" : "border-[#E2E8F0]"}`}>
        {plan.badge_text && <span className="mb-3 inline-flex w-fit rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">{plan.badge_text}</span>}
        <h3 className="text-lg font-semibold text-[#0F172A]">{plan.name}</h3>
        <p className="mt-1 text-sm leading-6 text-[#475569]">{plan.tagline}</p>
        <p className="mt-5 flex flex-wrap items-baseline gap-x-1.5 text-2xl font-semibold tabular-nums text-[#0F172A]">{formatPlanPrice(plan.price_clp)}{plan.price_clp > 0 && <span className="text-sm font-medium text-[#475569]">/ {plan.billing_period_label}</span>}</p>
        {plan.duration_days > 0 && <p className="mt-1 text-xs text-[#64748B]">Vigencia de {plan.duration_days} días</p>}
        {features.length > 0 && <div className="mt-5 flex-1 border-t border-[#E2E8F0] pt-4"><p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Beneficios incluidos</p><ul className="space-y-2.5">{features.map((feature, index) => <li key={`${plan.id}-${index}`} className="flex gap-2.5 text-sm leading-5 text-[#475569]"><CheckCircle2 size={17} className="mt-0.5 shrink-0 text-[#15803D]" /><span>{feature}</span></li>)}</ul></div>}
        <Link href={destination} className={`mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${plan.is_featured ? "bg-[#15803D] text-white hover:bg-[#166534]" : "border border-[#CBD5E1] text-[#0F172A] hover:bg-[#F8FAFC]"}`}>{plan.price_clp === 0 ? "Comenzar gratis" : "Elegir plan"}<ArrowRight size={16} /></Link>
      </article>;
    })}</div>}
  </section>;
}

function PlanCatalogFallback() {
  return <section aria-hidden="true" className="mx-auto max-w-[1220px] animate-pulse border-t border-[#E2E8F0] py-12"><div className="h-8 w-64 rounded bg-[#F1F5F9]" /><div className="mt-6 grid gap-4 md:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-64 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]" />)}</div></section>;
}

export default function BusinessInformationPage() {
  return <WorkspaceFrame width="max-w-none" >
    <section className="-mx-4 -mt-8 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-12 md:-mx-8 md:-mt-10 md:px-8 md:py-16 xl:-mx-10"><div className="mx-auto grid max-w-[1220px] items-center gap-8 lg:grid-cols-12 lg:gap-10"><div className="min-w-0 lg:col-span-7"><p className="text-sm font-semibold text-[#15803D]">Empresas mandantes</p><h1 className="mt-3 max-w-3xl text-3xl font-semibold leading-tight tracking-tight text-[#0F172A] md:text-[44px]">Proveedores locales para obras y servicios en la cuenca</h1><p className="mt-5 max-w-2xl text-base leading-7 text-[#475569]">Encuentra comercios, oficios y empresas de Futrono, Lago Ranco, Llifén y sectores cercanos. Revisa su cobertura, consulta por facturación y solicita una cotización B2B.</p><div className="mt-7 flex flex-wrap items-center gap-3"><Link href="/?invoice=true" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#15803D] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#166534]">Explorar proveedores <ArrowRight size={17} /></Link><Link href="/registro-proveedor" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800">Publicar mi negocio</Link></div></div><aside className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm md:p-6" aria-label="Ventajas del directorio"><h2 className="text-base font-semibold text-[#0F172A]">Información clara para decidir</h2><p className="mt-1 text-sm leading-5 text-[#475569]">Encuentra opciones locales con datos útiles desde el primer contacto.</p><ul className="mt-5 space-y-4">{[[MapPin, "Cobertura en la cuenca", "Localidad principal y sectores de atención visibles en cada ficha."], [ReceiptText, "Filtro por factura", "Identifica proveedores que declaran emitir factura."], [ShieldCheck, "Fichas revisadas", "El sello distingue los negocios cuya identidad fue revisada."], [MessageCircle, "Contacto directo", "Escribe por WhatsApp o envía una solicitud de cotización B2B."]].map(([Icon, title, body]) => { const ItemIcon = Icon as typeof BadgeCheck; return <li key={String(title)} className="flex min-w-0 gap-3"><span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><ItemIcon size={17} strokeWidth={1.8} /></span><div className="min-w-0"><h3 className="text-sm font-semibold text-slate-800">{title as string}</h3><p className="mt-0.5 text-sm leading-5 text-slate-600">{body as string}</p></div></li>; })}</ul></aside></div></section>
    <section id="verificacion" className="mx-auto max-w-[1220px] space-y-8 py-12 md:py-16"><div className="max-w-2xl"><h2 className="text-2xl font-semibold text-[#0F172A] md:text-[28px]">Cómo funciona la verificación</h2><p className="mt-3 text-sm leading-6 text-[#475569]">El sello identifica fichas revisadas por RancoConecta. No constituye una garantía de solvencia, calidad futura ni cumplimiento contractual.</p></div><div className="grid gap-4 md:grid-cols-3">{verificationSteps.map((step, index) => <article key={step.title} className="border-t-2 border-[#15803D] bg-white py-5"><span className="text-sm font-semibold text-[#15803D]">Paso {index + 1}</span><h3 className="mt-3 font-semibold text-[#0F172A]">{step.title}</h3><p className="mt-2 text-sm leading-6 text-[#475569]">{step.body}</p></article>)}</div></section>
    <section className="mx-auto grid max-w-[1220px] gap-4 border-t border-[#E2E8F0] py-12 md:grid-cols-3 md:py-14">{[[BriefcaseBusiness, "Cobertura visible", "Filtra proveedores por categoría y comuna."], [ReceiptText, "Emisión de factura", "Consulta la ficha para saber si el proveedor declara emitir factura."], [ShieldCheck, "Identidad revisada", "El sello de verificación identifica el estado aprobado por el equipo de RancoConecta."]].map(([Icon, title, body]) => { const Component = Icon as typeof BadgeCheck; return <article key={String(title)} className="flex gap-3 rounded-xl border border-slate-200/70 bg-[#F8FAFC] p-5"><Component size={20} className="mt-0.5 shrink-0 text-[#15803D]" /><div><h3 className="font-semibold text-[#0F172A]">{title as string}</h3><p className="mt-1 text-sm leading-6 text-[#475569]">{body as string}</p></div></article>; })}</section>
    <Suspense fallback={<PlanCatalogFallback />}><PlanCatalogSection /></Suspense>
    <section className="mx-auto max-w-[1220px] border-t border-[#E2E8F0] py-12"><div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-6 md:flex-row md:items-center md:p-8"><div><h2 className="text-xl font-semibold text-[#0F172A]">¿Ofreces un servicio en el Ranco?</h2><p className="mt-2 text-sm leading-6 text-[#475569]">Crea una ficha y comparte las comunas donde trabajas.</p></div><Link href="/registro-proveedor" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#166534]">Registrar negocio <ArrowRight size={16} /></Link></div></section>
  </WorkspaceFrame>;
}
