import Link from "next/link";
import { BarChart3, BriefcaseBusiness, CreditCard, Eye, FileText, Star } from "lucide-react";
import { DataUnavailable, Notice, PanelNav, SubmitButton, WorkspaceFrame, WorkspaceHeader, WorkspaceSection } from "@/components/workspace/WorkspaceUI";
import { requireAdmin } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { approveLaunchActivationAction } from "@/app/actions/sprint3";
import { QueryNotice } from "@/components/workspace/QueryNotice";
import { publicPlanVisibilityFilter } from "@/lib/queries/provider-visibility";

function Stat({ title, value, icon }: { title: string; value: number | null; icon: "provider" | "quote" | "review" | "event" }) {
  const Icon = icon === "provider" ? BriefcaseBusiness : icon === "quote" ? FileText : icon === "review" ? Star : Eye;
  return <article className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-4 md:p-5"><div className="flex min-h-10 items-start justify-between gap-3"><p className="max-w-[15rem] text-sm leading-5 text-slate-600">{title}</p><Icon size={18} className="shrink-0 text-emerald-700" /></div><p className="mt-3 text-3xl font-semibold tabular-nums text-slate-900">{value === null ? "—" : value.toLocaleString("es-CL")}</p></article>;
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
    <WorkspaceHeader title="Administración" description="Resumen operativo del directorio y accesos a moderación, catálogos y auditoría." />
    {search.launch_payment === "approved" && <QueryNotice active param="launch_payment" value={search.launch_payment}>La membresía de lanzamiento quedó activada.</QueryNotice>}
    {search.launch_payment && search.launch_payment !== "approved" && <QueryNotice active param="launch_payment" value={search.launch_payment} tone="error">{search.launch_payment === "service" ? "La aprobación no está disponible porque falta configurar el acceso administrativo a Supabase." : "No pudimos aprobar la solicitud de lanzamiento. Actualiza el panel e inténtalo nuevamente."}</QueryNotice>}
    {failed && <DataUnavailable>Algunos contadores están pendientes de los permisos de lectura del Sprint 3. No se reemplazan con datos de ejemplo.</DataUnavailable>}
    <div className="flex flex-col gap-6 lg:flex-row"><PanelNav kind="admin" /><div className="min-w-0 flex-1 space-y-7">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-label="Métricas globales">
        <Stat title="Proveedores activos" value={active.error ? null : active.count ?? 0} icon="provider" />
        <Stat title="Pendientes de verificación" value={pending.error ? null : pending.count ?? 0} icon="provider" />
        <Stat title="Cotizaciones B2B" value={quotes.error ? null : quotes.count ?? 0} icon="quote" />
        <Stat title="Reseñas registradas" value={reviews.error ? null : reviews.count ?? 0} icon="review" />
        <Stat title="Eventos registrados" value={events.error ? null : events.count ?? 0} icon="event" />
      </div>
      <WorkspaceSection title="Revisión pendiente" description="La moderación usa el estado de verificación que ya está guardado en cada ficha.">
        <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-2xl font-semibold tabular-nums text-[#0F172A]">{pending.error ? "—" : (pending.count ?? 0).toLocaleString("es-CL")}</p><p className="mt-1 text-sm text-[#475569]">proveedores esperan revisión</p></div><Link href="/admin/moderacion?estado=pending" className="rounded-md bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534]">Abrir moderación</Link></div>
      </WorkspaceSection>
      <WorkspaceSection title="Solicitudes de membresía de lanzamiento" description="Estas solicitudes no generan cobros. Aprueba cada una para activar el periodo solicitado.">
        {launchRequestError ? <DataUnavailable>No se pudieron consultar las solicitudes pendientes.</DataUnavailable> : !launchRequests.length ? <p className="text-sm text-[#64748B]">No hay solicitudes de lanzamiento pendientes.</p> : <div className="divide-y divide-[#E2E8F0]">{launchRequests.map((request) => <div key={request.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-semibold text-[#0F172A]">{providerNames.get(request.provider_id) ?? "Proveedor"} · {request.plan_type === "annual" ? "Plan anual" : "Plan semestral"}</p><p className="mt-1 text-sm text-[#64748B]">{profileNames.get(request.user_id) ?? "Cuenta"} · {new Intl.DateTimeFormat("es-CL", { dateStyle: "medium" }).format(new Date(request.created_at))}</p></div><form action={approveLaunchActivationAction}><input type="hidden" name="request_id" value={request.id} /><SubmitButton pendingLabel="Activando…">Aprobar y activar</SubmitButton></form></div>)}</div>}
      </WorkspaceSection>
      <WorkspaceSection title="Accesos operativos" description="Abre la herramienta correspondiente para resolver revisiones y mantener la operación del directorio.">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"><Link href="/admin/moderacion" className="rounded-xl border border-slate-200/90 p-4 transition-colors hover:border-emerald-600 hover:bg-emerald-50/40"><h3 className="font-semibold text-slate-900">Moderación</h3><p className="mt-1 text-sm text-slate-600">Revisar fichas, aprobar negocios y moderar reseñas.</p></Link><Link href="/admin/membresias" className="rounded-xl border border-slate-200/90 p-4 transition-colors hover:border-emerald-600 hover:bg-emerald-50/40"><h3 className="font-semibold text-slate-900">Membresías</h3><p className="mt-1 text-sm text-slate-600">Asignar un plan y administrar su fecha de vigencia.</p></Link><article className="flex gap-3 rounded-xl border border-slate-200/90 p-4"><CreditCard size={18} className="mt-0.5 shrink-0 text-emerald-700" /><div><h3 className="font-semibold text-slate-900">Catálogos y planes</h3><p className="mt-1 text-sm text-slate-600">Mantener la oferta y cobertura del directorio.</p><div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-emerald-800"><Link href="/admin/categorias" className="hover:underline">Categorías</Link><Link href="/admin/ubicaciones" className="hover:underline">Ubicaciones</Link><Link href="/admin/planes" className="hover:underline">Planes</Link></div></div></article></div>
      </WorkspaceSection>
      <WorkspaceSection title="Auditoría administrativa" description="Consulta las acciones de moderación y cambios de catálogo registrados."><Link href="/admin/auditoria" className="inline-flex items-center gap-2 text-sm font-semibold text-[#15803D] hover:underline"><BarChart3 size={16} /> Ver registros de auditoría</Link></WorkspaceSection>
      <Notice>Las decisiones administrativas se validan de nuevo en el servidor. Las acciones quedan disponibles solo para perfiles con rol admin.</Notice>
    </div></div>
  </WorkspaceFrame>;
}
