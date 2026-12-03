import Link from "next/link";
import { redirect } from "next/navigation";
import { CreditCard, Search } from "lucide-react";
import { approveLaunchActivationAction } from "@/app/actions/sprint3";
import { updateProviderMembershipAction } from "@/app/actions/admin-memberships";
import { QueryNotice } from "@/components/workspace/QueryNotice";
import { DataUnavailable, EmptyState, Field, PanelNav, SubmitButton, WorkspaceFrame, WorkspaceHeader, WorkspaceSection, formatDate } from "@/components/workspace/WorkspaceUI";
import { requireAdmin } from "@/lib/auth/guards";

const pageSize = 25;
const states = ["todos", "vigente", "por_vencer", "vencida", "base"] as const;
type SearchParams = { q?: string; estado?: string; plan?: string; pagina?: string; vista?: string; error?: string; actualizado?: string };

function queryHref(view: string, state: string, plan: string, query: string, page: number) {
  const params = new URLSearchParams({ vista: view, pagina: String(page) });
  if (view === "proveedores" && state !== "todos") params.set("estado", state);
  if (view === "proveedores" && plan !== "todos") params.set("plan", plan);
  if (query) params.set("q", query);
  return `/admin/membresias?${params.toString()}`;
}

export default async function AdminMembershipsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [session, search] = await Promise.all([requireAdmin("/admin/membresias"), searchParams]);
  const { data: planCatalog, error: planCatalogError } = await session.supabase.from("subscription_plans").select("code, name, is_active").order("sort_order");
  const availablePlans = planCatalog ?? [];
  const query = (search.q ?? "").trim().slice(0, 100);
  const view = search.vista === "solicitudes" ? "solicitudes" : "proveedores";
  const state = states.includes(search.estado as (typeof states)[number]) ? search.estado! : "todos";
  const plan = search.plan === "todos" || availablePlans.some((item) => item.code === search.plan) ? search.plan ?? "todos" : "todos";
  const planNames = new Map(availablePlans.map((item) => [item.code, item.name]));
  const page = Math.max(1, Number.parseInt(search.pagina ?? "1", 10) || 1);
  const now = new Date();
  const nowIso = now.toISOString();
  const soonIso = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
  let unavailable = false;
  let providers: { id: string; owner_id: string; business_name: string; slug: string; plan_tier: string; plan_expires_at: string | null; subscription_status: string; subscription_expires_at: string | null }[] = [];
  let requests: { id: string; provider_id: string; user_id: string; plan_type: string; created_at: string; amount_clp: number }[] = [];
  let count = 0;
  const profileById = new Map<string, { full_name: string | null; email: string | null }>();
  const providerById = new Map<string, string>();

  if (view === "proveedores") {
    let providerQuery = session.supabase.from("providers").select("id, owner_id, business_name, slug, plan_tier, plan_expires_at, subscription_status, subscription_expires_at", { count: "exact" }).order("business_name");
    if (query) {
      const safeQuery = query.replace(/[,%()]/g, " ").replace(/\s+/g, " ").trim();
      if (safeQuery) providerQuery = providerQuery.or(`business_name.ilike.*${safeQuery}*,slug.ilike.*${safeQuery}*`);
    }
    if (plan !== "todos") providerQuery = providerQuery.eq("plan_tier", plan);
    if (state === "base") providerQuery = providerQuery.eq("plan_tier", "free");
    if (state === "vigente") providerQuery = providerQuery.eq("subscription_status", "active").gt("subscription_expires_at", nowIso).neq("plan_tier", "free");
    if (state === "por_vencer") providerQuery = providerQuery.eq("subscription_status", "active").gt("subscription_expires_at", nowIso).lte("subscription_expires_at", soonIso).neq("plan_tier", "free");
    if (state === "vencida") providerQuery = providerQuery.neq("plan_tier", "free").or(`subscription_status.neq.active,subscription_expires_at.lte.${nowIso}`);
    const result = await providerQuery.range((page - 1) * pageSize, page * pageSize - 1);
    unavailable = Boolean(result.error);
    providers = result.data ?? [];
    count = result.count ?? 0;
    if (providers.length) {
      const resultProfiles = await session.supabase.from("profiles").select("id, full_name, email").in("id", [...new Set(providers.map((item) => item.owner_id))]);
      for (const profile of resultProfiles.data ?? []) profileById.set(profile.id, { full_name: profile.full_name, email: profile.email });
    }
  } else {
    let requestQuery = session.supabase.from("subscription_payments").select("id, provider_id, user_id, plan_type, created_at, amount_clp", { count: "exact" }).eq("status", "pending_activation").order("created_at", { ascending: true });
    if (query) {
      const safeQuery = query.replace(/[,%()]/g, " ").replace(/\s+/g, " ").trim();
      if (safeQuery) {
        const matches = await session.supabase.from("providers").select("id").ilike("business_name", `%${safeQuery}%`).limit(100);
        const ids = (matches.data ?? []).map((item) => item.id);
        requestQuery = ids.length ? requestQuery.in("provider_id", ids) : requestQuery.eq("provider_id", "00000000-0000-0000-0000-000000000000");
      }
    }
    const result = await requestQuery.range((page - 1) * pageSize, page * pageSize - 1);
    unavailable = Boolean(result.error);
    requests = result.data ?? [];
    count = result.count ?? 0;
    if (requests.length) {
      const [{ data: matchedProviders }, { data: profiles }] = await Promise.all([
        session.supabase.from("providers").select("id, business_name").in("id", [...new Set(requests.map((item) => item.provider_id))]),
        session.supabase.from("profiles").select("id, full_name, email").in("id", [...new Set(requests.map((item) => item.user_id))]),
      ]);
      for (const item of matchedProviders ?? []) providerById.set(item.id, item.business_name);
      for (const profile of profiles ?? []) profileById.set(profile.id, { full_name: profile.full_name, email: profile.email });
    }
  }
  const pages = Math.max(1, Math.ceil(count / pageSize));
  if (count > 0 && page > pages) redirect(queryHref(view, state, plan, query, pages));

  return <WorkspaceFrame width="max-w-[1360px]">
    <WorkspaceHeader title="Membresías de proveedores" description="Revisa vigencias, solicitudes de lanzamiento y cambios de plan. Cada cambio administrativo queda registrado en auditoría." />
    {search.error && <QueryNotice active param="error" value={search.error} tone="error">{search.error === "validation" ? "Selecciona un plan activo y una fecha futura para los planes pagados." : search.error === "provider" ? "No encontramos ese proveedor o la solicitud ya fue resuelta." : search.error === "plan" ? "Ese plan está inactivo y no se puede asignar." : "No se pudo guardar el cambio. Verifica que estén aplicadas las migraciones 010 y 014."}</QueryNotice>}
    {search.actualizado && <QueryNotice active param="actualizado" value={search.actualizado}>La acción se completó y quedó registrada.</QueryNotice>}
    <div className="flex min-w-0 flex-col gap-6 lg:flex-row"><PanelNav kind="admin" /><div className="min-w-0 flex-1">
      <WorkspaceSection title={view === "solicitudes" ? "Solicitudes de lanzamiento" : "Asignaciones"} description={view === "solicitudes" ? "Revisa cada solicitud gratuita y aprueba solo después de validar la ficha." : "Filtra por vigencia y plan. Las asignaciones pagadas requieren fecha de término y se registran en el historial."}>
        <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-100 pb-4">
          <Link href={queryHref("proveedores", "todos", "todos", "", 1)} aria-current={view === "proveedores" ? "page" : undefined} className={`rounded-full border px-4 py-2 text-sm font-medium ${view === "proveedores" ? "border-emerald-700 bg-emerald-50 text-emerald-800" : "border-slate-200/80 text-slate-600 hover:bg-slate-50"}`}>Proveedores</Link>
          <Link href={queryHref("solicitudes", "todos", "todos", "", 1)} aria-current={view === "solicitudes" ? "page" : undefined} className={`rounded-full border px-4 py-2 text-sm font-medium ${view === "solicitudes" ? "border-emerald-700 bg-emerald-50 text-emerald-800" : "border-slate-200/80 text-slate-600 hover:bg-slate-50"}`}>Solicitudes de lanzamiento</Link>
        </div>
        {view === "proveedores" && <nav aria-label="Filtrar membresías por vigencia" className="mb-4 flex flex-wrap gap-2">{states.map((value) => <Link key={value} href={queryHref(view, value, plan, query, 1)} aria-current={state === value ? "page" : undefined} className={`rounded-full border px-3.5 py-2 text-sm ${state === value ? "border-emerald-700 bg-emerald-50 font-medium text-emerald-800" : "border-slate-200/80 text-slate-600 hover:bg-slate-50"}`}>{value === "todos" ? "Todos" : value === "vigente" ? "Vigentes" : value === "por_vencer" ? "Vencen en 30 días" : value === "vencida" ? "Vencidas o inactivas" : "Plan base"}</Link>)}</nav>}
        <form action="/admin/membresias" className="mb-5 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(180px,0.5fr)_auto] sm:items-end"><input type="hidden" name="vista" value={view} />{view === "proveedores" && <><input type="hidden" name="estado" value={state} /><label className="min-w-0 text-sm font-medium text-slate-700">Plan<select name="plan" defaultValue={plan} className="mt-1.5 h-11 w-full rounded-lg border border-slate-200/80 bg-white px-3 text-sm font-normal outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20"><option value="todos">Todos los planes</option>{availablePlans.map((item) => <option key={item.code} value={item.code}>{item.name}{item.is_active ? "" : " · Inactivo"}</option>)}</select></label></>}{planCatalogError && view === "proveedores" && <p role="status" className="text-sm text-amber-800 sm:col-span-3">No se pudo cargar el catálogo de planes; puedes revisar todas las membresías, pero no filtrar por plan.</p>}<label className="min-w-0 text-sm font-medium text-slate-700" htmlFor="membership-q">Buscar {view === "solicitudes" ? "negocio solicitado" : "negocio"}<div className="relative mt-1.5"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input id="membership-q" name="q" defaultValue={query} placeholder="Nombre o slug del negocio" className="h-11 w-full min-w-0 rounded-lg border border-slate-200/80 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20" /></div></label><button className="h-11 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800">Buscar</button></form>
        {unavailable ? <DataUnavailable>{view === "solicitudes" ? "No se pudieron cargar las solicitudes. Comprueba que esté aplicada la migración 010 y el acceso de administrador a pagos." : "No se pudo cargar el listado de proveedores con los permisos actuales de Supabase."}</DataUnavailable> : view === "proveedores" ? !providers.length ? <EmptyState title="No hay proveedores en este filtro">Prueba otro estado o limpia la búsqueda para revisar todas las membresías.</EmptyState> : <div className="space-y-3">{providers.map((provider) => {
          const profile = profileById.get(provider.owner_id);
          const endDate = provider.subscription_expires_at ?? provider.plan_expires_at;
          const dateParts = endDate ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(endDate)) : [];
          const dateValue = endDate ? `${dateParts.find((part) => part.type === "year")?.value}-${dateParts.find((part) => part.type === "month")?.value}-${dateParts.find((part) => part.type === "day")?.value}` : "";
          const active = provider.plan_tier === "free" || provider.subscription_status === "active" && Boolean(endDate && new Date(endDate) > now);
          return <article key={provider.id} className="grid min-w-0 gap-4 rounded-xl border border-slate-200/80 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(340px,0.9fr)] lg:items-center">
            <div className="min-w-0"><div className="flex min-w-0 flex-wrap items-center gap-2"><CreditCard size={17} className="shrink-0 text-emerald-700" /><h2 className="min-w-0 flex-1 break-words font-semibold text-slate-900">{provider.business_name}</h2><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${active ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{provider.plan_tier === "free" ? "Plan base" : active ? "Vigente" : "Vencida o inactiva"}</span></div><p className="mt-1 break-words text-sm leading-5 text-slate-600">{profile?.full_name || profile?.email || "Cuenta sin datos de perfil"} · /{provider.slug}</p><p className="mt-2 break-words text-sm leading-5 text-slate-600">Plan actual: <strong className="font-semibold text-slate-800">{planNames.get(provider.plan_tier) ?? provider.plan_tier}</strong>{endDate && <span> · vence {formatDate(endDate)}</span>}</p></div>
            <form action={updateProviderMembershipAction} className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"><input type="hidden" name="provider_id" value={provider.id} /><input type="hidden" name="q" value={query} /><input type="hidden" name="estado" value={state} /><input type="hidden" name="plan" value={plan} /><input type="hidden" name="pagina" value={page} /><label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-slate-700">Nuevo plan<select name="plan_tier" defaultValue={provider.plan_tier} className="h-11 min-w-0 rounded-lg border border-slate-200/80 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20"><option value="free">Base</option>{availablePlans.filter((item) => item.code !== "free" && item.is_active).map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}{provider.plan_tier !== "free" && !availablePlans.some((item) => item.code === provider.plan_tier && item.is_active) && <option value={provider.plan_tier}>{planNames.get(provider.plan_tier) ?? provider.plan_tier} · Inactivo</option>}</select></label><Field label="Vigente hasta" name="expires_at" type="date" defaultValue={dateValue} /><SubmitButton pendingLabel="Actualizando…" confirmMessage="¿Confirmas el cambio de plan y vigencia? La acción quedará registrada en auditoría." className="w-full px-3 sm:w-auto"><span className="whitespace-nowrap">Guardar plan</span></SubmitButton></form>
          </article>;
        })}</div> : !requests.length ? <EmptyState title="No hay solicitudes pendientes">Las solicitudes de lanzamiento nuevas aparecerán aquí para revisión.</EmptyState> : <div className="divide-y divide-slate-100">{requests.map((request) => <article key={request.id} className="flex min-w-0 flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><h2 className="break-words font-semibold text-slate-900">{providerById.get(request.provider_id) ?? "Proveedor"} · {planNames.get(request.plan_type) ?? `Plan ${request.plan_type}`}</h2><p className="mt-1 break-words text-sm leading-5 text-slate-600">{profileById.get(request.user_id)?.full_name || profileById.get(request.user_id)?.email || "Cuenta"} · Solicitud {formatDate(request.created_at)} · $0 CLP</p></div><form action={approveLaunchActivationAction}><input type="hidden" name="request_id" value={request.id} /><input type="hidden" name="pagina" value={page} /><input type="hidden" name="q" value={query} /><SubmitButton pendingLabel="Activando…" confirmMessage="¿Aprobar y activar esta solicitud de lanzamiento? La membresía quedará vigente y el proveedor será notificado.">Aprobar y activar</SubmitButton></form></article>)}</div>}
        {count > 0 && <nav aria-label="Paginación de membresías" className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm"><span className="text-slate-600">Mostrando {Math.min(count, (page - 1) * pageSize + 1)}–{Math.min(count, page * pageSize)} de {count}</span><div className="flex gap-2">{page > 1 && <Link href={queryHref(view, state, plan, query, page - 1)} className="rounded-lg border border-slate-200/80 px-3 py-2 hover:bg-slate-50">Anterior</Link>}{page < pages && <Link href={queryHref(view, state, plan, query, page + 1)} className="rounded-lg border border-slate-200/80 px-3 py-2 hover:bg-slate-50">Siguiente</Link>}</div></nav>}
      </WorkspaceSection>
    </div></div>
  </WorkspaceFrame>;
}
