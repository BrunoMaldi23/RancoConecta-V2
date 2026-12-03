import Link from "next/link";
import { DataUnavailable, EmptyState, PanelNav, WorkspaceFrame, WorkspaceHeader, WorkspaceSection, formatDate } from "@/components/workspace/WorkspaceUI";
import { requireAdmin } from "@/lib/auth/guards";

const pageSize = 50;
const actions = ["approve", "reject", "suspend", "show", "hide", "create", "update"] as const;

export default async function AdminAuditPage({ searchParams }: { searchParams: Promise<{ estado?: string; q?: string; pagina?: string }> }) {
  const filters = await searchParams;
  const { supabase } = await requireAdmin("/admin/auditoria");
  const query = filters.q?.trim() ?? "";
  const safeQuery = query.replace(/[^\p{L}\p{N}\s_-]/gu, "").trim();
  const selectedAction = actions.includes(filters.estado as (typeof actions)[number]) ? filters.estado! : "";
  const page = Math.max(1, Number.parseInt(filters.pagina ?? "1", 10) || 1);
  let entriesQuery = supabase.from("admin_audit_logs").select("*", { count: "exact" }).order("created_at", { ascending: false });
  if (selectedAction) entriesQuery = entriesQuery.eq("action", selectedAction);
  if (safeQuery) entriesQuery = entriesQuery.or(`action.ilike.*${safeQuery}*,entity_type.ilike.*${safeQuery}*,entity_id.ilike.*${safeQuery}*`);
  const { data: entries, error, count } = await entriesQuery.range((page - 1) * pageSize, page * pageSize - 1);
  const pages = Math.max(1, Math.ceil((count ?? 0) / pageSize));
  const href = (targetPage: number) => {
    const params = new URLSearchParams();
    if (selectedAction) params.set("estado", selectedAction);
    if (query) params.set("q", query);
    params.set("pagina", String(targetPage));
    return `/admin/auditoria?${params.toString()}`;
  };
  return <WorkspaceFrame width="max-w-[1360px]">
    <WorkspaceHeader title="Auditoría" description="Registro de decisiones de moderación y cambios en los catálogos administrativos." />
    <div className="flex min-w-0 flex-col gap-6 lg:flex-row"><PanelNav kind="admin" /><div className="min-w-0 flex-1"><WorkspaceSection title="Actividad administrativa" description="Filtra por acción y busca en la bitácora paginada.">
      <form action="/admin/auditoria" className="mb-5 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[minmax(190px,0.8fr)_minmax(0,1.5fr)_auto] sm:items-end"><label className="min-w-0 text-sm font-medium text-slate-700" htmlFor="audit-state">Acción<select id="audit-state" name="estado" defaultValue={selectedAction} className="mt-1.5 h-11 w-full min-w-0 rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20"><option value="">Todas las acciones</option><option value="approve">Aprobaciones</option><option value="reject">Rechazos</option><option value="suspend">Suspensiones</option><option value="show">Reseñas visibles</option><option value="hide">Reseñas ocultas</option><option value="create">Creaciones</option><option value="update">Actualizaciones</option></select></label><label className="min-w-0 text-sm font-medium text-slate-700" htmlFor="audit-q">Buscar en el registro<input id="audit-q" name="q" defaultValue={query} placeholder="Acción, tipo o identificador" className="mt-1.5 h-11 w-full min-w-0 rounded-lg border border-slate-200/80 px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20" /></label><button className="h-11 rounded-lg bg-[#15803D] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#166534]">Buscar</button></form>
      {error ? <DataUnavailable>No se pudo leer admin_audit_logs. Comprueba que esté aplicada la migración 004, que tu perfil tenga rol admin y que la política RLS “Admins read audit log” esté activa.</DataUnavailable> : !entries?.length ? <EmptyState title={count === 0 ? "Aún no hay acciones registradas" : "Sin resultados"}>{count === 0 ? "Las decisiones administrativas aparecerán aquí después de la primera acción." : "Prueba con otra acción o término."}</EmptyState> : <><div className="overflow-x-auto rounded-lg border border-slate-200/80"><table className="w-full min-w-[640px] border-collapse text-left text-sm"><thead><tr className="border-b border-slate-200/80 bg-slate-50 text-xs text-slate-600"><th className="px-3 py-3 font-medium">Fecha</th><th className="px-3 py-3 font-medium">Acción</th><th className="px-3 py-3 font-medium">Tipo</th><th className="px-3 py-3 font-medium">Registro</th><th className="px-3 py-3 font-medium">Detalle</th></tr></thead><tbody>{entries.map((entry) => <tr key={entry.id} className="border-b border-slate-100 align-top last:border-b-0"><td className="whitespace-nowrap px-3 py-3 text-slate-600">{formatDate(entry.created_at)}</td><td className="break-words px-3 py-3 font-medium text-slate-900">{entry.action}</td><td className="break-words px-3 py-3 text-slate-600">{entry.entity_type}</td><td className="max-w-48 break-all px-3 py-3 font-mono text-xs text-slate-600">{entry.entity_id ?? "—"}</td><td className="max-w-[300px] break-words px-3 py-3 text-sm leading-5 text-slate-600">{JSON.stringify(entry.details)}</td></tr>)}</tbody></table></div><nav aria-label="Paginación de auditoría" className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm"><span className="text-[#475569]">Página {page} de {pages} · {count ?? 0} registros</span><div className="flex gap-2">{page > 1 && <Link href={href(page - 1)} className="rounded-lg border border-slate-200/80 px-3 py-2 hover:bg-slate-50">Anterior</Link>}{page < pages && <Link href={href(page + 1)} className="rounded-lg border border-slate-200/80 px-3 py-2 hover:bg-slate-50">Siguiente</Link>}</div></nav></>}
    </WorkspaceSection></div></div>
  </WorkspaceFrame>;
}
