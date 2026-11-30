import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { PlanCheckout } from "@/components/workspace/PlanCheckout";
import { DataUnavailable, Notice, PanelNav, WorkspaceFrame, WorkspaceHeader, WorkspaceSection, formatDate } from "@/components/workspace/WorkspaceUI";
import { requireUser } from "@/lib/auth/guards";

export default async function ProviderPlansPage({ searchParams }: { searchParams: Promise<{ pago?: string; modo?: string; error?: string }> }) {
  const [{ supabase, user }, search] = await Promise.all([requireUser(), searchParams]);
  const [{ data: provider, error: providerError }, searchAgain] = await Promise.all([
    supabase.from("providers").select("id, business_name, rut_company, subscription_status, subscription_expires_at, plan_tier").eq("owner_id", user.id).maybeSingle(),
    Promise.resolve(search),
  ]);
  const { data: payments, error: paymentsError } = provider
    ? await supabase.from("subscription_payments").select("id, plan_type, amount_clp, status, paid_at, created_at, mp_payment_id").eq("provider_id", provider.id).order("created_at", { ascending: false }).limit(20)
    : { data: [], error: null };
  const dbError = providerError || paymentsError;
  const active = provider?.subscription_status === "active" && Boolean(provider.subscription_expires_at && new Date(provider.subscription_expires_at) > new Date());
  return <WorkspaceFrame width="max-w-[1360px]">
    <WorkspaceHeader title="Membresía y planes" description="Gestiona tu plan y consulta los pagos realizados." actions={<Link href="/panel" className="text-sm font-semibold text-[#15803D] hover:underline">Volver al panel</Link>} />
    {searchAgain.pago === "exitoso" && <Notice tone="success">Mercado Pago confirmó tu retorno. La activación se completa cuando llega la notificación de pago.</Notice>}
    {searchAgain.pago === "pendiente" && <Notice tone="warning">{searchAgain.modo === "lanzamiento" ? "Modo lanzamiento sin cobro: tu solicitud quedó pendiente de revisión y aprobación por el equipo." : "El pago está pendiente. Activaremos la membresía cuando Mercado Pago lo confirme."}</Notice>}
    {searchAgain.pago === "fallido" && <Notice tone="error">El pago no se completó. Puedes volver a intentarlo.</Notice>}
    {searchAgain.error && <Notice tone="error">No pudimos completar el pago. Revisa los datos o inténtalo más tarde.</Notice>}
    {dbError ? <DataUnavailable /> : !provider ? <Notice tone="warning">Registra primero una ficha de proveedor para solicitar una membresía.</Notice> : <div className="flex flex-col gap-6 lg:flex-row">
      <PanelNav kind="provider" /><div className="min-w-0 flex-1 space-y-7">
        <WorkspaceSection title={active ? "Membresía activa" : "Estado de suscripción"} description="La membresía se activa únicamente después de confirmar el pago en Mercado Pago.">
          <div className="flex flex-wrap items-center gap-3"><span className={`rounded-full px-3 py-1.5 text-sm font-semibold ${active ? "bg-[#DCFCE7] text-[#14532D]" : "bg-[#F8FAFC] text-[#475569]"}`}>{active ? "Activa" : "Sin plan vigente"}</span>{active && <strong className="text-lg text-[#0F172A]">Plan {provider.plan_tier === "annual" ? "anual" : "semestral"}</strong>}</div>
          {active && provider.subscription_expires_at && <p className="mt-3 text-sm text-[#475569]">Vigente hasta {formatDate(provider.subscription_expires_at)}.</p>}
        </WorkspaceSection>
        <WorkspaceSection title="Contratar o renovar" description="Elige el ciclo y completa los datos tributarios que necesites incluir en el comprobante."><PlanCheckout businessName={provider.business_name} rut={provider.rut_company} /></WorkspaceSection>
        <WorkspaceSection title="Historial de pagos" description="Pagos confirmados y estados recibidos desde la pasarela.">
          {!payments?.length ? <p className="text-sm text-[#64748B]">Todavía no hay pagos registrados.</p> : <div className="divide-y divide-[#E2E8F0]">{payments.map((payment) => <div key={payment.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><div><p className="font-semibold text-[#0F172A]">Plan {payment.plan_type === "annual" ? "anual" : "semestral"} · ${payment.amount_clp.toLocaleString("es-CL")} CLP</p><p className="mt-1 text-xs text-[#64748B]">{payment.paid_at ? formatDate(payment.paid_at) : formatDate(payment.created_at)} · {payment.mp_payment_id ?? "Solicitud de lanzamiento"}</p></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${payment.status === "approved" || payment.status === "activated_launch" ? "bg-[#DCFCE7] text-[#14532D]" : "bg-[#FEF3C7] text-[#92400E]"}`}>{payment.status}</span></div>)}</div>}
        </WorkspaceSection>
        <p className="flex items-start gap-2 text-xs leading-5 text-[#64748B]"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-[#15803D]" />Los cobros se procesan en Mercado Pago. La activación requiere confirmación verificada del servidor.</p>
      </div>
    </div>}
  </WorkspaceFrame>;
}
