import Link from "next/link";
import { Search, UserRound } from "lucide-react";
import { DataUnavailable, EmptyState, WorkspaceFrame, WorkspaceHeader, WorkspaceSection } from "@/components/workspace/WorkspaceUI";
import { requireAdmin } from "@/lib/auth/guards";

type Filters = { q?: string; rol?: string; pagina?: string };
const pageSize = 30;

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const [{ supabase }, filters] = await Promise.all([requireAdmin("/admin/usuarios"), searchParams]);
  const q = (filters.q ?? "").trim().slice(0, 100);
  const role = ["todos", "user", "provider", "admin"].includes(filters.rol ?? "") ? filters.rol ?? "todos" : "todos";
  const page = Math.max(1, Number.parseInt(filters.pagina ?? "1", 10) || 1);
  let query = supabase.from("profiles").select("id,full_name,email,role,created_at,phone_whatsapp", { count: "exact" }).order("created_at", { ascending: false });
  if (role !== "todos") query = query.eq("role", role);
  if (q) {
    const safe = q.replace(/[,%()]/g, " ").replace(/\s+/g, " ").trim();
    query = query.or(`full_name.ilike.*${safe}*,email.ilike.*${safe}*`);
  }
  const { data: profiles, error, count } = await query.range((page - 1) * pageSize, page * pageSize - 1);
  const providerResult = profiles?.length ? await supabase.from("providers").select("id,owner_id,business_name").in("owner_id", profiles.map((profile) => profile.id)) : { data: [], error: null };
  const providersByOwner = new Map<string, { id: string; business_name: string }[]>();
  for (const provider of providerResult.data ?? []) providersByOwner.set(provider.owner_id, [...(providersByOwner.get(provider.owner_id) ?? []), provider]);
  const pages = Math.max(1, Math.ceil((count ?? 0) / pageSize));
  const paramsFor = (targetPage: number) => { const params = new URLSearchParams({ pagina: String(targetPage) }); if (q) params.set("q", q); if (role !== "todos") params.set("rol", role); return `/admin/usuarios?${params.toString()}`; };

  return <WorkspaceFrame width="max-w-none">
    <WorkspaceHeader title="Usuarios" description="Consulta cuentas y sus perfiles comerciales asociados. Los roles y el estado de autenticación se mantienen bajo los controles existentes de Supabase Auth." />
    <WorkspaceSection title="Cuentas registradas" description={`${(count ?? 0).toLocaleString("es-CL")} perfiles · consulta de solo lectura.`}>
      <form action="/admin/usuarios" className="mb-5 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_220px_auto] sm:items-end"><label className="min-w-0 text-sm font-medium text-slate-700">Buscar por nombre o correo<div className="relative mt-1.5"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input name="q" defaultValue={q} placeholder="Nombre o correo electrónico" className="h-11 w-full min-w-0 rounded-lg border border-slate-200 px-3 pl-9 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20" /></div></label><label className="text-sm font-medium text-slate-700">Rol<select name="rol" defaultValue={role} className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="todos">Todos los roles</option><option value="user">Usuario</option><option value="provider">Proveedor</option><option value="admin">Administración</option></select></label><button className="h-11 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800">Buscar</button></form>
      {error || providerResult.error ? <DataUnavailable>No se pudieron consultar las cuentas asociadas. Revisa las políticas RLS de lectura para administradores.</DataUnavailable> : !profiles?.length ? <EmptyState title="No hay cuentas con estos filtros">Prueba otro nombre, correo o rol.</EmptyState> : <div className="overflow-x-auto rounded-lg border border-slate-200/80"><table className="w-full min-w-[780px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3 font-semibold">Cuenta</th><th className="px-4 py-3 font-semibold">Rol</th><th className="px-4 py-3 font-semibold">Proveedores asociados</th><th className="px-4 py-3 font-semibold">Registro</th></tr></thead><tbody className="divide-y divide-slate-100">{profiles.map((profile) => <tr key={profile.id}><td className="max-w-80 px-4 py-3"><div className="flex items-center gap-2"><span className="rounded-full bg-emerald-50 p-2 text-emerald-800"><UserRound size={16} /></span><div className="min-w-0"><p className="truncate font-semibold text-slate-900">{profile.full_name || "Sin nombre"}</p><p className="truncate text-xs text-slate-500">{profile.email}</p></div></div></td><td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{profile.role === "admin" ? "Administración" : profile.role === "provider" ? "Proveedor" : "Usuario"}</span></td><td className="px-4 py-3">{(providersByOwner.get(profile.id) ?? []).length ? <div className="space-y-1">{providersByOwner.get(profile.id)!.map((provider) => <Link key={provider.id} href={`/admin/proveedores/${provider.id}`} className="block truncate font-medium text-emerald-800 hover:underline">{provider.business_name}</Link>)}</div> : <span className="text-slate-500">Sin ficha</span>}</td><td className="px-4 py-3 text-slate-600">{new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeZone: "America/Santiago" }).format(new Date(profile.created_at))}</td></tr>)}</tbody></table></div>}
      {(count ?? 0) > pageSize && <nav aria-label="Paginación de usuarios" className="mt-5 flex items-center justify-between text-sm"><span className="text-slate-600">Página {page} de {pages} · {count} cuentas</span><div className="flex gap-2">{page > 1 && <Link href={paramsFor(page - 1)} className="rounded-lg border border-slate-200 px-3 py-2">Anterior</Link>}{page < pages && <Link href={paramsFor(page + 1)} className="rounded-lg border border-slate-200 px-3 py-2">Siguiente</Link>}</div></nav>}
    </WorkspaceSection>
    <p className="text-sm leading-5 text-slate-500">Este esquema no expone desde el perfil el estado de bloqueo, confirmación de correo ni último acceso de Auth. No se muestran ni se modifican esos datos desde esta vista.</p>
  </WorkspaceFrame>;
}
