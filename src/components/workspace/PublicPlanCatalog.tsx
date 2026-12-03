"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import type { SubscriptionPlan } from "@/lib/plans";
import { formatPlanPrice, planFeatures } from "@/lib/plans";

const segmentNames = { oficios: "Oficios e Independientes", empresas: "Empresas, Turismo y Hospedaje" } as const;

export function PublicPlanCatalog({ plans, destination }: { plans: SubscriptionPlan[]; destination: string }) {
  const [segment, setSegment] = useState<"oficios" | "empresas">("oficios");
  const visiblePlans = plans.filter((plan) => (plan.segment ?? "all") === "all" || (plan.segment ?? "all") === segment);

  return <section id="planes" className="mx-auto max-w-[1220px] border-t border-[#E2E8F0] py-12 md:py-16">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-2xl font-semibold text-[#0F172A]">Planes para proveedores</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-[#475569]">La membresía es opcional. Compara los beneficios configurados para cada perfil y elige cuando te haga sentido.</p></div><Link href={destination} className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#CBD5E1] px-4 py-2 text-sm font-semibold text-[#0F172A] transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800">{destination === "/panel/planes" ? "Gestionar membresía" : "Publicar mi negocio"}<ArrowRight size={16} className="ml-2" /></Link></div>
    <div className="mt-6 inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1" role="group" aria-label="Perfil de proveedor">
      {(["oficios", "empresas"] as const).map((value) => <button key={value} type="button" aria-pressed={segment === value} onClick={() => setSegment(value)} className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors sm:px-4 ${segment === value ? "bg-white text-emerald-800 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>{segmentNames[value]}</button>)}
    </div>
    <p className="mt-2 text-xs text-slate-500">Mostrando planes para {segmentNames[segment]}. El plan Base está disponible en ambos perfiles.</p>
    {!visiblePlans.length ? <p className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">No hay planes activos para este perfil en este momento.</p> : <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{visiblePlans.map((plan) => {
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
