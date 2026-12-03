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
  const plan = plans.find((item) => item.code === selectedCode);
  if (!plan) return null;
  const features = planFeatures(plan.features);
  const price = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(plan.price_clp);

  return <div className="space-y-5">
    <div role="tablist" aria-label="Planes para editar" className="flex flex-wrap gap-2.5">
      {plans.map((item) => <button key={item.id} type="button" role="tab" aria-selected={item.code === selectedCode} onClick={() => { setSelectedCode(item.code); const url = new URL(window.location.href); url.searchParams.set("plan", item.code); window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`); }} className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${item.code === selectedCode ? "border-emerald-700 bg-emerald-50 text-emerald-800" : "border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900"}`}>{item.code === "free" ? "Base" : item.code === "semiannual" ? "Semestral" : "Anual"}</button>)}
    </div>
    <section role="tabpanel" aria-label={`Editar ${plan.name}`} className="min-w-0 overflow-hidden rounded-xl border border-slate-200/80 bg-white">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 bg-slate-50/70 px-5 py-4">
        <div className="min-w-0"><p className="break-words text-base font-semibold text-slate-900">{plan.name}</p><p className="mt-1 text-sm text-slate-500">Código: {plan.code}</p></div>
        <div className="flex min-w-0 flex-wrap gap-2 text-sm"><span className="rounded-full bg-white px-3 py-1.5 font-semibold text-slate-800">{plan.price_clp === 0 ? "Sin costo" : price}</span><span className="rounded-full bg-white px-3 py-1.5 text-slate-600">{plan.billing_period_label}</span><span className={`rounded-full px-3 py-1.5 font-medium ${plan.is_active ? "bg-emerald-50 text-emerald-800" : "bg-slate-200 text-slate-600"}`}>{plan.is_active ? "Activo" : "Inactivo"}</span>{plan.is_featured && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 font-medium text-emerald-800"><Sparkles size={15} />Destacado</span>}</div>
      </div>
      <form action={updateSubscriptionPlanAction} className="grid min-w-0 grid-cols-1 gap-5 p-5 md:grid-cols-2">
        <input type="hidden" name="plan_id" value={plan.id} /><input type="hidden" name="plan_code" value={plan.code} />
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
  </div>;
}
