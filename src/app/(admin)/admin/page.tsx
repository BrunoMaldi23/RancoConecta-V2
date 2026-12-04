import Link from "next/link";
import { ArrowUpRight, BriefcaseBusiness, Clock3, CreditCard, Eye, MessageCircle, Star } from "lucide-react";
import { DataUnavailable, WorkspaceFrame, WorkspaceHeader } from "@/components/workspace/WorkspaceUI";
import { QueryNotice } from "@/components/workspace/QueryNotice";
import { getAdminShellData } from "@/lib/admin/shell-data";
import { publicPlanVisibilityFilter } from "@/lib/queries/provider-visibility";

type RankedProvider = { id: string; business_name: string; slug: string; category_name: string | null; location_name: string | null; profile_views: number; whatsapp_clicks: number; quotes_sent: number };
type NamedCount = { name: string; count: number };
type BusinessMetrics = {
  period_days: number;
  page_views: number;
  profile_views: number;
  whatsapp_clicks: number;
  quotes_sent: number;
  visible_reviews: number;
  confirmed_revenue_total_clp: number;
  confirmed_revenue_period_clp: number;
  confirmed_payments_total: number;
  confirmed_payments_period: number;
  pending_payment_requests: number;
  rejected_payment_requests: number;
  active_plan_value_clp: number;
  memberships_by_plan: Record<string, number>;
  plan_breakdown: { code: string; name: string; count: number; expiring_30_days: number }[];
  expiring_30_days: number;
  expired_memberships: number;
  top_providers: RankedProvider[];
  providers_by_category: NamedCount[];
  providers_by_location: NamedCount[];
};

