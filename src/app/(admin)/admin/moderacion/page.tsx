import Link from "next/link";
import { redirect } from "next/navigation";
import { LegacyReviewsRedirect } from "@/components/admin/LegacyReviewsRedirect";
import { AdminTablePagination } from "@/components/admin/AdminTablePagination";
import { DataUnavailable, EmptyState, WorkspaceFrame, WorkspaceHeader, WorkspaceSection, formatDate } from "@/components/workspace/WorkspaceUI";
import { isPublicProvider } from "@/lib/queries/provider-visibility";
import { isQaProvider, verificationLabel } from "@/lib/admin/labels";
import { requireAdmin } from "@/lib/auth/guards";
import { QueryNotice } from "@/components/workspace/QueryNotice";

const states = [["pending", "Pendientes"], ["approved", "Verificados"], ["rejected", "Rechazados"], ["suspended", "Suspendidos"]] as const;
type Filters = { estado?: string; q?: string; categoria?: string; ubicacion?: string; orden?: string; qa?: string; pagina?: string; limite?: string; error?: string; actualizado?: string };

function addProviderFilters<T extends { ilike: (column: "business_name", pattern: string) => T; eq: (column: "category_id" | "main_location_id", value: string) => T; not: (column: "business_name", operator: "ilike", value: string) => T; or: (filters: string) => T }>(query: T, filters: { q: string; categoria?: string; ubicacion?: string; qa: string }) {
  if (filters.q) query = query.ilike("business_name", `%${filters.q.replace(/[%_]/g, "\\$&")}%`);
  if (filters.categoria) query = query.eq("category_id", filters.categoria);
  if (filters.ubicacion) query = query.eq("main_location_id", filters.ubicacion);
  if (filters.qa === "excluir") query = query.not("business_name", "ilike", "%[QA-SEED]%").or("admin_notes.is.null,admin_notes.not.ilike.%[QA-SEED]%");
  return query;
}

