import Link from "next/link";
import { ArrowUpRight, BriefcaseBusiness, Eye, FileText, Star } from "lucide-react";
import { DataUnavailable, PanelNav, SubmitButton, WorkspaceFrame, WorkspaceHeader } from "@/components/workspace/WorkspaceUI";
import { requireAdmin } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { approveLaunchActivationAction } from "@/app/actions/sprint3";
import { QueryNotice } from "@/components/workspace/QueryNotice";
import { publicPlanVisibilityFilter } from "@/lib/queries/provider-visibility";

function Stat({ title, value, icon, href, hint }: { title: string; value: number | null; icon: "provider" | "quote" | "review" | "event"; href?: string; hint: string }) {
  const Icon = icon === "provider" ? BriefcaseBusiness : icon === "quote" ? FileText : icon === "review" ? Star : Eye;
  const contents = <>
    <div className="flex items-center justify-between gap-3"><p className="truncate whitespace-nowrap text-sm font-medium text-slate-600">{title}</p><Icon size={18} className="shrink-0 text-emerald-700" /></div>
    <div className="mt-4 flex items-end justify-between gap-3"><p className="text-3xl font-semibold tabular-nums tracking-tight text-slate-900">{value === null ? "—" : value.toLocaleString("es-CL")}</p><span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">{hint}{href && <ArrowUpRight size={14} aria-hidden="true" />}</span></div>
  </>;
  const className = `block min-w-0 rounded-xl border border-slate-200/80 bg-white p-5 ${href ? "transition-colors hover:border-emerald-300 hover:bg-emerald-50/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600" : ""}`;
  return href ? <Link href={href} className={className}>{contents}</Link> : <article className={className}>{contents}</article>;
}