function Stat({ title, value, icon: Icon, href, hint, tone = "neutral" }: { title: string; value: number | null; icon: typeof BriefcaseBusiness; href: string; hint: string; tone?: "neutral" | "warning" }) {
  const warning = tone === "warning" && (value ?? 0) > 0;
  return <Link href={href} className={`group flex min-h-[132px] min-w-0 flex-col justify-between rounded-xl border bg-white p-5 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${warning ? "border-amber-200 hover:border-amber-300" : "border-slate-200/80 hover:border-slate-300"}`}>
    <div className="flex min-w-0 items-center justify-between gap-3">
      <p className="min-w-0 truncate text-sm font-medium text-slate-600">{title}</p>
      <span className={`shrink-0 rounded-lg p-2 ${warning ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}><Icon size={18} aria-hidden="true" /></span>
    </div>
    <div className="mt-3 flex items-end justify-between gap-3">
      <p className={`text-[30px] font-semibold leading-none tabular-nums tracking-tight ${warning ? "text-amber-900" : "text-slate-900"}`}>{value === null ? "—" : value.toLocaleString("es-CL")}</p>
      <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-slate-500 group-hover:text-emerald-800">{hint}<ArrowUpRight size={14} aria-hidden="true" /></span>
    </div>
  </Link>;
}

function ActivityMetric({ label, value, hint, icon: Icon }: { label: string; value: number; hint: string; icon: typeof Eye }) {
  return <div className="min-w-0 px-4 py-4 first:pl-0 last:pr-0 sm:px-5 xl:py-2">
    <div className="flex items-center gap-2 text-sm font-medium text-slate-600"><Icon size={16} className="shrink-0 text-emerald-700" aria-hidden="true" /><span className="min-w-0 truncate">{label}</span></div>
    <p className="mt-2 text-[26px] font-semibold leading-none tabular-nums tracking-tight text-slate-900">{value.toLocaleString("es-CL")}</p>
    <p className="mt-1.5 text-xs leading-5 text-slate-500">{hint}</p>
  </div>;
}

function formatClp(value: number) {
  return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(value);
}

function Breakdown({ title, rows }: { title: string; rows: NamedCount[] }) {
  return <div className="min-w-0">
    <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
    {rows.length ? <ul className="mt-3 space-y-2">{rows.map((row) => <li key={row.name} className="flex min-w-0 items-center justify-between gap-3 text-sm"><span className="min-w-0 truncate text-slate-600">{row.name}</span><span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-700">{row.count}</span></li>)}</ul> : <p className="mt-3 text-sm text-slate-500">Aún no hay datos disponibles.</p>}
  </div>;
}

export default async function AdminDashboardPage({ searchParams }: { searchParams: Promise<{ launch_payment?: string; exclude_qa?: string; dias?: string }> }) {
  const { supabase, pendingReviewCount } = await getAdminShellData();
  const search = await searchParams;
  const periodDays = [7, 30, 90].includes(Number(search.dias)) ? Number(search.dias) : 30;
  const now = new Date();
  const [active, launch, expiring, metricsResult] = await Promise.all([
    supabase.from("providers").select("id", { count: "exact", head: true }).eq("is_active", true).eq("verification_status", "approved").or(publicPlanVisibilityFilter()),
    supabase.from("subscription_payments").select("id", { count: "exact", head: true }).eq("status", "pending_activation"),
    supabase.from("providers").select("id", { count: "exact", head: true }).eq("subscription_status", "active").gt("subscription_expires_at", now.toISOString()).lte("subscription_expires_at", new Date(now.getTime() + 30 * 86400000).toISOString()),
    supabase.rpc("admin_business_metrics", { p_days: periodDays, p_exclude_qa: search.exclude_qa === "1" }),
  ]);
  const metrics = metricsResult.data as unknown as BusinessMetrics | null;
  const failed = [active, launch, expiring].some((result) => result.error) || pendingReviewCount === null;
  const queues = [
    { count: pendingReviewCount ?? 0, title: "Fichas por revisar", text: "Valida los datos y decide si se publica el negocio.", href: "/admin/moderacion?estado=pending", action: "Abrir revisión" },
    { count: launch.count ?? 0, title: "Solicitudes de lanzamiento", text: "Revisa la ficha antes de activar el plan sin cobro.", href: "/admin/membresias?vista=solicitudes", action: "Revisar solicitudes" },
    { count: expiring.count ?? 0, title: "Membresías por vencer", text: "Contacta a proveedores cuyo plan vence en los próximos 30 días.", href: "/admin/membresias?estado=por_vencer", action: "Ver vencimientos" },
  ];
  const pendingQueues = queues.filter((item) => item.count > 0);

  return <WorkspaceFrame width="max-w-none">
    <WorkspaceHeader title="Resumen general" description="Supervisa la actividad y gestión de RancoConecta." />
    {search.launch_payment && <QueryNotice active param="launch_payment" value={search.launch_payment} tone="error">La solicitud ya no se puede aprobar desde aquí. Revisa su estado en Membresías.</QueryNotice>}
    {failed && <DataUnavailable>Algunos indicadores operativos no están disponibles. Comprueba los permisos RLS de administración.</DataUnavailable>}

    <div className="space-y-5">
      <section aria-label="Indicadores operativos" className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat title="Fichas públicas" value={active.error ? null : active.count ?? 0} icon={BriefcaseBusiness} href="/admin/proveedores?estado=activos&verificacion=approved" hint="Gestionar" />
        <Stat title="Pendientes de revisión" value={pendingReviewCount} icon={Eye} href="/admin/moderacion?estado=pending" hint="Revisar" tone="warning" />
        <Stat title="Solicitudes de lanzamiento" value={launch.error ? null : launch.count ?? 0} icon={CreditCard} href="/admin/membresias?vista=solicitudes" hint="Revisar" />
        <Stat title="Vencen en 30 días" value={expiring.error ? null : expiring.count ?? 0} icon={Clock3} href="/admin/membresias?estado=por_vencer" hint="Preparar renovación" tone="warning" />
      </section>

      <section className="rounded-xl border border-slate-200/80 bg-white px-5 py-4" aria-labelledby="admin-queue-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0"><h2 id="admin-queue-title" className="text-base font-semibold text-slate-900">Requiere tu atención</h2>
            {pendingQueues.length === 0 ? <p className="mt-1 text-sm text-slate-500">No hay tareas pendientes ahora.</p> : <p className="mt-1 text-sm text-slate-600">{pendingQueues.length === 1 ? "Una tarea necesita seguimiento." : `${pendingQueues.length} tareas necesitan seguimiento.`}</p>}
          </div>
          <Link href="/admin/auditoria" className="shrink-0 text-sm font-medium text-emerald-800 hover:underline">Actividad administrativa</Link>
        </div>
        {pendingQueues.length === 1 && <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-amber-50/70 px-3.5 py-3">
          <p className="min-w-0 text-sm text-slate-800"><strong className="tabular-nums text-amber-900">{pendingQueues[0].count.toLocaleString("es-CL")}</strong> {pendingQueues[0].title.toLowerCase()}. <span className="text-slate-600">{pendingQueues[0].text}</span></p>
          <Link href={pendingQueues[0].href} className="shrink-0 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-50">{pendingQueues[0].action}</Link>
        </div>}
        {pendingQueues.length > 1 && <ul className="mt-2 divide-y divide-slate-100">{pendingQueues.map((item) => <li key={item.href} className="flex min-w-0 flex-wrap items-center justify-between gap-3 py-3 last:pb-0">
          <div className="flex min-w-0 items-center gap-3"><span className="min-w-8 rounded-lg bg-amber-50 px-2 py-1 text-center text-sm font-semibold tabular-nums text-amber-900">{item.count.toLocaleString("es-CL")}</span><div className="min-w-0"><h3 className="text-sm font-medium text-slate-900">{item.title}</h3><p className="mt-0.5 text-sm text-slate-600">{item.text}</p></div></div>
          <Link href={item.href} className="shrink-0 text-sm font-semibold text-emerald-800 hover:underline">{item.action}</Link>
        </li>)}</ul>}
      </section>

      {metricsResult.error || !metrics ? <DataUnavailable>Las métricas comerciales no están disponibles. Comprueba que la migración 013 esté aplicada y que la función de resumen esté activa.</DataUnavailable> : <>
        <section className="min-w-0 rounded-xl border border-slate-200/80 bg-white p-5" aria-labelledby="traffic-title">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0"><h2 id="traffic-title" className="text-lg font-semibold text-slate-900">Visitas e interacción</h2><p className="mt-1 max-w-3xl text-sm leading-5 text-slate-600">Actividad registrada en los últimos {metrics.period_days} días. Las visitas generales cuentan Inicio y Empresas; no representan visitantes únicos.</p></div>
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label="Período de estadísticas" className="inline-flex rounded-lg bg-slate-100 p-1">{[7, 30, 90].map((days) => <Link key={days} href={`/admin?dias=${days}${search.exclude_qa === "1" ? "&exclude_qa=1" : ""}`} aria-current={periodDays === days ? "true" : undefined} className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${periodDays === days ? "bg-white text-emerald-800 shadow-sm ring-1 ring-slate-200/80" : "text-slate-600 hover:text-slate-900"}`}>{days} días</Link>)}</div>
              <Link href={`/admin?dias=${periodDays}${search.exclude_qa === "1" ? "" : "&exclude_qa=1"}`} aria-pressed={search.exclude_qa === "1"} className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${search.exclude_qa === "1" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>{search.exclude_qa === "1" ? "QA-SEED excluidos" : "Excluir QA-SEED"}</Link>
              <span className="text-xs text-slate-500">Fuente: Supabase</span>
            </div>
          </div>

          <div className="mt-5 grid min-w-0 grid-cols-1 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
            <ActivityMetric label="Visitas públicas" value={metrics.page_views} icon={Eye} hint="Inicio y Empresas" />
            <ActivityMetric label="Vistas de ficha" value={metrics.profile_views} icon={BriefcaseBusiness} hint="Perfiles de proveedores" />
            <ActivityMetric label="Clics en WhatsApp" value={metrics.whatsapp_clicks} icon={MessageCircle} hint="Intención de contacto" />
            <ActivityMetric label="Cotizaciones enviadas" value={metrics.quotes_sent} icon={CreditCard} hint="Solicitudes B2B" />
          </div>

          {(() => {
            const contacts = metrics.whatsapp_clicks + metrics.quotes_sent;
            const rate = metrics.profile_views ? (contacts / metrics.profile_views) * 100 : 0;
            const visualRate = Math.min(Math.max(rate, 0), 100);
            return <div className="mt-4 grid min-w-0 grid-cols-1 gap-3 border-t border-slate-100 pt-4 md:grid-cols-2">
              <div className="min-w-0 rounded-lg border border-slate-200/80 p-4">
                <div className="flex items-start justify-between gap-4"><div><p className="text-sm font-medium text-slate-700">Interacciones por vistas de ficha</p><p className="mt-1 text-xs leading-5 text-slate-500">Contactos registrados respecto de las vistas</p></div><p className="shrink-0 text-2xl font-semibold tabular-nums tracking-tight text-slate-900">{rate.toLocaleString("es-CL", { maximumFractionDigits: 1 })}%</p></div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`Representación visual limitada a 100%; proporción real ${rate.toLocaleString("es-CL", { maximumFractionDigits: 1 })}%`}><div className="h-full rounded-full bg-emerald-700" style={{ width: `${visualRate}%` }} /></div>
                <p className="mt-2 text-sm text-slate-600"><strong className="tabular-nums text-slate-900">{contacts.toLocaleString("es-CL")}</strong> contactos registrados / <strong className="tabular-nums text-slate-900">{metrics.profile_views.toLocaleString("es-CL")}</strong> vistas. Cuenta eventos, no personas únicas ni ventas.</p>
              </div>
              <div className="flex min-w-0 items-center justify-between gap-4 rounded-lg border border-slate-200/80 p-4">
              <div className="flex min-w-0 items-start gap-3"><span className="rounded-lg bg-amber-50 p-2 text-amber-700"><Star size={17} aria-hidden="true" /></span><div className="min-w-0"><p className="text-sm font-medium text-slate-700">Nuevas reseñas visibles</p><p className="mt-1 text-xs leading-5 text-slate-500">Durante los últimos {metrics.period_days} días</p><Link href="/admin/resenas" className="mt-2 inline-flex text-sm font-medium text-emerald-800 hover:underline">Gestionar reseñas</Link></div></div>
                <p className="shrink-0 text-2xl font-semibold tabular-nums tracking-tight text-slate-900">{metrics.visible_reviews.toLocaleString("es-CL")}</p>
              </div>
            </div>;
          })()}
        </section>

        <section className="min-w-0 rounded-xl border border-slate-200/80 bg-white p-5" aria-labelledby="subscriptions-title">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="subscriptions-title" className="text-lg font-semibold text-slate-900">Planes e ingresos</h2><p className="mt-1 text-sm leading-5 text-slate-600">Membresías vigentes y cobros realmente confirmados; los valores estimados se muestran aparte.</p></div><Link href="/admin/membresias" className="text-sm font-medium text-emerald-800 hover:underline">Gestionar membresías</Link></div>
          <div className="mt-5 grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="min-w-0 rounded-lg border border-slate-200/80 p-4">
              <h3 className="text-sm font-semibold text-slate-800">Fichas públicas por plan vigente</h3>
              {metrics.plan_breakdown.length ? <dl className="mt-4 grid grid-cols-2 gap-2 text-center sm:grid-cols-3">{metrics.plan_breakdown.map((plan) => <div key={plan.code} className="min-w-0 rounded-lg bg-slate-50 p-3"><dt className="truncate text-xs text-slate-600" title={plan.name}>{plan.name}</dt><dd className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{plan.count.toLocaleString("es-CL")}</dd>{plan.expiring_30_days > 0 && <dd className="mt-1 text-xs text-amber-800">{plan.expiring_30_days} vencen pronto</dd>}</div>)}</dl> : <p className="mt-4 text-sm text-slate-500">No hay planes activos configurados.</p>}
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-sm"><span className="text-slate-600">Vencen en 30 días <strong className="ml-1 tabular-nums text-slate-900">{metrics.expiring_30_days.toLocaleString("es-CL")}</strong></span><span className="text-slate-600">Vencidas o inactivas <strong className="ml-1 tabular-nums text-slate-900">{metrics.expired_memberships.toLocaleString("es-CL")}</strong></span></div>
            </div>
            <div className="min-w-0 rounded-lg border border-slate-200/80 p-4">
              <h3 className="text-sm font-semibold text-slate-800">Recaudación confirmada</h3>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"><div className="min-w-0"><p className="text-xs text-slate-600">Acumulada</p><p className="mt-1 break-words text-2xl font-semibold tabular-nums tracking-tight text-slate-900">{formatClp(metrics.confirmed_revenue_total_clp)}</p><p className="mt-1 text-xs text-slate-500">{metrics.confirmed_payments_total.toLocaleString("es-CL")} pagos aprobados</p></div><div className="min-w-0"><p className="text-xs text-slate-600">Últimos 30 días</p><p className="mt-1 break-words text-2xl font-semibold tabular-nums tracking-tight text-slate-900">{formatClp(metrics.confirmed_revenue_period_clp)}</p><p className="mt-1 text-xs text-slate-500">{metrics.confirmed_payments_period.toLocaleString("es-CL")} pagos aprobados</p></div></div>
              <p className="mt-4 border-t border-slate-100 pt-3 text-sm leading-5 text-slate-600">Valor de lista de membresías pagadas vigentes: <strong className="tabular-nums text-slate-900">{formatClp(metrics.active_plan_value_clp)}</strong>. Es una estimación al precio actual, no dinero recaudado.</p>
              {metrics.pending_payment_requests > 0 && <p className="mt-2 text-xs text-amber-800">Hay {metrics.pending_payment_requests.toLocaleString("es-CL")} pagos o solicitudes pendientes; no se incluyen en la recaudación.</p>}
              {metrics.rejected_payment_requests > 0 && <p className="mt-1 text-xs text-rose-700">{metrics.rejected_payment_requests.toLocaleString("es-CL")} pagos fueron rechazados o cancelados.</p>}
            </div>
          </div>
        </section>

        <section className="grid min-w-0 grid-cols-1 gap-4 rounded-xl border border-slate-200/80 bg-white p-5 md:grid-cols-2" aria-label="Distribución de proveedores vigentes">
          <Breakdown title="Proveedores por categoría" rows={metrics.providers_by_category} />
          <Breakdown title="Proveedores por localidad principal" rows={metrics.providers_by_location} />
        </section>

        <section className="min-w-0 rounded-xl border border-slate-200/80 bg-white p-5" aria-labelledby="top-providers-title">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="top-providers-title" className="text-lg font-semibold text-slate-900">Proveedores con más vistas</h2><p className="mt-1 text-sm text-slate-600">Según la actividad registrada en los últimos {metrics.period_days} días.</p></div><Link href="/admin/proveedores" className="text-sm font-medium text-emerald-800 hover:underline">Ver proveedores</Link></div>
          {metrics.top_providers.length ? <div className="mt-3 divide-y divide-slate-100">{metrics.top_providers.map((provider, index) => <div key={provider.id} className="grid min-w-0 grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 py-3 first:pt-0 last:pb-0 sm:grid-cols-[2rem_minmax(0,1fr)_repeat(3,5.5rem)]"><span className="text-sm font-semibold tabular-nums text-slate-400">{index + 1}</span><div className="min-w-0"><Link href={`/proveedor/${provider.slug}`} className="block truncate text-sm font-semibold text-slate-900 hover:text-emerald-800 hover:underline">{provider.business_name}</Link><p className="mt-0.5 truncate text-xs text-slate-500">{[provider.category_name, provider.location_name].filter(Boolean).join(" · ")}</p></div><span className="text-right text-sm font-medium tabular-nums text-slate-800">{provider.profile_views.toLocaleString("es-CL")} <span className="hidden text-xs font-normal text-slate-500 sm:inline">vistas</span></span><span className="hidden text-right text-sm tabular-nums text-slate-700 sm:block">{provider.whatsapp_clicks.toLocaleString("es-CL")} <span className="text-xs text-slate-500">contactos</span></span><span className="hidden text-right text-sm tabular-nums text-slate-700 sm:block">{provider.quotes_sent.toLocaleString("es-CL")} <span className="text-xs text-slate-500">cotiz.</span></span></div>)}</div> : <p className="mt-3 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">Todavía no hay vistas o interacciones registradas para fichas públicas en este período.</p>}
        </section>
      </>}
    </div>
  </WorkspaceFrame>;
}
