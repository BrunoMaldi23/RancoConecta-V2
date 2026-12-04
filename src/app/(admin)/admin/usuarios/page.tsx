import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { AdminTablePagination } from "@/components/admin/AdminTablePagination";
import { DataUnavailable, EmptyState, WorkspaceFrame, WorkspaceHeader, WorkspaceSection, formatDate } from "@/components/workspace/WorkspaceUI";
import { isQaEmail, roleLabel } from "@/lib/admin/labels";
import { requireAdmin } from "@/lib/auth/guards";

type Filters = { q?: string; rol?: string; qa?: string; pagina?: string; limite?: string };

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase("es-CL")).join("") || "U";
}

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const [{ supabase }, filters] = await Promise.all([requireAdmin("/admin/usuarios"), searchParams]);
  const q = (filters.q ?? "").trim().slice(0, 100);
  const role = ["todos", "user", "provider", "admin"].includes(filters.rol ?? "") ? filters.rol ?? "todos" : "todos";
  const qa = filters.qa === "excluir" ? "excluir" : "incluir";
  const pageSize = [10, 25, 50].includes(Number(filters.limite)) ? Number(filters.limite) : 25;
  const page = Math.max(1, Number.parseInt(filters.pagina ?? "1", 10) || 1);
  let query = supabase.from("profiles").select("id,full_name,email,role,created_at,avatar_url", { count: "exact" }).order("created_at", { ascending: false });
  if (role !== "todos") query = query.eq("role", role);
  if (q) {
    const safe = q.replace(/[,%()]/g, " ").replace(/\s+/g, " ").trim();
    query = query.or(`full_name.ilike.*${safe}*,email.ilike.*${safe}*`);
  }
  if (qa === "excluir") query = query.not("email", "ilike", "qa-seed-%@example.invalid");
  const { data: profiles, error, count } = await query.range((page - 1) * pageSize, page * pageSize - 1);
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total > 0 && page > pages) redirect(`/admin/usuarios?${new URLSearchParams({ ...(q ? { q } : {}), ...(role !== "todos" ? { rol: role } : {}), ...(qa !== "incluir" ? { qa } : {}), pagina: String(pages), limite: String(pageSize) })}`);
  const userIds = (profiles ?? []).map((profile) => profile.id);
  const providerResult = userIds.length ? await supabase.from("providers").select("id,owner_id,business_name,slug,verification_status,is_active").in("owner_id", userIds) : { data: [], error: null };
  const providersByOwner = new Map<string, NonNullable<typeof providerResult.data>>();
  for (const provider of providerResult.data ?? []) providersByOwner.set(provider.owner_id, [...(providersByOwner.get(provider.owner_id) ?? []), provider]);
  const filtersForPagination = { q: q || undefined, rol: role !== "todos" ? role : undefined, qa: qa !== "incluir" ? qa : undefined };
  const hasFilters = Boolean(q || role !== "todos" || qa !== "incluir");
  const detailsQuery = new URLSearchParams(Object.fromEntries(Object.entries({ ...filtersForPagination, pagina: String(page), limite: String(pageSize) }).filter((entry): entry is [string, string] => Boolean(entry[1])))).toString();

  return <WorkspaceFrame width="max-w-none">
    <WorkspaceHeader title="Usuarios" description="Consulta las cuentas registradas y sus perfiles comerciales asociados." />
    <WorkspaceSection title="Cuentas registradas" description={`${total.toLocaleString("es-CL")} perfiles${hasFilters ? " con los filtros actuales" : " registrados"} · módulo de consulta de solo lectura.`}>
      <form action="/admin/usuarios" method="get" className="mb-4 grid min-w-0 grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_200px_auto] md:items-end">
        <input type="hidden" name="pagina" value="1" /><input type="hidden" name="limite" value={pageSize} />
        <label className="min-w-0 text-sm font-medium text-slate-700">Buscar por nombre o correo<div className="relative mt-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input name="q" defaultValue={q} placeholder="Nombre o correo · Enter para buscar" className="h-10 w-full rounded-lg border border-slate-200 px-3 pl-9 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20" /></div></label>
        <label className="text-sm font-medium text-slate-700">Rol<select name="rol" defaultValue={role} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="todos">Todos los roles</option><option value="user">Usuario</option><option value="provider">Proveedor</option><option value="admin">Administración</option></select></label>
        <div className="flex flex-wrap items-center gap-2"><button className="h-10 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800">Buscar</button><Link href={`/admin/usuarios?${new URLSearchParams({ pagina: "1", limite: String(pageSize), qa: qa === "excluir" ? "incluir" : "excluir", ...(q ? { q } : {}), ...(role !== "todos" ? { rol: role } : {}) })}`} className={`inline-flex h-10 items-center rounded-lg border px-3 text-sm font-medium ${qa === "excluir" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>{qa === "excluir" ? "Incluir QA-SEED" : "Excluir QA-SEED"}</Link>{hasFilters && <Link href="/admin/usuarios" className="inline-flex h-10 items-center rounded-lg border border-slate-200 px-3 text-sm text-slate-600 hover:bg-slate-50">Limpiar</Link>}<span aria-live="polite" className="ml-auto text-sm text-slate-500">{total.toLocaleString("es-CL")} resultados</span></div>
      </form>
      {error || providerResult.error ? <DataUnavailable>No se pudieron consultar las cuentas y sus proveedores asociados. Revisa las políticas de lectura para administradores.</DataUnavailable> : !profiles?.length ? <EmptyState title={hasFilters ? "No hay cuentas con estos filtros" : "Todavía no hay cuentas registradas"}>Prueba otra búsqueda o cambia el rol seleccionado.</EmptyState> : <div className="overflow-x-auto rounded-lg border border-slate-200/80"><table className="w-full min-w-[840px] text-left text-sm"><thead className="bg-slate-50 text-xs font-semibold text-slate-600"><tr>{["Cuenta", "Rol", "Proveedores asociados", "Registro", "Detalle"].map((label) => <th key={label} scope="col" className="px-3.5 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{profiles.map((profile) => {
        const name = profile.full_name || "Sin nombre";
        const isQa = isQaEmail(profile.email);
        const linkedProviders = providersByOwner.get(profile.id) ?? [];
        return <tr key={profile.id} className="hover:bg-slate-50/60"><td className="max-w-80 px-3.5 py-3"><div className="flex min-w-0 items-center gap-2.5"><span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-emerald-50 text-xs font-semibold text-emerald-800">{profile.avatar_url ? <Image src={profile.avatar_url} alt="" fill unoptimized sizes="36px" className="object-cover" /> : initials(name)}</span><div className="min-w-0"><p className="flex min-w-0 items-center gap-1.5"><span className="truncate font-semibold text-slate-900">{name}</span>{isQa && <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">QA</span>}</p><p className="truncate text-sm text-slate-600">{profile.email}</p></div></div></td>
          <td className="px-3.5 py-3"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{roleLabel(profile.role)}</span></td>
          <td className="px-3.5 py-3">{linkedProviders.length ? <div className="flex min-w-0 flex-wrap items-center gap-1.5"><span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">{linkedProviders.length} {linkedProviders.length === 1 ? "ficha" : "fichas"}</span>{linkedProviders.slice(0, 2).map((provider) => <Link key={provider.id} href={`/admin/proveedores/${provider.id}`} className="max-w-44 truncate text-sm font-medium text-slate-700 hover:text-emerald-800 hover:underline">{provider.business_name}</Link>)}{linkedProviders.length > 2 && <span className="text-xs text-slate-500">+{linkedProviders.length - 2}</span>}</div> : <span className="text-sm text-slate-500">Sin ficha asociada</span>}</td>
          <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">{formatDate(profile.created_at)}</td>
          <td className="px-3.5 py-3"><Link href={`/admin/usuarios/${profile.id}?${detailsQuery}`} className="font-medium text-emerald-800 hover:underline">Ver detalle</Link></td>
        </tr>;
      })}</tbody></table></div>}
      {profiles?.length ? <AdminTablePagination pathname="/admin/usuarios" page={page} pageSize={pageSize} total={total} params={filtersForPagination} label="cuentas" /> : null}
    </WorkspaceSection>
    <p className="mt-3 text-sm leading-5 text-slate-500">No se consultan ni modifican contraseñas, tokens, último acceso, confirmación de correo ni estado de autenticación de Supabase Auth.</p>
  </WorkspaceFrame>;
}
