import Link from "next/link";
import { BadgeCheck, CreditCard, FileText, ShieldCheck } from "lucide-react";
import { requestPlanAction } from "@/app/actions/sprint3";
import { DataUnavailable, Field, Notice, PanelNav, SubmitButton, WorkspaceFrame, WorkspaceHeader, WorkspaceSection } from "@/components/workspace/WorkspaceUI";
import { requireUser } from "@/lib/auth/guards";

const plans = [
  { value: "semiannual", name: "Plan Semestral", price: 24000, cycle: "6 meses", description: "Mayor presencia para tu negocio durante la temporada." },
  { value: "annual", name: "Plan Anual", price: 39000, cycle: "12 meses", description: "La alternativa recomendada para mantener tu ficha destacada todo el año." },
];

export default async function ProviderPlansPage({ searchParams }: { searchParams: Promise<{ error?: string; solicitud_pendiente?: string; [key: string]: string | undefined }> }) {
  const [{ supabase, user }, search] = await Promise.all([requireUser(), searchParams]);
  const { data: provider, error: providerError } = await supabase.from("providers").select("id, business_name, rut_company").eq("owner_id", user.id).maybeSingle();
  const { data: subscription, error: subscriptionError } = provider ? await supabase.from("subscriptions").select("*").eq("provider_id", provider.id).order("created_at", { ascending: false }).limit(1).maybeSingle() : { data: null, error: null };
  const error = providerError || subscriptionError;
  const active = subscription?.status === "active";
  const pending = subscription?.status === "pending";

  return <WorkspaceFrame width="max-w-[1360px]">
    <WorkspaceHeader title="Membresía y planes" description="Compara los planes para proveedores y consulta el estado de tu solicitud." actions={<Link href="/panel" className="text-sm font-semibold text-[#15803D] hover:underline">Volver al panel</Link>} />
    {search.error === "validation" && <Notice tone="error">Revisa el RUT y la razón social antes de guardar.</Notice>}
    {search.error === "connection" && <Notice tone="error">No pudimos consultar las solicitudes existentes. Inténtalo más tarde.</Notice>}
    {search.error === "save" && <Notice tone="error">No pudimos registrar la solicitud. Revisa que la migración del Sprint 3 esté aplicada.</Notice>}
    {search["solicitud-pendiente"] && <Notice tone="success">Tu solicitud está registrada. El plan no se activa ni se cobra hasta conectar la pasarela y confirmar el pago.</Notice>}
    {error ? <DataUnavailable /> : !provider ? <Notice tone="warning">Registra primero una ficha de proveedor para solicitar una membresía.</Notice> : <div className="flex flex-col gap-6 lg:flex-row">
      <PanelNav kind="provider" />
      <div className="min-w-0 flex-1 space-y-7">
        {(active || pending) && subscription ? <WorkspaceSection title={active ? "Membresía activa" : "Solicitud pendiente"} description={active ? "Este es el estado devuelto por tu registro de suscripciones." : "Registramos tu solicitud sin procesar un cobro ni cambiar el plan activo de la ficha."}>
          <div className="flex flex-wrap items-center gap-3"><span className={`rounded-full px-3 py-1.5 text-sm font-semibold ${active ? "bg-[#DCFCE7] text-[#14532D]" : "bg-[#FEF3C7] text-[#92400E]"}`}>{active ? "Activa" : "Pendiente"}</span><strong className="text-lg text-[#0F172A]">{subscription.plan_tier === "annual" ? "Plan Anual" : "Plan Semestral"} · ${subscription.amount_clp.toLocaleString("es-CL")} CLP</strong></div>
          {pending && <p className="mt-4 text-sm leading-6 text-[#475569]">La solicitud quedó guardada, pero RancoConecta todavía no está conectada a Mercado Pago ni Webpay. No se realizó ningún pago y tu membresía no se activó.</p>}
          {subscription.billing_name && <p className="mt-3 text-sm text-[#475569]">Datos de facturación: {subscription.billing_name} · RUT {subscription.billing_rut}</p>}
        </WorkspaceSection> : <>
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-label="Planes para proveedor">
            {plans.map((plan) => <article key={plan.value} className={`rounded-lg border bg-white p-6 ${plan.value === "annual" ? "border-[#15803D] ring-1 ring-[#15803D]" : "border-[#E2E8F0]"}`}>
              {plan.value === "annual" && <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-1 text-xs font-semibold text-[#14532D]"><BadgeCheck size={14} /> Recomendado</span>}
              <h2 className="mt-2 text-xl font-semibold text-[#0F172A]">{plan.name}</h2><p className="mt-1 text-sm text-[#475569]">{plan.description}</p>
              <p className="mt-5 text-3xl font-semibold tabular-nums text-[#0F172A]">${plan.price.toLocaleString("es-CL")} <span className="text-sm font-normal text-[#475569]">/ {plan.cycle}</span></p>
              <p className="mt-3 text-sm text-[#475569]">Visibilidad ampliada y herramientas para recibir solicitudes en la cuenca.</p>
            </article>)}
          </section>
          <WorkspaceSection title="Solicitar membresía" description="La solicitud y sus datos de facturación se guardan en tu cuenta. La pasarela de pago todavía no está conectada: no se realizará ningún cobro ni activación automática.">
            <form action={requestPlanAction} className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <fieldset className="md:col-span-2"><legend className="mb-2 text-sm font-semibold text-[#0F172A]">Elige un plan</legend><div className="grid gap-3 sm:grid-cols-2">{plans.map((plan, index) => <label key={plan.value} className="flex cursor-pointer items-start gap-3 rounded-md border border-[#E2E8F0] p-4 has-[:checked]:border-[#15803D] has-[:checked]:bg-[#F0FDF4]"><input type="radio" name="plan_tier" value={plan.value} defaultChecked={index === 1} className="mt-1 accent-[#15803D]" /><span><strong className="block text-sm text-[#0F172A]">{plan.name} · ${plan.price.toLocaleString("es-CL")}</strong><span className="mt-1 block text-xs text-[#475569]">{plan.cycle}</span></span></label>)}</div></fieldset>
              <Field label="RUT de facturación" name="billing_rut" defaultValue={provider.rut_company ?? ""} required maxLength={20} placeholder="12.345.678-9" />
              <Field label="Razón social" name="billing_name" defaultValue={provider.business_name} required maxLength={160} />
              <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm leading-6 text-[#475569] md:col-span-2"><div className="flex gap-2"><CreditCard size={17} className="mt-0.5 shrink-0 text-[#15803D]" /><p>Mercado Pago y Webpay están pendientes de integración. La solicitud guardará el estado pendiente y no intentará cobrar.</p></div></div>
              <div className="md:col-span-2"><SubmitButton><span className="inline-flex items-center gap-2"><FileText size={16} /> Guardar solicitud</span></SubmitButton></div>
            </form>
          </WorkspaceSection>
        </>}
        <p className="flex items-start gap-2 text-xs leading-5 text-[#64748B]"><ShieldCheck size={15} className="mt-0.5 shrink-0" />Los importes corresponden a los planes mostrados en la referencia visual del proyecto. La emisión de factura y la activación automatizada quedan pendientes de integración.</p>
      </div>
    </div>}
  </WorkspaceFrame>;
}
