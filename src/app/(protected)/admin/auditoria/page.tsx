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
    <div className="flex flex-col gap-6 lg:flex-row"><PanelNav kind="admin" /><div className="min-w-0 flex-1"><WorkspaceSection title="Actividad administrativa" description="Filtra por acción y busca en la bitácora paginada.">
      <form action="/admin/auditoria" className="mb-5 flex flex-wrap gap-2"><label className="sr-only" htmlFor="audit-state">Filtrar por acción</label><select id="audit-state" name="estado" defaultValue={selectedAction} className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm"><option value="">Todas las acciones</option><option value="approve">Aprobaciones</option><option value="reject">Rechazos</option><option value="suspend">Suspensiones</option><option value="show">Reseñas visibles</option><option value="hide">Reseñas ocultas</option><option value="create">Creaciones</option><option value="update">Actualizaciones</option></select><label className="sr-only" htmlFor="audit-q">Buscar auditoría</label><input id="audit-q" name="q" defaultValue={query} placeholder="Buscar acción, tipo o identificador" className="min-w-0 flex-1 rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm sm:max-w-sm" /><button className="rounded-lg bg-[#15803D] px-4 py-2 text-sm font-semibold text-white">Buscar</button></form>
      {error ? <DataUnavailable>No se pudo leer admin_audit_logs. Comprueba que esté aplicada la migración 004, que tu perfil tenga rol admin y que la política RLS “Admins read audit log” esté activa.</DataUnavailable> : !entries?.length ? <EmptyState title={count === 0 ? "Aún no hay acciones registradas" : "Sin resultados"}>{count === 0 ? "Las decisiones administrativas aparecerán aquí después de la primera acción." : "Prueba con otra acción o término."}</EmptyState> : <><div className="overflow-x-auto"><table className="w-full min-w-[640px] border-collapse text-left text-sm"><thead><tr className="border-b border-[#E2E8F0] text-xs text-[#64748B]"><th className="px-3 py-3 font-medium">Fecha</th><th className="px-3 py-3 font-medium">Acción</th><th className="px-3 py-3 font-medium">Tipo</th><th className="px-3 py-3 font-medium">Registro</th><th className="px-3 py-3 font-medium">Detalle</th></tr></thead><tbody>{entries.map((entry) => <tr key={entry.id} className="border-b border-[#F1F5F9] align-top"><td className="whitespace-nowrap px-3 py-3 text-[#475569]">{formatDate(entry.created_at)}</td><td className="px-3 py-3 font-medium text-[#0F172A]">{entry.action}</td><td className="px-3 py-3 text-[#475569]">{entry.entity_type}</td><td className="px-3 py-3 font-mono text-xs text-[#475569]">{entry.entity_id ?? "—"}</td><td className="max-w-[260px] break-words px-3 py-3 text-xs text-[#64748B]">{JSON.stringify(entry.details)}</td></tr>)}</tbody></table></div><nav aria-label="Paginación de auditoría" className="mt-5 flex items-center justify-between text-sm"><span className="text-[#475569]">Página {page} de {pages} · {count ?? 0} registros</span><div className="flex gap-2">{page > 1 && <Link href={href(page - 1)} className="rounded-md border border-[#E2E8F0] px-3 py-2">Anterior</Link>}{page < pages && <Link href={href(page + 1)} className="rounded-md border border-[#E2E8F0] px-3 py-2">Siguiente</Link>}</div></nav></>}
    </WorkspaceSection></div></div>
  </WorkspaceFrame>;
}