export default async function AdminDashboardPage({ searchParams }: { searchParams: Promise<{ launch_payment?: string }> }) {
  const { supabase } = await requireAdmin("/admin");
  const search = await searchParams;
  const [active, pending, quotes, reviews, events] = await Promise.all([
    supabase.from("providers").select("id", { count: "exact", head: true }).eq("is_active", true).eq("verification_status", "approved").or(publicPlanVisibilityFilter()),
    supabase.from("providers").select("id", { count: "exact", head: true }).eq("verification_status", "pending"),
    supabase.from("b2b_quotes").select("id", { count: "exact", head: true }),
    supabase.from("reviews").select("id", { count: "exact", head: true }),
    supabase.from("analytics_events").select("id", { count: "exact", head: true }),
  ]);
  const failed = [active, pending, quotes, reviews, events].some((result) => result.error);
  let launchRequests: { id: string; provider_id: string; user_id: string; plan_type: string; created_at: string }[] = [];
  let launchRequestError = false;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.from("subscription_payments").select("id, provider_id, user_id, plan_type, created_at").eq("status", "pending_activation").order("created_at", { ascending: true }).limit(50);
    if (error) launchRequestError = true;
    launchRequests = data ?? [];
  } catch { launchRequestError = true; }
  const providerIds = [...new Set(launchRequests.map((item) => item.provider_id))];
  const userIds = [...new Set(launchRequests.map((item) => item.user_id))];
  let providerNames = new Map<string, string>();
  let profileNames = new Map<string, string>();
  if (!launchRequestError && providerIds.length) {
    const admin = createAdminClient();
    const [{ data: providers }, { data: profiles }] = await Promise.all([
      admin.from("providers").select("id, business_name").in("id", providerIds),
      admin.from("profiles").select("id, full_name, email").in("id", userIds),
    ]);
    providerNames = new Map((providers ?? []).map((item) => [item.id, item.business_name]));
    profileNames = new Map((profiles ?? []).map((item) => [item.id, item.full_name || item.email]));
  }
  return <WorkspaceFrame width="max-w-[1360px]">
    <WorkspaceHeader title="Administración" description="Actividad del directorio y tareas que requieren atención." />
    {search.launch_payment === "approved" && <QueryNotice active param="launch_payment" value={search.launch_payment}>La membresía de lanzamiento quedó activada.</QueryNotice>}
    {search.launch_payment && search.launch_payment !== "approved" && <QueryNotice active param="launch_payment" value={search.launch_payment} tone="error">{search.launch_payment === "service" ? "La aprobación no está disponible porque falta configurar el acceso administrativo a Supabase." : "No pudimos aprobar la solicitud de lanzamiento. Actualiza el panel e inténtalo nuevamente."}</QueryNotice>}
    {failed && <DataUnavailable>Algunos contadores están pendientes de los permisos de lectura del Sprint 3. No se reemplazan con datos de ejemplo.</DataUnavailable>}
    <div className="flex flex-col gap-6 lg:flex-row"><PanelNav kind="admin" /><div className="min-w-0 flex-1 space-y-5">
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Métricas globales">
        <Stat title="Proveedores activos" value={active.error ? null : active.count ?? 0} icon="provider" href="/admin/membresias" hint="Ver proveedores" />
        <Stat title="Cotizaciones B2B" value={quotes.error ? null : quotes.count ?? 0} icon="quote" hint="Total recibido" />
        <Stat title="Reseñas registradas" value={reviews.error ? null : reviews.count ?? 0} icon="review" href="/admin/moderacion?resena_estado=visible" hint="Moderar reseñas" />
        <Stat title="Eventos registrados" value={events.error ? null : events.count ?? 0} icon="event" hint="Actividad global" />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-xl border border-slate-200/80 bg-white p-5" aria-labelledby="pending-review-title">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="pending-review-title" className="text-base font-semibold text-slate-900">Revisión pendiente</h2><p className="mt-1 text-sm leading-5 text-slate-600">Fichas nuevas que esperan validación.</p></div>{!pending.error && (pending.count ?? 0) > 0 && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold tabular-nums text-amber-800">{pending.count} pendientes</span>}</div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">{pending.error ? <p className="text-sm text-slate-600">No se pudo consultar la cantidad pendiente.</p> : (pending.count ?? 0) > 0 ? <p className="text-sm font-medium text-slate-700">{pending.count === 1 ? "1 proveedor espera revisión" : `${pending.count} proveedores esperan revisión`}</p> : <p className="text-sm text-slate-500">No hay fichas pendientes. Todo al día.</p>}{!pending.error && (pending.count ?? 0) > 0 && <Link href="/admin/moderacion?estado=pending" className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800">Revisar fichas<ArrowUpRight size={15} aria-hidden="true" /></Link>}</div>
        </section>
        <section className="rounded-xl border border-slate-200/80 bg-white p-5" aria-labelledby="launch-requests-title">
          <div><h2 id="launch-requests-title" className="text-base font-semibold text-slate-900">Solicitudes de membresía</h2><p className="mt-1 text-sm leading-5 text-slate-600">Activaciones de lanzamiento sin cobro.</p></div>
          {launchRequestError ? <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-amber-800">No se pudieron consultar las solicitudes. Revisa el acceso administrativo a Supabase.</p> : !launchRequests.length ? <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-500">No hay solicitudes pendientes.</p> : <div className="mt-3 max-h-80 divide-y divide-slate-100 overflow-y-auto pr-1">{launchRequests.map((request) => <div key={request.id} className="flex flex-wrap items-center justify-between gap-3 py-3 last:pb-0"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900">{providerNames.get(request.provider_id) ?? "Proveedor"} · {request.plan_type === "annual" ? "Plan anual" : "Plan semestral"}</p><p className="mt-1 text-sm text-slate-600">{profileNames.get(request.user_id) ?? "Cuenta"} · {new Intl.DateTimeFormat("es-CL", { dateStyle: "medium" }).format(new Date(request.created_at))}</p></div><form action={approveLaunchActivationAction}><input type="hidden" name="request_id" value={request.id} /><SubmitButton pendingLabel="Activando…">Aprobar y activar</SubmitButton></form></div>)}</div>}
        </section>
      </div>
    </div></div>
  </WorkspaceFrame>;
}
