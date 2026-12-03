import { CreditCard, Search } from "lucide-react";
import { updateProviderMembershipAction } from "@/app/actions/admin-memberships";
import { QueryNotice } from "@/components/workspace/QueryNotice";
import { DataUnavailable, EmptyState, Field, PanelNav, SubmitButton, WorkspaceFrame, WorkspaceHeader, WorkspaceSection, formatDate } from "@/components/workspace/WorkspaceUI";
import { requireAdmin } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { Notice } from "@/components/workspace/WorkspaceUI";

type SearchParams = { q?: string; error?: string; actualizado?: string };

export default async function AdminMembershipsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [session, search] = await Promise.all([requireAdmin("/admin/membresias"), searchParams]);
  const query = search.q?.trim() ?? "";
  let unavailable = false;
  let canManage = true;
  let providers: { id: string; owner_id: string; business_name: string; slug: string; plan_tier: string; plan_expires_at: string | null; subscription_status: string; subscription_expires_at: string | null }[] = [];
  let profiles = new Map<string, { full_name: string | null; email: string | null }>();
  try {
    let dataClient: typeof session.supabase;
    try { dataClient = createAdminClient(); }
    catch { dataClient = session.supabase; canManage = false; }
    let providerQuery = dataClient.from("providers").select("id, owner_id, business_name, slug, plan_tier, plan_expires_at, subscription_status, subscription_expires_at").order("business_name").limit(300);
    if (query) providerQuery = providerQuery.ilike("business_name", `%${query.replace(/[%_]/g, "\\$&")}%`);
    const result = await providerQuery;
    if (result.error) unavailable = true;
    providers = result.data ?? [];
    if (providers.length) {
      const profileResult = await dataClient.from("profiles").select("id, full_name, email").in("id", [...new Set(providers.map((item) => item.owner_id))]);
      profiles = new Map((profileResult.data ?? []).map((item) => [item.id, { full_name: item.full_name, email: item.email }]));
    }
  } catch { unavailable = true; }

  return <WorkspaceFrame width="max-w-[1360px]">
    <WorkspaceHeader title="Membresías de proveedores" description="Consulta el plan vigente y administra asignaciones con una fecha de término. Cada cambio queda registrado en auditoría." />
    {search.error && <QueryNotice active param="error" value={search.error} tone="error">{search.error === "validation" ? "Selecciona un plan y una fecha futura para los planes pagados." : search.error === "service" ? "No se pudo completar el cambio porque falta SUPABASE_SERVICE_ROLE_KEY en el entorno servidor. Configúrala en Vercel → Settings → Environment Variables (Production) y vuelve a desplegar." : search.error === "audit" ? "La membresía se actualizó, pero el evento no pudo guardarse en auditoría. Revisa la migración 004 y la política Admins record audit log." : search.error === "provider" ? "No encontramos ese proveedor." : "No se pudo guardar la membresía. Revisa la configuración de Supabase."}</QueryNotice>}
    {search.actualizado && <QueryNotice active param="actualizado" value={search.actualizado}>La membresía del proveedor quedó actualizada.</QueryNotice>}
    {!canManage && <Notice tone="warning">Lectura disponible mediante tu sesión de administrador y RLS. Para asignar o cambiar membresías, configura SUPABASE_SERVICE_ROLE_KEY en el servidor; las políticas actuales bloquean escrituras directas desde el cliente autenticado.</Notice>}
    <div className="flex flex-col gap-6 lg:flex-row"><PanelNav kind="admin" /><div className="min-w-0 flex-1">
      <WorkspaceSection title="Asignaciones" description="Los planes pagados mantienen la ficha publicada hasta la fecha de vencimiento, si también está aprobada.">
        <form action="/admin/membresias" className="mb-5 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"><label className="min-w-0 text-sm font-medium text-slate-700" htmlFor="membership-q">Buscar proveedor<div className="relative mt-1.5"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input id="membership-q" name="q" defaultValue={query} placeholder="Nombre del negocio" className="h-11 w-full min-w-0 rounded-lg border border-slate-200/80 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20" /></div></label><button className="h-11 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800">Buscar</button></form>
        {unavailable ? <DataUnavailable>La lista de membresías requiere SUPABASE_SERVICE_ROLE_KEY.</DataUnavailable> : !providers.length ? <EmptyState title="No encontramos proveedores">Ajusta la búsqueda o registra una ficha antes de asignar un plan.</EmptyState> : <div className="space-y-3">{providers.map((provider) => {
          const profile = profiles.get(provider.owner_id);
          const endDate = provider.subscription_expires_at ?? provider.plan_expires_at;
          const dateValue = endDate ? new Date(endDate).toISOString().slice(0, 10) : "";
          const active = provider.plan_tier === "free" || provider.subscription_status === "active" && Boolean(endDate && new Date(endDate) > new Date());
          return <article key={provider.id} className="grid min-w-0 gap-4 rounded-xl border border-slate-200/80 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(340px,0.9fr)] lg:items-center">
            <div className="min-w-0"><div className="flex min-w-0 flex-wrap items-center gap-2"><CreditCard size={17} className="shrink-0 text-emerald-700" /><h2 className="min-w-0 flex-1 break-words font-semibold text-slate-900">{provider.business_name}</h2><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${active ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{active ? "Vigente" : "Vencida o inactiva"}</span></div><p className="mt-1 break-words text-sm leading-5 text-slate-600">{profile?.full_name || profile?.email || "Cuenta sin datos de perfil"}</p><p className="mt-2 break-words text-sm leading-5 text-slate-600">Plan actual: <strong className="font-semibold text-slate-800">{provider.plan_tier === "semiannual" ? "Semestral" : provider.plan_tier === "annual" ? "Anual" : "Base"}</strong>{endDate && <span> · vence {formatDate(endDate)}</span>}</p></div>
            {canManage ? <form action={updateProviderMembershipAction} className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"><input type="hidden" name="provider_id" value={provider.id} /><label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-slate-700">Nuevo plan<select name="plan_tier" defaultValue={provider.plan_tier} className="h-11 min-w-0 rounded-lg border border-slate-200/80 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20"><option value="free">Base</option><option value="semiannual">Semestral</option><option value="annual">Anual</option></select></label><Field label="Vigente hasta" name="expires_at" type="date" defaultValue={dateValue} /><SubmitButton pendingLabel="Actualizando…" className="w-full px-3 sm:w-auto"><span className="whitespace-nowrap">Guardar plan</span></SubmitButton></form> : <p className="break-words text-sm leading-5 text-slate-600">Edición deshabilitada hasta configurar la clave de servicio.</p>}
          </article>;
        })}</div>}
      </WorkspaceSection>
    </div></div>
  </WorkspaceFrame>;
}
