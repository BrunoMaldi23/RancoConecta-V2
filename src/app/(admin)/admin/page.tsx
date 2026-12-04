import Link from "next/link";
import { ArrowUpRight, BriefcaseBusiness, Clock3, CreditCard, Eye, MessageCircle, Star, UsersRound } from "lucide-react";
import { DataUnavailable, PanelNav, WorkspaceFrame, WorkspaceHeader } from "@/components/workspace/WorkspaceUI";
import { requireAdmin } from "@/lib/auth/guards";
import { QueryNotice } from "@/components/workspace/QueryNotice";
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

function Stat({ title, value, icon, href, hint }: { title: string; value: number | null; icon: "provider" | "review" | "membership" | "expiry"; href: string; hint: string }) {
  const Icon = icon === "provider" ? BriefcaseBusiness : icon === "review" ? UsersRound : icon === "membership" ? CreditCard : Clock3;
  return <Link href={href} className="group block min-w-0 rounded-xl border border-slate-200/80 bg-white p-5 transition-colors hover:border-emerald-300 hover:bg-emerald-50/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
    <div className="flex items-center justify-between gap-3"><p className="truncate whitespace-nowrap text-sm font-medium text-slate-600">{title}</p><Icon size={18} className="shrink-0 text-emerald-700" /></div>
    <div className="mt-4 flex items-end justify-between gap-3"><p className="text-3xl font-semibold tabular-nums tracking-tight text-slate-900">{value === null ? "—" : value.toLocaleString("es-CL")}</p><span className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 group-hover:text-emerald-800">{hint}<ArrowUpRight size={14} aria-hidden="true" /></span></div>
  </Link>;
}

