"use client";

import { useState } from "react";
import { CreditCard, Sparkles } from "lucide-react";
import { updateSubscriptionPlanAction } from "@/app/actions/plans";
import { Field, SubmitButton, TextAreaField } from "@/components/workspace/WorkspaceUI";
import { planFeatures } from "@/lib/plans";
import type { Database } from "@/types/database";

type Plan = Database["public"]["Tables"]["subscription_plans"]["Row"];

export function AdminPlansEditor({ plans, selectedPlanCode }: { plans: Plan[]; selectedPlanCode?: string }) {
  const initialCode = plans.some((plan) => plan.code === selectedPlanCode) ? selectedPlanCode! : plans.find((plan) => plan.code === "free")?.code ?? plans[0]?.code ?? "";
  const [selectedCode, setSelectedCode] = useState(initialCode);
  const [segmentFilter, setSegmentFilter] = useState<"all" | "oficios" | "empresas">("all");
  const visiblePlans = plans.filter((item) => segmentFilter === "all" || (item.segment ?? "all") === "all" || item.segment === segmentFilter);
  const plan = visiblePlans.find((item) => item.code === selectedCode) ?? visiblePlans[0];
  const segmentLabels = { all: "Todos", oficios: "Oficios e Independientes", empresas: "Empresas, Turismo y Hospedaje" };
  if (!plan) return <p className="text-sm text-slate-600">No hay planes en este segmento.</p>;
  const features = planFeatures(plan.features);
  const price = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(plan.price_clp);

  return <div className="space-y-5">
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar planes por segmento">
      {(["all", "oficios", "empresas"] as const).map((segment) => <button key={segment} type="button" aria-pressed={segmentFilter === segment} onClick={() => { setSegmentFilter(segment); const candidates = plans.filter((item) => segment === "all" || (item.segment ?? "all") === "all" || item.segment === segment); if (!candidates.some((item) => item.code === selectedCode)) setSelectedCode(candidates[0]?.code ?? ""); }} className={`rounded-full border px-3.5 py-2 text-sm font-medium transition-colors ${segmentFilter === segment ? "border-emerald-700 bg-emerald-50 text-emerald-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>{segmentLabels[segment]}</button>)}
    </div>
    <div role="tablist" aria-label="Planes para editar" className="flex flex-wrap gap-2.5">
      {visiblePlans.map((item) => <button key={item.id} type="button" role="tab" aria-selected={item.code === plan.code} onClick={() => { setSelectedCode(item.code); const url = new URL(window.location.href); url.searchParams.set("plan", item.code); window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`); }} className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${item.code === plan.code ? "border-emerald-700 bg-emerald-50 text-emerald-800" : "border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900"}`}>{item.name}{!item.is_active && <span className="ml-1 text-xs text-slate-500">· Inactivo</span>}</button>)}
    </div>
    <section role="tabpanel" aria-label={`Editar ${plan.name}`} className="min-w-0 overflow-hidden rounded-xl border border-slate-200/80 bg-white">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 bg-slate-50/70 px-5 py-4">
        <div className="min-w-0"><p className="break-words text-base font-semibold text-slate-900">{plan.name}</p><p className="mt-1 text-sm text-slate-500">Código: {plan.code}</p></div>
        <div className="flex min-w-0 flex-wrap gap-2 text-sm"><span className="rounded-full bg-white px-3 py-1.5 font-semibold text-slate-800">{plan.price_clp === 0 ? "Sin costo" : price}</span><span className="rounded-full bg-white px-3 py-1.5 text-slate-600">{plan.billing_period_label}</span><span className={`rounded-full px-3 py-1.5 font-medium ${plan.is_active ? "bg-emerald-50 text-emerald-800" : "bg-slate-200 text-slate-600"}`}>{plan.is_active ? "Activo" : "Inactivo"}</span>{plan.is_featured && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 font-medium text-emerald-800"><Sparkles size={15} />Destacado</span>}</div>
      </div>
      <form action={updateSubscriptionPlanAction} className="grid min-w-0 grid-cols-1 gap-5 p-5 md:grid-cols-2">
        <input type="hidden" name="plan_id" value={plan.id} /><input type="hidden" name="plan_code" value={plan.code} />
        <label className="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">Segmento<select name="segment" defaultValue={plan.segment ?? "all"} className="h-11 min-w-0 rounded-lg border border-slate-200/80 bg-white px-3 text-sm font-normal outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20"><option value="all">Todos</option><option value="oficios">Oficios e Independientes</option><option value="empresas">Empresas, Turismo y Hospedaje</option></select></label>
        <Field label="Nombre comercial" name="name" defaultValue={plan.name} required maxLength={100} />
        <Field label="Precio en CLP" name="price_clp" type="number" defaultValue={plan.price_clp} required />
        <Field label="Etiqueta del período" name="billing_period_label" defaultValue={plan.billing_period_label} required maxLength={80} />
        <Field label="Duración en días" name="duration_days" type="number" defaultValue={plan.duration_days} required />
        <div className="md:col-span-2"><TextAreaField label="Descripción corta" name="tagline" defaultValue={plan.tagline} required maxLength={240} rows={2} /></div>
        <Field label="Badge opcional" name="badge_text" defaultValue={plan.badge_text ?? ""} maxLength={60} placeholder="Ej. Más elegido" />
        <Field label="Orden de aparición" name="sort_order" type="number" defaultValue={plan.sort_order} required />
        <div className="md:col-span-2"><TextAreaField label="Beneficios · uno por línea (máximo 20)" name="features_text" defaultValue={features.join("\n")} maxLength={6000} rows={5} /></div>
        <label className="flex min-w-0 items-center gap-3 rounded-lg border border-slate-200/80 bg-slate-50/50 p-4 text-sm leading-5 text-slate-800"><input type="checkbox" name="is_featured" defaultChecked={plan.is_featured} className="size-4 shrink-0 accent-emerald-700" /><Sparkles size={17} className="shrink-0 text-emerald-700" /><span className="break-words">Destacar este plan</span></label>
        <label className="flex min-w-0 items-center gap-3 rounded-lg border border-slate-200/80 bg-slate-50/50 p-4 text-sm leading-5 text-slate-800"><input type="checkbox" name="is_active" defaultChecked={plan.is_active} className="size-4 shrink-0 accent-emerald-700" /><CreditCard size={17} className="shrink-0 text-emerald-700" /><span className="break-words">Mostrar como activo</span></label>
        <div className="md:col-span-2"><SubmitButton pendingLabel="Guardando plan…">Guardar cambios del plan</SubmitButton></div>
      </form>
    </section>
    <details className="rounded-xl border border-slate-200/80 bg-white p-4">
      <summary className="cursor-pointer text-sm font-semibold text-emerald-800">Crear un plan adicional</summary>
      <form action={updateSubscriptionPlanAction} className="mt-4 grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
        <input type="hidden" name="plan_id" value="" />
        <Field label="Código único" name="plan_code" placeholder="ej. oficio_temporada" required maxLength={50} />
        <Field label="Nombre comercial" name="name" required maxLength={100} />
        <label className="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">Segmento<select name="segment" defaultValue="oficios" className="h-11 min-w-0 rounded-lg border border-slate-200/80 bg-white px-3 text-sm font-normal outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20"><option value="all">Todos</option><option value="oficios">Oficios e Independientes</option><option value="empresas">Empresas, Turismo y Hospedaje</option></select></label>
        <Field label="Precio en CLP" name="price_clp" type="number" defaultValue={0} required />
        <Field label="Etiqueta del período" name="billing_period_label" placeholder="Ej. 6 meses" required maxLength={80} />
        <Field label="Duración en días" name="duration_days" type="number" defaultValue={180} required />
        <Field label="Descripción breve" name="tagline" required maxLength={240} />
        <Field label="Badge opcional" name="badge_text" maxLength={60} />
        <Field label="Orden de aparición" name="sort_order" type="number" defaultValue={10} required />
        <div className="md:col-span-2"><TextAreaField label="Beneficios · uno por línea (máximo 20)" name="features_text" maxLength={6000} rows={4} /></div>
        <label className="flex items-center gap-3 rounded-lg border border-slate-200/80 bg-slate-50/50 p-4 text-sm text-slate-800"><input type="checkbox" name="is_featured" className="size-4 accent-emerald-700" />Destacar este plan</label>
        <label className="flex items-center gap-3 rounded-lg border border-slate-200/80 bg-slate-50/50 p-4 text-sm text-slate-800"><input type="checkbox" name="is_active" defaultChecked className="size-4 accent-emerald-700" />Mostrar como activo</label>
        <div className="md:col-span-2"><SubmitButton pendingLabel="Creando plan…">Crear plan</SubmitButton></div>
      </form>
    </details>
  </div>;
}
