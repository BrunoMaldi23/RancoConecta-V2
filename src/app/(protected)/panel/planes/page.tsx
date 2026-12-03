import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { PlanCheckout } from "@/components/workspace/PlanCheckout";
import { DataUnavailable, Notice, PanelNav, WorkspaceFrame, WorkspaceHeader, WorkspaceSection, formatDate } from "@/components/workspace/WorkspaceUI";
import { QueryNotice } from "@/components/workspace/QueryNotice";
import { requireUser } from "@/lib/auth/guards";

export default async function ProviderPlansPage({ searchParams }: { searchParams: Promise<{ pago?: string; modo?: string; error?: string; historial_pagina?: string }> }) {
  const [{ supabase, user }, search] = await Promise.all([requireUser("/panel/planes"), searchParams]);
  const paymentPageSize = 20;
  const paymentPage = Math.max(1, Number.parseInt(search.historial_pagina ?? "1", 10) || 1);
  const [{ data: provider, error: providerError }, searchAgain] = await Promise.all([
    supabase.from("providers").select("id, business_name, rut_company, subscription_status, subscription_expires_at, plan_tier").eq("owner_id", user.id).maybeSingle(),
    Promise.resolve(search),
  ]);
  const { data: plans, error: plansError } = await supabase.from("subscription_plans").select("*").order("sort_order");
  const paymentsResult = provider
    ? await supabase.from("subscription_payments").select("id, plan_type, amount_clp, status, paid_at, created_at, mp_payment_id, preference_id", { count: "exact" }).eq("provider_id", provider.id).order("created_at", { ascending: false }).range((paymentPage - 1) * paymentPageSize, paymentPage * paymentPageSize - 1)
    : { data: [], error: null, count: 0 };
  const { data: payments, error: paymentsError } = paymentsResult;
  const { data: openPayment, error: openPaymentError } = provider
    ? await supabase.from("subscription_payments").select("id, status").eq("provider_id", provider.id).in("status", ["pending_activation", "pending", "in_process"]).limit(1).maybeSingle()
    : { data: null, error: null };
  const dbError = providerError || paymentsError || openPaymentError;
  const paymentPages = Math.max(1, Math.ceil((paymentsResult.count ?? 0) / paymentPageSize));
  const active = provider?.subscription_status === "active" && Boolean(provider.subscription_expires_at && new Date(provider.subscription_expires_at) > new Date());
  const activePlan = plans?.find((plan) => plan.code === provider?.plan_tier);
  return <WorkspaceFrame width="max-w-[1360px]">
    <WorkspaceHeader title="Membresía y planes" description="Gestiona tu plan y consulta los pagos realizados." actions={<Link href="/panel" className="text-sm font-semibold text-[#15803D] hover:underline">Volver al panel</Link>} />
    {searchAgain.pago === "exitoso" && <QueryNotice active param="pago" value={searchAgain.pago}>Mercado Pago confirmó tu retorno. La activación se completa cuando llega la notificación de pago.</QueryNotice>}
    {searchAgain.pago === "pendiente" && <QueryNotice active param="pago" value={searchAgain.pago} tone="warning">{searchAgain.modo === "lanzamiento" ? "Modo lanzamiento sin cobro: tu solicitud quedó pendiente de revisión y aprobación por el equipo." : "El pago está pendiente. Activaremos la membresía cuando Mercado Pago lo confirme."}</QueryNotice>}
    {searchAgain.pago === "fallido" && <QueryNotice active param="pago" value={searchAgain.pago} tone="error">El pago no se completó. Puedes volver a intentarlo.</QueryNotice>}
    {searchAgain.error && <QueryNotice active param="error" value={searchAgain.error} tone="error">No pudimos completar el pago. Revisa los datos o inténtalo más tarde.</QueryNotice>}
    {dbError ? <DataUnavailable /> : !provider ? <Notice tone="warning">Registra primero una ficha de proveedor para solicitar una membresía.</Notice> : <div className="flex flex-col gap-6 lg:flex-row">
      <PanelNav kind="provider" /><div className="min-w-0 flex-1 space-y-7">
        <WorkspaceSection title={active ? "Membresía activa" : "Estado de suscripción"} description="La membresía se activa únicamente después de confirmar el pago en Mercado Pago.">
          <div className="flex flex-wrap items-center gap-3"><span className={`rounded-full px-3 py-1.5 text-sm font-semibold ${active ? "bg-[#DCFCE7] text-[#14532D]" : "bg-[#F8FAFC] text-[#475569]"}`}>{active ? "Activa" : "Sin plan vigente"}</span>{active && <strong className="text-lg text-[#0F172A]">{activePlan?.name ?? provider.plan_tier}</strong>}</div>
          {active && provider.subscription_expires_at && <p className="mt-3 text-sm text-[#475569]">Vigente hasta {formatDate(provider.subscription_expires_at)}.</p>}
        </WorkspaceSection>
        <WorkspaceSection title={active ? "Membresía activa" : openPayment ? "Solicitud en curso" : "Contratar o renovar"} description="Elige el ciclo y completa los datos tributarios que necesites incluir en el comprobante.">
          {active && <Notice tone="success">Tu membresía está activa y vigente. Podrás solicitar otra cuando venza.</Notice>}
          {openPayment && <Notice tone="warning">{openPayment.status === "pending_activation" ? "Tu solicitud de lanzamiento está pendiente de aprobación." : "Ya hay un pago en curso. El historial se actualizará cuando Mercado Pago confirme su estado."}</Notice>}
          {!active && !openPayment && (plansError ? <DataUnavailable>No se pudieron cargar los precios vigentes. Confirma que estén aplicadas las migraciones 009 y 014.</DataUnavailable> : <PlanCheckout businessName={provider.business_name} rut={provider.rut_company} plans={(plans ?? []).filter((plan) => plan.is_active)} />)}
        </WorkspaceSection>
        <WorkspaceSection title="Historial de solicitudes y pagos" description="Preferencias de pago, solicitudes de lanzamiento y estados recibidos desde la pasarela.">
          {!payments?.length ? <p className="text-sm text-[#64748B]">Todavía no hay solicitudes ni pagos registrados.</p> : <div className="divide-y divide-[#E2E8F0]">{payments.map((payment) => <div key={payment.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><div><p className="font-semibold text-[#0F172A]">{plans?.find((plan) => plan.code === payment.plan_type)?.name ?? `Plan ${payment.plan_type}`} · ${payment.amount_clp.toLocaleString("es-CL")} CLP</p><p className="mt-1 text-xs text-[#64748B]">{payment.paid_at ? formatDate(payment.paid_at) : formatDate(payment.created_at)} · {payment.mp_payment_id ?? payment.preference_id ?? (payment.status === "pending_activation" ? "Solicitud de lanzamiento" : "Pago en preparación")}</p></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${payment.status === "approved" || payment.status === "activated_launch" ? "bg-[#DCFCE7] text-[#14532D]" : "bg-[#FEF3C7] text-[#92400E]"}`}>{payment.status}</span></div>)}</div>}
          {(paymentsResult.count ?? 0) > paymentPageSize && <nav aria-label="Paginación del historial de pagos" className="mt-5 flex items-center justify-between text-sm"><span className="text-[#475569]">Página {paymentPage} de {paymentPages} · {paymentsResult.count ?? 0} registros</span><div className="flex gap-2">{paymentPage > 1 && <Link href={`/panel/planes?historial_pagina=${paymentPage - 1}`} className="rounded-md border border-[#E2E8F0] px-3 py-2">Anterior</Link>}{paymentPage < paymentPages && <Link href={`/panel/planes?historial_pagina=${paymentPage + 1}`} className="rounded-md border border-[#E2E8F0] px-3 py-2">Siguiente</Link>}</div></nav>}
        </WorkspaceSection>
        <p className="flex items-start gap-2 text-xs leading-5 text-[#64748B]"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-[#15803D]" />Los cobros se procesan en Mercado Pago. La activación requiere confirmación verificada del servidor.</p>
      </div>
    </div>}
  </WorkspaceFrame>;
}
