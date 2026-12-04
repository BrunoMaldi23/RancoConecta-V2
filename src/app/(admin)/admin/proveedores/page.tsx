import Link from "next/link";
import { BriefcaseBusiness, ExternalLink, Search } from "lucide-react";
import { DataUnavailable, EmptyState, WorkspaceFrame, WorkspaceHeader, WorkspaceSection } from "@/components/workspace/WorkspaceUI";
import { requireAdmin } from "@/lib/auth/guards";

type Filters = { q?: string; estado?: string; verificacion?: string; categoria?: string; ubicacion?: string; pagina?: string };
const pageSize = 25;

function hrefFor(filters: Filters, page: number) {
  const params = new URLSearchParams({ pagina: String(page) });
  for (const key of ["q", "estado", "verificacion", "categoria", "ubicacion"] as const) if (filters[key]) params.set(key, filters[key]!);
  return `/admin/proveedores?${params.toString()}`;
}

export default async function AdminProvidersPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const [{ supabase }, filters] = await Promise.all([requireAdmin("/admin/proveedores"), searchParams]);
  const q = (filters.q ?? "").trim().slice(0, 100);
  const state = ["todos", "activos", "inactivos"].includes(filters.estado ?? "") ? filters.estado ?? "todos" : "todos";
  const verification = ["todos", "pending", "approved", "rejected", "suspended"].includes(filters.verificacion ?? "") ? filters.verificacion ?? "todos" : "todos";
  const page = Math.max(1, Number.parseInt(filters.pagina ?? "1", 10) || 1);
  const [{ data: categories }, { data: locations }] = await Promise.all([
    supabase.from("categories").select("id,name").order("sort_order").order("name"),
    supabase.from("locations").select("id,name").order("sort_order").order("name"),
  ]);
  let query = supabase.from("providers").select("id,owner_id,business_name,slug,category_id,main_location_id,verification_status,is_active,plan_tier,subscription_status,subscription_expires_at,emits_invoice,created_at,updated_at", { count: "exact" }).order("updated_at", { ascending: false });
  if (q) query = query.or(`business_name.ilike.*${q.replace(/[,%()]/g, " ")}*,slug.ilike.*${q.replace(/[,%()]/g, " ")}*`);
  if (state !== "todos") query = query.eq("is_active", state === "activos");
  if (verification !== "todos") query = query.eq("verification_status", verification);
  if (filters.categoria) query = query.eq("category_id", filters.categoria);
  if (filters.ubicacion) query = query.eq("main_location_id", filters.ubicacion);
  const { data: providers, count, error } = await query.range((page - 1) * pageSize, page * pageSize - 1);
  const pages = Math.max(1, Math.ceil((count ?? 0) / pageSize));
  const [owners, categoryIds, locationIds] = providers?.length ? await Promise.all([
    supabase.from("profiles").select("id,full_name,email").in("id", [...new Set(providers.map((provider) => provider.owner_id))]),
    Promise.resolve({ data: categories?.filter((item) => providers.some((provider) => provider.category_id === item.id)) ?? [] }),
    Promise.resolve({ data: locations?.filter((item) => providers.some((provider) => provider.main_location_id === item.id)) ?? [] }),
  ]) : [{ data: [] }, { data: [] }, { data: [] }];
  const ownerNames = new Map((owners.data ?? []).map((item) => [item.id, item.full_name || item.email]));
  const categoryNames = new Map((categoryIds.data ?? []).map((item) => [item.id, item.name]));
  const locationNames = new Map((locationIds.data ?? []).map((item) => [item.id, item.name]));
  return <WorkspaceFrame width="max-w-none">
    <WorkspaceHeader title="Proveedores" description="Consulta los registros comerciales y su estado de publicación, verificación y membresía." />
    <WorkspaceSection title="Directorio administrativo" description={`${(count ?? 0).toLocaleString("es-CL")} proveedores · la edición de publicación y verificación se realiza desde Moderación.`}>
      <form action="/admin/proveedores" className="mb-5 grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5 xl:items-end">
        <label className="min-w-0 text-sm font-medium text-slate-700 xl:col-span-2">Buscar proveedor<div className="relative mt-1.5"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input name="q" defaultValue={q} placeholder="Nombre comercial o slug" className="h-11 w-full min-w-0 rounded-lg border border-slate-200 px-3 pl-9 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20" /></div></label>
        <label className="text-sm font-medium text-slate-700">Publicación<select name="estado" defaultValue={state} className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="todos">Todos</option><option value="activos">Activos</option><option value="inactivos">Inactivos</option></select></label>
        <label className="text-sm font-medium text-slate-700">Verificación<select name="verificacion" defaultValue={verification} className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="todos">Todos</option><option value="pending">Pendiente</option><option value="approved">Aprobado</option><option value="rejected">Rechazado</option><option value="suspended">Suspendido</option></select></label>
        <div className="grid grid-cols-2 gap-2 xl:col-span-5"><label className="text-sm font-medium text-slate-700">Categoría<select name="categoria" defaultValue={filters.categoria ?? ""} className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="">Todas</option>{(categories ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="text-sm font-medium text-slate-700">Ubicación principal<select name="ubicacion" defaultValue={filters.ubicacion ?? ""} className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="">Todas</option>{(locations ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label></div>
        <button className="h-11 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800">Aplicar filtros</button>
      </form>
      {error ? <DataUnavailable>No pudimos cargar el directorio. Comprueba los permisos administrativos de lectura en Supabase.</DataUnavailable> : !providers?.length ? <EmptyState title="No hay proveedores con estos filtros">Cambia los filtros o limpia la búsqueda para volver al directorio completo.</EmptyState> : <div className="overflow-x-auto rounded-lg border border-slate-200/80"><table className="w-full min-w-[920px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr>{["Proveedor", "Rubro y ubicación", "Responsable", "Publicación", "Verificación", "Membresía", "Acciones"].map((label) => <th key={label} className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{providers.map((provider) => <tr key={provider.id} className="align-middle"><td className="max-w-64 px-4 py-3"><Link href={`/admin/proveedores/${provider.id}`} className="flex items-center gap-2 font-semibold text-slate-900 hover:text-emerald-800"><BriefcaseBusiness size={16} className="shrink-0 text-emerald-700" /><span className="truncate">{provider.business_name}</span></Link><p className="mt-1 truncate pl-6 text-xs text-slate-500">/{provider.slug}</p></td><td className="max-w-56 px-4 py-3"><p className="truncate text-slate-800">{categoryNames.get(provider.category_id) ?? "Sin categoría"}</p><p className="mt-1 truncate text-xs text-slate-500">{locationNames.get(provider.main_location_id) ?? "Sin localidad"}</p></td><td className="max-w-48 px-4 py-3"><span className="block truncate">{ownerNames.get(provider.owner_id) ?? "Perfil sin nombre"}</span>{provider.emits_invoice && <span className="mt-1 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Emite factura</span>}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${provider.is_active ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{provider.is_active ? "Activa" : "Inactiva"}</span></td><td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{provider.verification_status}</span></td><td className="px-4 py-3 text-slate-700">{provider.plan_tier === "free" ? "Base" : provider.subscription_status === "active" && provider.subscription_expires_at && new Date(provider.subscription_expires_at) > new Date() ? "Vigente" : "Sin vigencia"}</td><td className="px-4 py-3"><div className="flex items-center gap-2"><Link href={`/admin/proveedores/${provider.id}`} className="font-medium text-emerald-800 hover:underline">Detalle</Link><Link href={`/proveedor/${provider.slug}`} target="_blank" aria-label={`Abrir ficha pública de ${provider.business_name}`} className="rounded p-1.5 text-slate-500 hover:bg-slate-100"><ExternalLink size={15} /></Link></div></td></tr>)}</tbody></table></div>}
      {(count ?? 0) > 0 && <nav aria-label="Paginación de proveedores" className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm"><span className="text-slate-600">Mostrando {Math.min(count ?? 0, (page - 1) * pageSize + 1)}–{Math.min(count ?? 0, page * pageSize)} de {count}</span><div className="flex gap-2">{page > 1 && <Link href={hrefFor(filters, page - 1)} className="rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50">Anterior</Link>}{page < pages && <Link href={hrefFor(filters, page + 1)} className="rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50">Siguiente</Link>}</div></nav>}
    </WorkspaceSection>
  </WorkspaceFrame>;
}