function hrefWith(path: string, filters: Record<string, string | undefined>, changes: Record<string, string | null>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  for (const [key, value] of Object.entries(changes)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

export default async function AdminModerationPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const [{ supabase }, search] = await Promise.all([requireAdmin("/admin/moderacion"), searchParams]);
  const selected = states.some(([value]) => value === search.estado) ? search.estado! : "pending";
  const q = (search.q ?? "").trim().slice(0, 100);
  const category = search.categoria;
  const location = search.ubicacion;
  const order = search.orden === "recientes" ? "recientes" : "antiguas";
  const qa = search.qa === "excluir" ? "excluir" : "incluir";
  const pageSize = [10, 25, 50].includes(Number(search.limite)) ? Number(search.limite) : 25;
  const page = Math.max(1, Number.parseInt(search.pagina ?? "1", 10) || 1);
  const [{ data: categories, error: categoryError }, { data: locations, error: locationError }] = await Promise.all([
    supabase.from("categories").select("id,name").order("sort_order").order("name"),
    supabase.from("locations").select("id,name").order("sort_order").order("name"),
  ]);
  let providerQuery = supabase.from("providers").select("id,business_name,slug,category_id,main_location_id,verification_status,is_active,plan_tier,subscription_status,subscription_expires_at,admin_notes,created_at", { count: "exact" }).eq("verification_status", selected).order("created_at", { ascending: order === "antiguas" });
  providerQuery = addProviderFilters(providerQuery, { q, categoria: category, ubicacion: location, qa });
  const { data: providers, count, error } = await providerQuery.range((page - 1) * pageSize, page * pageSize - 1);
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const nowMs = new Date().getTime();
  const [counts, categoryCounts] = await Promise.all([
    Promise.all(states.map(async ([state]) => {
      if (state === selected) return [state, total] as const;
      let countQuery = supabase.from("providers").select("id", { count: "exact", head: true }).eq("verification_status", state);
      countQuery = addProviderFilters(countQuery, { q, categoria: category, ubicacion: location, qa });
      const result = await countQuery;
      return [state, result.error ? null : result.count ?? 0] as const;
    })),
    Promise.resolve(new Map((categories ?? []).map((item) => [item.id, item.name]))),
  ]);
  if (total > 0 && page > pages) redirect(hrefWith("/admin/moderacion", { estado: selected, q: q || undefined, categoria: category, ubicacion: location, orden: order, qa, limite: String(pageSize) }, { pagina: String(pages) }));
  const countByState = new Map(counts);
  const locationNames = new Map((locations ?? []).map((item) => [item.id, item.name]));
  const activeFilters = { estado: selected, q: q || undefined, categoria: category, ubicacion: location, orden: order, qa, limite: String(pageSize) };
  const qaHref = hrefWith("/admin/moderacion", activeFilters, { qa: qa === "excluir" ? "incluir" : "excluir", pagina: "1" });

  return <WorkspaceFrame width="max-w-none">
    <LegacyReviewsRedirect />
    <WorkspaceHeader title="Moderación y verificación" description="Revisa las solicitudes y controla la publicación de proveedores." />
    {search.error && <QueryNotice active param="error" value={search.error} tone="error">{search.error === "service" ? "La acción administrativa no está disponible en este entorno." : search.error === "audit" ? "La decisión se aplicó, pero no pudo registrarse en auditoría." : "No pudimos guardar la decisión. Revisa los permisos y vuelve a intentarlo."}</QueryNotice>}
    {search.actualizado && <QueryNotice active param="actualizado" value={search.actualizado}>La moderación quedó registrada.</QueryNotice>}
    {categoryError || locationError ? <DataUnavailable>No se pudieron consultar las opciones de categoría o ubicación.</DataUnavailable> : null}
    <WorkspaceSection title="Solicitudes de proveedores" description="Abre cada ficha para revisar los antecedentes y registrar una decisión.">
      <nav aria-label="Estados de verificación" className="mb-4 flex flex-wrap gap-2">{states.map(([value, label]) => { const tabFilters = { ...activeFilters, pagina: undefined }; const stateCount = countByState.get(value); return <Link key={value} href={hrefWith("/admin/moderacion", tabFilters, { estado: value, pagina: "1" })} aria-current={selected === value ? "page" : undefined} className={`inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${selected === value ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>{label}{stateCount !== null && stateCount !== undefined && stateCount > 0 && <span className={`rounded-full px-1.5 py-0.5 text-xs tabular-nums ${value === "pending" ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-700"}`}>{stateCount}</span>}</Link>; })}</nav>
      <form action="/admin/moderacion" method="get" className="mb-4 grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6 xl:items-end">
        <input type="hidden" name="estado" value={selected} /><input type="hidden" name="pagina" value="1" /><input type="hidden" name="limite" value={pageSize} />
        <label className="text-sm font-medium text-slate-700 xl:col-span-2">Buscar proveedor<input name="q" defaultValue={q} placeholder="Nombre comercial · Enter para buscar" className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20" /></label>
        <label className="text-sm font-medium text-slate-700">Categoría<select name="categoria" defaultValue={category ?? ""} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="">Todas</option>{(categories ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="text-sm font-medium text-slate-700">Ubicación<select name="ubicacion" defaultValue={location ?? ""} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="">Todas</option>{(locations ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="text-sm font-medium text-slate-700">Orden de solicitud<select name="orden" defaultValue={order} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="antiguas">Más antiguas</option><option value="recientes">Más recientes</option></select></label>
        <div className="flex items-center gap-2 xl:col-span-6"><button className="h-10 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800">Aplicar filtros</button><Link href={qaHref} className={`inline-flex h-10 items-center rounded-lg border px-3 text-sm font-medium ${qa === "excluir" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>{qa === "excluir" ? "Incluir QA-SEED" : "Excluir QA-SEED"}</Link>{(q || category || location || order !== "antiguas" || qa !== "incluir") && <Link href={hrefWith("/admin/moderacion", { estado: selected }, { pagina: "1" })} className="inline-flex h-10 items-center rounded-lg border border-slate-200 px-3 text-sm text-slate-600 hover:bg-slate-50">Limpiar</Link>}<span aria-live="polite" className="ml-auto text-sm text-slate-500">{total.toLocaleString("es-CL")} resultados</span></div>
      </form>
      {error ? <DataUnavailable>No se pudieron consultar las solicitudes de moderación.</DataUnavailable> : !providers?.length ? <EmptyState title="No hay solicitudes en este estado">Ajusta los filtros o selecciona otra pestaña para continuar.</EmptyState> : <div className="overflow-x-auto rounded-lg border border-slate-200/80"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-slate-50 text-xs font-semibold text-slate-600"><tr>{["Proveedor", "Categoría", "Ubicación principal", "Solicitud", "En espera", "Estado", "Acción"].map((label) => <th key={label} scope="col" className="px-3.5 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{providers.map((provider) => {
        const created = new Date(provider.created_at);
        const waitDays = Math.max(0, Math.floor((nowMs - created.getTime()) / 86400000));
        const qaRecord = isQaProvider(provider);
        const visible = isPublicProvider(provider);
        return <tr key={provider.id} className="hover:bg-slate-50/60">
          <td className="max-w-64 px-3.5 py-3"><div className="flex min-w-0 items-center gap-2"><Link href={`/admin/moderacion/${provider.id}?${new URLSearchParams({ estado: selected, ...(q ? { q } : {}), ...(category ? { categoria: category } : {}), ...(location ? { ubicacion: location } : {}), orden: order, qa, pagina: String(page), limite: String(pageSize) })}`} className="truncate font-semibold text-slate-900 hover:text-emerald-800 hover:underline">{provider.business_name}</Link>{qaRecord && <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">QA</span>}</div></td>
          <td className="max-w-48 truncate px-3.5 py-3 text-slate-700">{categoryCounts.get(provider.category_id) ?? "Sin categoría"}</td>
          <td className="max-w-44 truncate px-3.5 py-3 text-slate-600">{locationNames.get(provider.main_location_id) ?? "Sin localidad"}</td>
          <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">{formatDate(provider.created_at)}</td>
          <td className="whitespace-nowrap px-3.5 py-3 tabular-nums text-slate-700">{selected === "pending" ? `${waitDays} ${waitDays === 1 ? "día" : "días"}` : "—"}</td>
          <td className="px-3.5 py-3"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${provider.verification_status === "pending" ? "bg-amber-50 text-amber-900" : provider.verification_status === "approved" ? "bg-emerald-50 text-emerald-800" : provider.verification_status === "rejected" ? "bg-rose-50 text-rose-800" : "bg-slate-100 text-slate-700"}`}>{verificationLabel(provider.verification_status)}</span>{visible && <span className="ml-1.5 whitespace-nowrap text-xs text-slate-500">Pública</span>}</td>
          <td className="px-3.5 py-3"><Link href={`/admin/moderacion/${provider.id}?${new URLSearchParams({ estado: selected, ...(q ? { q } : {}), ...(category ? { categoria: category } : {}), ...(location ? { ubicacion: location } : {}), orden: order, qa, pagina: String(page), limite: String(pageSize) })}`} className="inline-flex min-h-9 items-center rounded-lg border border-slate-200 px-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">Revisar</Link></td>
        </tr>;
      })}</tbody></table></div>}
      {providers?.length ? <AdminTablePagination pathname="/admin/moderacion" page={page} pageSize={pageSize} total={total} params={{ ...activeFilters, pagina: undefined }} label="solicitudes" /> : null}
    </WorkspaceSection>
  </WorkspaceFrame>;
}
