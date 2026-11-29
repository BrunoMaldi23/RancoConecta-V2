import { DataUnavailable, EmptyState, PanelNav, WorkspaceFrame, WorkspaceHeader, WorkspaceSection, formatDate } from "@/components/workspace/WorkspaceUI";
import { requireAdmin } from "@/lib/auth/guards";

export default async function AdminAuditPage() {
  const { supabase } = await requireAdmin();
  const { data: entries, error } = await supabase.from("admin_audit_logs").select("*").order("created_at", { ascending: false }).limit(100);
  return <WorkspaceFrame width="max-w-[1360px]">
    <WorkspaceHeader title="Auditoría" description="Registro de decisiones de moderación y cambios en los catálogos administrativos." />
    <div className="flex flex-col gap-6 lg:flex-row"><PanelNav kind="admin" /><div className="min-w-0 flex-1"><WorkspaceSection title="Actividad administrativa" description="Se muestran hasta 100 acciones, de la más reciente a la más antigua.">{error ? <DataUnavailable>El registro de auditoría requiere la migración 004 del Sprint 3.</DataUnavailable> : !entries?.length ? <EmptyState title="Aún no hay acciones registradas">Las acciones administrativas aparecerán aquí cuando se realicen.</EmptyState> : <div className="overflow-x-auto"><table className="w-full min-w-[640px] border-collapse text-left text-sm"><thead><tr className="border-b border-[#E2E8F0] text-xs text-[#64748B]"><th className="px-3 py-3 font-medium">Fecha</th><th className="px-3 py-3 font-medium">Acción</th><th className="px-3 py-3 font-medium">Tipo</th><th className="px-3 py-3 font-medium">Registro</th><th className="px-3 py-3 font-medium">Detalle</th></tr></thead><tbody>{entries.map((entry) => <tr key={entry.id} className="border-b border-[#F1F5F9] align-top"><td className="whitespace-nowrap px-3 py-3 text-[#475569]">{formatDate(entry.created_at)}</td><td className="px-3 py-3 font-medium text-[#0F172A]">{entry.action}</td><td className="px-3 py-3 text-[#475569]">{entry.entity_type}</td><td className="px-3 py-3 font-mono text-xs text-[#475569]">{entry.entity_id ?? "—"}</td><td className="max-w-[260px] break-words px-3 py-3 text-xs text-[#64748B]">{JSON.stringify(entry.details)}</td></tr>)}</tbody></table></div>}</WorkspaceSection></div></div>
  </WorkspaceFrame>;
}
