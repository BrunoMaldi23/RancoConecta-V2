import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BriefcaseBusiness, ExternalLink, Search } from "lucide-react";
import { AdminTablePagination } from "@/components/admin/AdminTablePagination";
import { DataUnavailable, EmptyState, WorkspaceFrame, WorkspaceHeader, WorkspaceSection } from "@/components/workspace/WorkspaceUI";
import { isPublicProvider } from "@/lib/queries/provider-visibility";
import { isQaProvider, planLabel, verificationLabel } from "@/lib/admin/labels";
import { requireAdmin } from "@/lib/auth/guards";

type Filters = { q?: string; estado?: string; verificacion?: string; categoria?: string; ubicacion?: string; plan?: string; qa?: string; pagina?: string; limite?: string };
const verifyStates = ["pending", "approved", "rejected", "suspended"] as const;

function statusBadgeClass(status: string) {
  if (status === "approved") return "bg-emerald-50 text-emerald-800";
  if (status === "pending") return "bg-amber-50 text-amber-900";
  if (status === "rejected") return "bg-rose-50 text-rose-800";
  if (status === "suspended") return "bg-slate-200 text-slate-700";
  return "bg-slate-100 text-slate-700";
}

export default async function AdminProvidersPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const [{ supabase }, filters] = await Promise.all([requireAdmin("/admin/proveedores"), searchParams]);
  const q = (filters.q ?? "").trim().slice(0, 100);
  const publication = ["todos", "activos", "inactivos"].includes(filters.estado ?? "") ? filters.estado ?? "todos" : "todos";
  const verification = ["todos", ...verifyStates].includes(filters.verificacion ?? "") ? filters.verificacion ?? "todos" : "todos";
  const qa = ["incluir", "excluir", "solo"].includes(filters.qa ?? "") ? filters.qa! : "incluir";
  const pageSize = [10, 25, 50].includes(Number(filters.limite)) ? Number(filters.limite) : 25;
  const page = Math.max(1, Number.parseInt(filters.pagina ?? "1", 10) || 1);

  const [{ data: categories, error: categoriesError }, { data: locations, error: locationsError }, { data: plans, error: plansError }] = await Promise.all([
    supabase.from("categories").select("id,name").order("sort_order").order("name"),
    supabase.from("locations").select("id,name").order("sort_order").order("name"),
    supabase.from("subscription_plans").select("code,name").order("sort_order").order("name"),
  ]);

  let query = supabase.from("providers").select("id,owner_id,business_name,slug,category_id,main_location_id,verification_status,is_active,plan_tier,subscription_status,subscription_expires_at,emits_invoice,avatar_url,admin_notes,created_at,updated_at", { count: "exact" }).order("updated_at", { ascending: false });
  if (q) {
    const safe = q.replace(/[,%()]/g, " ").replace(/\s+/g, " ").trim();
    query = query.or(`business_name.ilike.*${safe}*,slug.ilike.*${safe}*`);
  }
  if (publication !== "todos") query = query.eq("is_active", publication === "activos");
  if (verification !== "todos") query = query.eq("verification_status", verification);
  if (filters.categoria) query = query.eq("category_id", filters.categoria);
  if (filters.ubicacion) query = query.eq("main_location_id", filters.ubicacion);
  if (filters.plan) query = query.eq("plan_tier", filters.plan);
  if (qa === "excluir") query = query.not("business_name", "ilike", "%[QA-SEED]%").or("admin_notes.is.null,admin_notes.not.ilike.%[QA-SEED]%");
  else if (qa === "solo") query = query.or("business_name.ilike.%[QA-SEED]%,admin_notes.ilike.%[QA-SEED]%");

  const { data: providers, count, error } = await query.range((page - 1) * pageSize, page * pageSize - 1);
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total > 0 && page > pages) redirect(`/admin/proveedores?${new URLSearchParams({ ...Object.fromEntries(Object.entries(filters).filter((entry): entry is [string, string] => Boolean(entry[1]))), pagina: String(pages), limite: String(pageSize) }).toString()}`);

  const ids = (providers ?? []).map((provider) => provider.id);
  const ownersSet = [...new Set((providers ?? []).map((provider) => provider.owner_id))];
  const [owners, photos] = await Promise.all([
    ownersSet.length ? supabase.from("profiles").select("id,full_name,email").in("id", ownersSet) : Promise.resolve({ data: [], error: null }),
    ids.length ? supabase.from("provider_photos").select("provider_id,storage_path").in("provider_id", ids).eq("is_cover", true) : Promise.resolve({ data: [], error: null }),
  ]);
  const ownerNames = new Map((owners.data ?? []).map((owner) => [owner.id, owner.full_name || owner.email]));
  const coverPaths = new Map((photos.data ?? []).map((photo) => [photo.provider_id, photo.storage_path]));
  const categoryNames = new Map((categories ?? []).map((item) => [item.id, item.name]));
  const locationNames = new Map((locations ?? []).map((item) => [item.id, item.name]));
  const planNames = (plans ?? []).map((plan) => ({ code: plan.code, name: plan.name }));
  const hasFilters = Boolean(q || publication !== "todos" || verification !== "todos" || filters.categoria || filters.ubicacion || filters.plan || qa !== "incluir");
  const params: Record<string, string | undefined> = {
    q: q || undefined,
    estado: publication !== "todos" ? publication : undefined,
    verificacion: verification !== "todos" ? verification : undefined,
    categoria: filters.categoria,
    ubicacion: filters.ubicacion,
    plan: filters.plan,
    qa: qa !== "incluir" ? qa : undefined,
  };

  return <WorkspaceFrame width="max-w-none">
    <WorkspaceHeader title="Proveedores" description="Consulta los registros comerciales y su estado de publicación, verificación y membresía." />
    <WorkspaceSection title="Directorio administrativo" description={`${total.toLocaleString("es-CL")} proveedores${hasFilters ? " con los filtros actuales" : " registrados"} · Las decisiones de publicación se gestionan en Moderación.`}>
      <form action="/admin/proveedores" method="get" className="mb-4 grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6 xl:items-end">
        <input type="hidden" name="pagina" value="1" />
        <input type="hidden" name="limite" value={pageSize} />
        <label className="min-w-0 text-sm font-medium text-slate-700 xl:col-span-2">Buscar proveedor<div className="relative mt-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input name="q" defaultValue={q} placeholder="Nombre comercial o slug · Enter para buscar" className="h-10 w-full min-w-0 rounded-lg border border-slate-200 px-3 pl-9 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20" /></div></label>
        <label className="text-sm font-medium text-slate-700">Publicación<select name="estado" defaultValue={publication} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="todos">Todas</option><option value="activos">Activas</option><option value="inactivos">No publicadas</option></select></label>
        <label className="text-sm font-medium text-slate-700">Verificación<select name="verificacion" defaultValue={verification} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="todos">Todas</option><option value="pending">Pendientes</option><option value="approved">Verificadas</option><option value="rejected">Rechazadas</option><option value="suspended">Suspendidas</option></select></label>
        <label className="text-sm font-medium text-slate-700">Membresía<select name="plan" defaultValue={filters.plan ?? ""} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="">Todos los planes</option><option value="free">Base</option>{planNames.filter((plan) => plan.code !== "free").map((plan) => <option key={plan.code} value={plan.code}>{plan.name}</option>)}</select></label>
        <label className="text-sm font-medium text-slate-700">Registros de prueba<select name="qa" defaultValue={qa} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="incluir">Incluir todos</option><option value="excluir">Excluir QA-SEED</option><option value="solo">Solo QA-SEED</option></select></label>
        <label className="text-sm font-medium text-slate-700 xl:col-span-2">Categoría<select name="categoria" defaultValue={filters.categoria ?? ""} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="">Todas las categorías</option>{(categories ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="text-sm font-medium text-slate-700 xl:col-span-2">Ubicación principal<select name="ubicacion" defaultValue={filters.ubicacion ?? ""} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="">Todas las ubicaciones</option>{(locations ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <div className="flex min-w-0 items-center gap-2 xl:col-span-2"><button className="h-10 shrink-0 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800">Aplicar</button>{hasFilters && <Link href="/admin/proveedores" className="inline-flex h-10 shrink-0 items-center rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">Limpiar</Link>}<p aria-live="polite" className="ml-auto truncate text-sm text-slate-500">{total.toLocaleString("es-CL")} resultados</p></div>
      </form>
      {error || categoriesError || locationsError || plansError || owners.error || photos.error ? <DataUnavailable>No pudimos cargar el directorio completo. Comprueba los permisos administrativos de lectura en Supabase.</DataUnavailable> : !providers?.length ? <EmptyState title={hasFilters ? "No hay coincidencias" : "Todavía no hay proveedores"}>{hasFilters ? <span>Prueba otros filtros o <Link href="/admin/proveedores" className="font-semibold text-emerald-800 underline">limpia la búsqueda</Link>.</span> : "Los registros comerciales aparecerán aquí cuando se creen."}</EmptyState> : <div className="overflow-x-auto rounded-lg border border-slate-200/80"><table className="w-full min-w-[960px] text-left text-sm"><thead className="bg-slate-50 text-xs font-semibold text-slate-600"><tr>{["Proveedor", "Rubro y ubicación", "Responsable", "Publicación", "Verificación", "Membresía", "Acciones"].map((label) => <th key={label} scope="col" className="px-3.5 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{providers.map((provider) => {
        const qaRecord = isQaProvider(provider);
        const avatar = provider.avatar_url || (coverPaths.has(provider.id) ? supabase.storage.from("portfolio").getPublicUrl(coverPaths.get(provider.id)!).data.publicUrl : null);
        const visible = isPublicProvider(provider);
        const verificationClass = statusBadgeClass(provider.verification_status);
        const publicationText = provider.verification_status === "suspended" ? "Suspendida" : visible ? "Activa" : "No publicada";
        const paidPlanActive = provider.subscription_status === "active" && Boolean(provider.subscription_expires_at && new Date(provider.subscription_expires_at) > new Date());
        const memberText = provider.plan_tier === "free" ? "Base" : `${planLabel(provider.plan_tier, planNames)} · ${paidPlanActive ? "Vigente" : "Vencida"}`;
        return <tr key={provider.id} className="align-middle hover:bg-slate-50/60">
          <td className="max-w-64 px-3.5 py-3"><Link href={`/admin/proveedores/${provider.id}`} className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"><span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-emerald-50 text-emerald-800">{avatar ? <Image src={avatar} alt="" fill unoptimized sizes="36px" className="object-cover" /> : <BriefcaseBusiness size={16} aria-hidden="true" />}</span><span className="min-w-0"><span className="flex min-w-0 items-center gap-1.5"><span className="truncate font-semibold text-slate-900">{provider.business_name}</span>{qaRecord && <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">QA-SEED</span>}</span></span></Link></td>
          <td className="max-w-56 px-3.5 py-3"><p className="truncate font-medium text-slate-800">{categoryNames.get(provider.category_id) ?? "Sin categoría"}</p><p className="mt-0.5 truncate text-xs text-slate-500">{locationNames.get(provider.main_location_id) ?? "Sin localidad"}</p></td>
          <td className="max-w-48 px-3.5 py-3"><span className="block truncate text-slate-700">{ownerNames.get(provider.owner_id) ?? "Perfil sin nombre"}</span>{provider.emits_invoice && <span className="mt-1 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Emite factura</span>}</td>
          <td className="px-3.5 py-3"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${provider.is_active && visible ? "bg-emerald-50 text-emerald-800" : provider.verification_status === "suspended" ? "bg-rose-50 text-rose-800" : "bg-slate-100 text-slate-700"}`}>{publicationText}</span></td>
          <td className="px-3.5 py-3"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${verificationClass}`}>{verificationLabel(provider.verification_status)}</span></td>
          <td className="max-w-40 px-3.5 py-3 text-slate-700"><span className="block truncate" title={memberText}>{memberText}</span></td>
          <td className="px-3.5 py-3"><div className="flex items-center gap-2"><Link href={`/admin/proveedores/${provider.id}`} className="whitespace-nowrap font-medium text-emerald-800 hover:underline">Ver detalle</Link>{visible && <Link href={`/proveedor/${provider.slug}`} target="_blank" rel="noreferrer" aria-label={`Abrir ficha pública de ${provider.business_name}`} className="rounded p-1.5 text-slate-500 hover:bg-slate-100"><ExternalLink size={15} /></Link>}</div></td>
        </tr>;
      })}</tbody></table></div>}
      {providers?.length ? <AdminTablePagination pathname="/admin/proveedores" page={page} pageSize={pageSize} total={total} params={params} label="proveedores" /> : null}
    </WorkspaceSection>
  </WorkspaceFrame>;
}
