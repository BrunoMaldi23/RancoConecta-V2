"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CreditCard } from "lucide-react";
import type { SubscriptionPlan } from "@/lib/plans";
import { formatPlanPrice } from "@/lib/plans";

export function PlanCheckout({ businessName, rut, plans }: { businessName: string; rut: string | null; plans: SubscriptionPlan[] }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const [error, setError] = useState("");
  const [segment, setSegment] = useState<"oficios" | "empresas">("oficios");
  const [selectedPlanCode, setSelectedPlanCode] = useState("");
  const paidPlans = plans.filter((plan) => plan.code !== "free" && ((plan.segment ?? "all") === "all" || (plan.segment ?? "all") === segment));
  const defaultPlan = paidPlans.find((plan) => plan.is_featured) ?? paidPlans[0];
  const selectedCode = paidPlans.some((plan) => plan.code === selectedPlanCode) ? selectedPlanCode : defaultPlan?.code;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(["plan", "billing_rut", "billing_business_name", "billing_giro", "billing_address"].map((key) => [key, String(form.get(key) ?? "")]));
    startTransition(async () => {
      try {
        const response = await fetch("/api/pagos/mercadopago/crear-preferencia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        const result = await response.json() as { mode?: "mercadopago" | "launch_free"; init_point?: string; message?: string; error?: string };
        if (!response.ok) { setError(result.error ?? "No pudimos iniciar el pago."); return; }
        if (result.mode === "launch_free") { router.replace("/panel/planes?pago=pendiente&modo=lanzamiento"); return; }
        if (result.mode !== "mercadopago" || !result.init_point) { setError("Mercado Pago no devolvió el enlace de pago."); return; }
        window.location.assign(result.init_point);
      } catch { setError("No pudimos conectar con Mercado Pago. Inténtalo de nuevo."); }
    });
  }
  return <form onSubmit={submit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
    <fieldset className="md:col-span-2"><legend className="mb-2 text-sm font-semibold text-[#0F172A]">Perfil del proveedor</legend><div className="mb-4 inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">{(["oficios", "empresas"] as const).map((value) => <button key={value} type="button" aria-pressed={segment === value} onClick={() => { setSegment(value); const candidates = plans.filter((plan) => plan.code !== "free" && ((plan.segment ?? "all") === "all" || (plan.segment ?? "all") === value)); setSelectedPlanCode((candidates.find((plan) => plan.is_featured) ?? candidates[0])?.code ?? ""); }} className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${segment === value ? "bg-white text-emerald-800 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>{value === "oficios" ? "Oficios e Independientes" : "Empresas, Turismo y Hospedaje"}</button>)}</div><p className="mb-2 text-xs text-slate-500">El plan Base se muestra en ambos perfiles; los planes pagados corresponden al perfil elegido.</p>{paidPlans.length ? <div className="grid gap-3 sm:grid-cols-2">{paidPlans.map((plan) => <label key={plan.id} className="flex cursor-pointer items-start gap-3 rounded-md border border-[#E2E8F0] p-4 has-[:checked]:border-[#15803D] has-[:checked]:bg-[#F0FDF4]"><input type="radio" name="plan" value={plan.code} checked={plan.code === selectedCode} onChange={() => setSelectedPlanCode(plan.code)} className="mt-1 accent-[#15803D]" /><span className="min-w-0"><strong className="block text-sm">{plan.name} · {formatPlanPrice(plan.price_clp)}</strong><span className="mt-1 block text-xs text-[#475569]">{plan.billing_period_label} · {plan.duration_days} días</span>{plan.tagline && <span className="mt-1 block text-xs leading-5 text-[#64748B]">{plan.tagline}</span>}</span></label>)}</div> : <p className="rounded-md bg-[#F8FAFC] p-4 text-sm text-[#475569]">No hay planes de membresía disponibles para este perfil.</p>}</fieldset>
    <label className="grid gap-1.5 text-sm font-medium">RUT de facturación<input name="billing_rut" defaultValue={rut ?? ""} maxLength={20} className="rounded-md border border-[#CBD5E1] px-3.5 py-2.5 font-normal" /></label>
    <label className="grid gap-1.5 text-sm font-medium">Razón social<input name="billing_business_name" defaultValue={businessName} maxLength={160} className="rounded-md border border-[#CBD5E1] px-3.5 py-2.5 font-normal" /></label>
    <label className="grid gap-1.5 text-sm font-medium">Giro<input name="billing_giro" maxLength={160} className="rounded-md border border-[#CBD5E1] px-3.5 py-2.5 font-normal" /></label>
    <label className="grid gap-1.5 text-sm font-medium">Dirección de facturación<input name="billing_address" maxLength={240} className="rounded-md border border-[#CBD5E1] px-3.5 py-2.5 font-normal" /></label>
    <div className="md:col-span-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm text-[#475569]"><p className="flex items-center gap-2"><CreditCard size={17} className="text-[#15803D]" />El pago se procesa de forma segura en Mercado Pago.</p></div>
    {error && <p role="alert" className="text-sm text-red-700 md:col-span-2">{error}</p>}
    <button disabled={pending || paidPlans.length === 0} className="rounded-lg bg-[#15803D] px-5 py-3 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-60 md:col-span-2">{pending ? "Preparando solicitud…" : "Continuar con la membresía"}</button>
  </form>;
}