function NumberTile({ label, value, icon: Icon, hint }: { label: string; value: number; icon: typeof Eye; hint?: string }) {
  return <div className="min-w-0 rounded-lg bg-slate-50 p-4">
    <div className="flex items-center gap-2 text-sm font-medium text-slate-600"><Icon size={16} className="shrink-0 text-emerald-700" />{label}</div>
    <p className="mt-3 text-2xl font-semibold tabular-nums tracking-tight text-slate-900">{value.toLocaleString("es-CL")}</p>
    {hint && <p className="mt-1 break-words text-xs leading-5 text-slate-500">{hint}</p>}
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
  const { supabase } = await requireAdmin("/admin");
  const search = await searchParams;
  const periodDays = [7, 30, 90].includes(Number(search.dias)) ? Number(search.dias) : 30;
  const now = new Date();
  const [active, pending, launch, expiring, metricsResult] = await Promise.all([
    supabase.from("providers").select("id", { count: "exact", head: true }).eq("is_active", true).eq("verification_status", "approved").or(publicPlanVisibilityFilter()),
    supabase.from("providers").select("id", { count: "exact", head: true }).eq("verification_status", "pending"),
    supabase.from("subscription_payments").select("id", { count: "exact", head: true }).eq("status", "pending_activation"),
    supabase.from("providers").select("id", { count: "exact", head: true }).eq("subscription_status", "active").gt("subscription_expires_at", now.toISOString()).lte("subscription_expires_at", new Date(now.getTime() + 30 * 86400000).toISOString()),
    supabase.rpc("admin_business_metrics", { p_days: periodDays, p_exclude_qa: search.exclude_qa === "1" }),
  ]);
  const metrics = metricsResult.data as unknown as BusinessMetrics | null;
  const failed = [active, pending, launch, expiring].some((result) => result.error);
  const queues = [
    { count: pending.count ?? 0, title: "Fichas por revisar", text: "Validar los datos y decidir si se publica el negocio.", href: "/admin/moderacion?estado=pending", action: "Abrir revisión" },
    { count: launch.count ?? 0, title: "Solicitudes de lanzamiento", text: "Revisar la ficha antes de activar el plan sin cobro.", href: "/admin/membresias?vista=solicitudes", action: "Revisar solicitudes" },
    { count: expiring.count ?? 0, title: "Membresías por vencer", text: "Contactar a proveedores cuyo plan vence en los próximos 30 días.", href: "/admin/membresias?estado=por_vencer", action: "Ver vencimientos" },
  ];

  return <WorkspaceFrame width="max-w-none">
    <WorkspaceHeader title="Resumen general" description="Supervisa la actividad y gestión de RancoConecta." />
    {search.launch_payment && <QueryNotice active param="launch_payment" value={search.launch_payment} tone="error">La solicitud ya no se puede aprobar desde aquí. Revisa su estado en Membresías.</QueryNotice>}
    {failed && <DataUnavailable>Algunos indicadores operativos no están disponibles. Comprueba los permisos RLS de administración.</DataUnavailable>}
    <div className="flex min-w-0 flex-col gap-6 lg:flex-row"><PanelNav kind="admin" /><div className="min-w-0 flex-1 space-y-6">
      <section aria-label="Indicadores operativos" className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat title="Fichas públicas" value={active.error ? null : active.count ?? 0} icon="provider" href="/admin/proveedores?estado=activos&verificacion=approved" hint="Gestionar" />
        <Stat title="Pendientes de revisión" value={pending.error ? null : pending.count ?? 0} icon="review" href="/admin/moderacion?estado=pending" hint="Revisar" />
        <Stat title="Solicitudes de lanzamiento" value={launch.error ? null : launch.count ?? 0} icon="membership" href="/admin/membresias?vista=solicitudes" hint="Revisar" />
        <Stat title="Vencen en 30 días" value={expiring.error ? null : expiring.count ?? 0} icon="expiry" href="/admin/membresias?estado=por_vencer" hint="Preparar renovación" />
      </section>

      {metricsResult.error || !metrics ? <DataUnavailable>Las métricas comerciales no están disponibles. Comprueba que la migración 013 esté aplicada y que la función de resumen esté activa.</DataUnavailable> : <>
        <section className="min-w-0 rounded-xl border border-slate-200/80 bg-white p-5" aria-labelledby="traffic-title">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="traffic-title" className="text-lg font-semibold text-slate-900">Visitas e interacción</h2><p className="mt-1 text-sm leading-5 text-slate-600">Actividad registrada en los últimos {metrics.period_days} días. Las visitas generales cuentan Inicio y Empresas; no representan visitantes únicos.</p></div><div className="flex flex-wrap items-center gap-2"><div role="group" aria-label="Período de estadísticas" className="inline-flex rounded-lg border border-slate-200 bg-white p-1">{[7, 30, 90].map((days) => <Link key={days} href={`/admin?dias=${days}${search.exclude_qa === "1" ? "&exclude_qa=1" : ""}`} aria-current={periodDays === days ? "true" : undefined} className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${periodDays === days ? "bg-emerald-50 text-emerald-800" : "text-slate-600 hover:bg-slate-50"}`}>{days} días</Link>)}</div><Link href={`/admin?dias=${periodDays}${search.exclude_qa === "1" ? "" : "&exclude_qa=1"}`} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">{search.exclude_qa === "1" ? "Incluir QA-SEED" : "Excluir QA-SEED"}</Link><span className="rounded-full bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600">Datos de Supabase</span></div></div>
          <div className="mt-5 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <NumberTile label="Visitas públicas" value={metrics.page_views} icon={Eye} hint="Inicio y Empresas" />
            <NumberTile label="Vistas de ficha" value={metrics.profile_views} icon={BriefcaseBusiness} hint="Perfiles de proveedores" />
            <NumberTile label="Clics en WhatsApp" value={metrics.whatsapp_clicks} icon={MessageCircle} hint="Intención de contacto" />
            <NumberTile label="Cotizaciones enviadas" value={metrics.quotes_sent} icon={CreditCard} hint="Solicitudes B2B" />
          </div>
          <p className="mt-3 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Interacciones por vistas de ficha: <strong className="tabular-nums">{metrics.profile_views ? (((metrics.whatsapp_clicks + metrics.quotes_sent) / metrics.profile_views) * 100).toLocaleString("es-CL", { maximumFractionDigits: 1 }) : "0"}%</strong> ({metrics.whatsapp_clicks + metrics.quotes_sent} contactos registrados / {metrics.profile_views} vistas). Cuenta eventos, no personas únicas.</p>
          <p className="mt-3 inline-flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600"><Star size={15} className="text-amber-600" />Reseñas visibles nuevas en el período: <strong className="tabular-nums text-slate-900">{metrics.visible_reviews.toLocaleString("es-CL")}</strong></p>
          <div className="mt-5 border-t border-slate-100 pt-4">
            <h3 className="text-sm font-semibold text-slate-800">Fichas con más vistas</h3>
            {metrics.top_providers.length ? <div className="mt-3 divide-y divide-slate-100">{metrics.top_providers.map((provider, index) => <div key={provider.id} className="grid min-w-0 grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 py-3 first:pt-0 last:pb-0 sm:grid-cols-[2rem_minmax(0,1fr)_repeat(3,5.5rem)]"><span className="text-sm font-semibold tabular-nums text-slate-400">{index + 1}</span><div className="min-w-0"><Link href={`/proveedor/${provider.slug}`} className="block truncate text-sm font-semibold text-slate-900 hover:text-emerald-800 hover:underline">{provider.business_name}</Link><p className="mt-0.5 truncate text-xs text-slate-500">{[provider.category_name, provider.location_name].filter(Boolean).join(" · ")}</p></div><span className="text-right text-sm font-medium tabular-nums text-slate-800">{provider.profile_views.toLocaleString("es-CL")} <span className="hidden text-xs font-normal text-slate-500 sm:inline">vistas</span></span><span className="hidden text-right text-sm tabular-nums text-slate-700 sm:block">{provider.whatsapp_clicks.toLocaleString("es-CL")} <span className="text-xs text-slate-500">contactos</span></span><span className="hidden text-right text-sm tabular-nums text-slate-700 sm:block">{provider.quotes_sent.toLocaleString("es-CL")} <span className="text-xs text-slate-500">cotiz.</span></span></div>)}</div> : <p className="mt-3 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">Todavía no hay vistas o interacciones registradas para fichas públicas en este período.</p>}
          </div>
        </section>

        <section className="min-w-0 rounded-xl border border-slate-200/80 bg-white p-5" aria-labelledby="subscriptions-title">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="subscriptions-title" className="text-lg font-semibold text-slate-900">Planes e ingresos</h2><p className="mt-1 text-sm leading-5 text-slate-600">Membresías vigentes y cobros realmente confirmados; los valores estimados se muestran aparte.</p></div><Link href="/admin/membresias" className="text-sm font-medium text-emerald-800 hover:underline">Gestionar membresías</Link></div>
          <div className="mt-5 grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="min-w-0 rounded-lg border border-slate-200/70 p-4">
              <h3 className="text-sm font-semibold text-slate-800">Fichas públicas por plan vigente</h3>
              {metrics.plan_breakdown.length ? <dl className="mt-4 grid grid-cols-2 gap-2 text-center sm:grid-cols-3">{metrics.plan_breakdown.map((plan) => <div key={plan.code} className="min-w-0 rounded-lg bg-slate-50 p-3"><dt className="truncate text-xs text-slate-600" title={plan.name}>{plan.name}</dt><dd className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{plan.count.toLocaleString("es-CL")}</dd>{plan.expiring_30_days > 0 && <dd className="mt-1 text-xs text-amber-800">{plan.expiring_30_days} vencen pronto</dd>}</div>)}</dl> : <p className="mt-4 text-sm text-slate-500">No hay planes activos configurados.</p>}
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-sm"><span className="text-slate-600">Vencen en 30 días <strong className="ml-1 tabular-nums text-slate-900">{metrics.expiring_30_days.toLocaleString("es-CL")}</strong></span><span className="text-slate-600">Vencidas o inactivas <strong className="ml-1 tabular-nums text-slate-900">{metrics.expired_memberships.toLocaleString("es-CL")}</strong></span></div>
            </div>
            <div className="min-w-0 rounded-lg border border-slate-200/70 p-4">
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
      </>}

      <section className="rounded-xl border border-slate-200/80 bg-white p-5" aria-labelledby="admin-queue-title">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 pb-4"><div><h2 id="admin-queue-title" className="text-lg font-semibold text-slate-900">Requiere tu atención</h2><p className="mt-1 text-sm leading-5 text-slate-600">Las tareas están agrupadas por decisión; los indicadores enlazan al filtro correspondiente.</p></div><Link href="/admin/auditoria" className="text-sm font-medium text-emerald-800 hover:underline">Ver actividad administrativa</Link></div>
        <ul className="divide-y divide-slate-100">{queues.map((item) => <li key={item.href} className="flex min-w-0 flex-col gap-3 py-4 last:pb-0 sm:flex-row sm:items-center sm:justify-between"><div className="flex min-w-0 items-start gap-3"><span className={`min-w-10 rounded-lg px-2 py-1 text-center text-sm font-semibold tabular-nums ${item.count > 0 ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}>{item.count}</span><div className="min-w-0"><h3 className="font-medium text-slate-900">{item.title}</h3><p className="mt-1 break-words text-sm leading-5 text-slate-600">{item.count > 0 ? item.text : "No hay tareas pendientes en este momento."}</p></div></div>{item.count > 0 && <Link href={item.href} className="shrink-0 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800">{item.action}</Link>}</li>)}</ul>
      </section>
    </div></div>
  </WorkspaceFrame>;
}
