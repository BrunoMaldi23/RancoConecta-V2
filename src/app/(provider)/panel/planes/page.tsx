import Link from "next/link";
import { Check, ShieldCheck } from "lucide-react";
import { PlanCheckout } from "@/components/workspace/PlanCheckout";
import { AdminTablePagination } from "@/components/admin/AdminTablePagination";
import { DataUnavailable, EmptyState, Notice, WorkspaceHeader, WorkspaceSection, formatDate } from "@/components/workspace/WorkspaceUI";
import { QueryNotice } from "@/components/workspace/QueryNotice";
import { getProviderWorkspace } from "@/lib/providers/workspace";
import { planFeatures } from "@/lib/plans";

type Search = { pago?: string; modo?: string; error?: string; historial_pagina?: string; historial_limite?: string };
const paymentLabels: Record<string, string> = { approved: "Pagado", activated_launch: "Activada en lanzamiento", pending_activation: "Pendiente de revisión", pending: "Pendiente de pago", in_process: "En proceso", rejected: "Rechazado", cancelled: "Cancelado", refunded: "Reembolsado", charged_back: "Pago revertido" };

export default async function ProviderPlansPage({ searchParams }: { searchParams: Promise<Search> }) {
  const [{ supabase, provider, providerError }, search] = await Promise.all([getProviderWorkspace("/panel/planes"), searchParams]);
  if (providerError) return <div className="mx-auto max-w-6xl space-y-6"><WorkspaceHeader title="Planes y membresía" description="Consulta tu plan y gestiona las opciones disponibles." /><DataUnavailable>No pudimos comprobar tu ficha.</DataUnavailable></div>;
  if (!provider) return <div className="mx-auto max-w-6xl space-y-6"><WorkspaceHeader title="Planes y membresía" description="Consulta tu plan y gestiona las opciones disponibles." /><EmptyState title="Registra primero tu negocio">Tu membresía se asocia a la ficha que administras.</EmptyState><Link href="/registro-proveedor" className="text-sm font-semibold text-emerald-800 underline">Registrar mi negocio</Link></div>;

  const pageSize = [10, 25, 50].includes(Number(search.historial_limite)) ? Number(search.historial_limite) : 20;
  const paymentPage = Math.max(1, Number.parseInt(search.historial_pagina ?? "1", 10) || 1);
  const [{ data: plans, error: plansError }, paymentResult, { data: openPayment, error: openPaymentError }, { data: subscription, error: subscriptionError }] = await Promise.all([
    supabase.from("subscription_plans").select("*").order("sort_order"),
    supabase.from("subscription_payments").select("id,plan_type,amount_clp,status,paid_at,created_at,mp_payment_id,preference_id", { count: "exact" }).eq("provider_id", provider.id).order("created_at", { ascending: false }).range((paymentPage - 1) * pageSize, paymentPage * pageSize - 1),
    supabase.from("subscription_payments").select("id,status").eq("provider_id", provider.id).in("status", ["pending_activation", "pending", "in_process"]).limit(1).maybeSingle(),
    supabase.from("subscriptions").select("status,starts_at,ends_at,plan_tier,created_at").eq("provider_id", provider.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const activePlan = plans?.find((plan) => plan.code === provider.plan_tier);
  const currentPlan = activePlan ?? plans?.find((plan) => plan.code === "free");
  const isBase = provider.plan_tier === "free";
  const active = isBase || provider.subscription_status === "active" && Boolean(provider.subscription_expires_at && new Date(provider.subscription_expires_at) > new Date());
  const expiresAt = provider.subscription_expires_at ?? subscription?.ends_at ?? null;
  const paymentsError = Boolean(paymentResult.error || openPaymentError || subscriptionError);

  return <div className="mx-auto max-w-6xl space-y-6">
    <WorkspaceHeader title="Planes y membresía" description="Consulta el plan asociado a tu negocio y las opciones comerciales vigentes." />
    {search.pago === "exitoso" && <QueryNotice active param="pago" value="exitoso" tone="success">Volviste desde Mercado Pago. La activación se confirma cuando recibimos y validamos el aviso de pago.</QueryNotice>}
    {search.pago === "pendiente" && <QueryNotice active param="pago" value="pendiente" tone="warning">{search.modo === "lanzamiento" ? "Tu solicitud de lanzamiento quedó registrada y está pendiente de revisión." : "El pago sigue pendiente. La membresía se activará cuando Mercado Pago lo confirme."}</QueryNotice>}
    {search.pago === "fallido" && <QueryNotice active param="pago" value="fallido" tone="error">El pago no se completó. Puedes revisar los datos e intentarlo nuevamente.</QueryNotice>}
    {search.error && <QueryNotice active param="error" value={search.error} tone="error">No pudimos completar la operación. Revisa los datos e inténtalo nuevamente.</QueryNotice>}

    <WorkspaceSection title="Tu plan actual" description="Estado y vigencia registrados para tu ficha comercial.">
      {plansError || subscriptionError ? <DataUnavailable>No pudimos consultar el plan actual.</DataUnavailable> : <div className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-semibold text-slate-900">{currentPlan?.name ?? (isBase ? "Plan Base" : "Plan registrado")}</h2><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${active ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{isBase ? "Base" : active ? "Activa" : "Sin vigencia"}</span></div>{currentPlan?.tagline && <p className="mt-2 text-sm leading-6 text-slate-600">{currentPlan.tagline}</p>}
          {subscription?.starts_at && <p className="mt-3 text-sm text-slate-600">Inicio: {formatDate(subscription.starts_at)}</p>}
          {expiresAt && !isBase && <p className="mt-1 text-sm text-slate-600">{active ? "Vigente hasta" : "Venció el"} {formatDate(expiresAt)}</p>}
          {!expiresAt && !isBase && <p className="mt-1 text-sm text-slate-600">No hay fecha de término registrada.</p>}
          {currentPlan && <p className="mt-1 text-sm text-slate-600">{currentPlan.price_clp === 0 ? currentPlan.billing_period_label : `${currentPlan.billing_period_label} · $${currentPlan.price_clp.toLocaleString("es-CL")} CLP`}</p>}
        </div>
        {currentPlan && planFeatures(currentPlan.features).length > 0 && <ul className="grid min-w-0 gap-2 text-sm text-slate-600 sm:grid-cols-2 md:max-w-xl">{planFeatures(currentPlan.features).map((feature) => <li key={feature} className="flex min-w-0 items-start gap-2"><Check size={15} className="mt-0.5 shrink-0 text-emerald-700" /><span className="break-words">{feature}</span></li>)}</ul>}
      </div>}
    </WorkspaceSection>

    <WorkspaceSection title="Planes disponibles" description="Los precios y beneficios se cargan desde el catálogo vigente.">
      {paymentsError && <DataUnavailable>No pudimos consultar tu estado de pago. Por seguridad no iniciaremos otra solicitud.</DataUnavailable>}
      {openPayment && <Notice tone="warning">{openPayment.status === "pending_activation" ? "Tu solicitud de lanzamiento está pendiente de aprobación." : "Ya tienes un pago en curso. Espera la confirmación o consulta el historial antes de volver a intentarlo."}</Notice>}
      {active && !isBase && <Notice tone="success">Tu membresía está activa y vigente. La renovación se habilitará cuando termine su período actual.</Notice>}
      {!paymentsError && !openPayment && !(active && !isBase) && (plansError ? <DataUnavailable>No pudimos cargar los precios vigentes desde Supabase.</DataUnavailable> : <PlanCheckout businessName={provider.billing_business_name ?? provider.business_name} rut={provider.billing_rut ?? provider.rut_company} plans={(plans ?? []).filter((plan) => plan.is_active)} />)}
    </WorkspaceSection>

    <WorkspaceSection title="Historial de solicitudes y pagos" description="Incluye solicitudes de lanzamiento, preferencias de pago y estados recibidos por el servidor.">
      {paymentResult.error ? <DataUnavailable>No pudimos cargar el historial de pagos.</DataUnavailable> : !paymentResult.data?.length ? <p className="rounded-lg bg-slate-50 p-4 text-sm leading-6 text-slate-600">Todavía no hay solicitudes ni pagos registrados.</p> : <div className="divide-y divide-slate-100">{paymentResult.data.map((payment) => <article key={payment.id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="break-words text-sm font-semibold text-slate-900">{plans?.find((plan) => plan.code === payment.plan_type)?.name ?? "Plan contratado"} · ${payment.amount_clp.toLocaleString("es-CL")} CLP</p><p className="mt-1 break-all text-xs leading-5 text-slate-500">{payment.paid_at ? formatDate(payment.paid_at) : formatDate(payment.created_at)} · {payment.mp_payment_id ?? payment.preference_id ?? "Solicitud registrada"}</p></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${payment.status === "approved" || payment.status === "activated_launch" ? "bg-emerald-50 text-emerald-800" : payment.status === "rejected" || payment.status === "cancelled" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800"}`}>{paymentLabels[payment.status] ?? "Estado registrado"}</span></article>)}</div>}
      <AdminTablePagination pathname="/panel/planes" page={paymentPage} pageSize={pageSize} total={paymentResult.count ?? 0} pageParam="historial_pagina" pageSizeParam="historial_limite" params={{}} label="registros de pago" />
    </WorkspaceSection>
    <p className="flex items-start gap-2 text-xs leading-5 text-slate-500"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-700" />Los cobros se procesan en Mercado Pago. La activación requiere confirmación validada por el servidor.</p>
  </div>;
}
