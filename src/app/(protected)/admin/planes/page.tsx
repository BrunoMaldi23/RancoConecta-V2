import { QueryNotice } from "@/components/workspace/QueryNotice";
import { AdminPlansEditor } from "@/components/workspace/AdminPlansEditor";
import { DataUnavailable, EmptyState, PanelNav, WorkspaceFrame, WorkspaceHeader, WorkspaceSection } from "@/components/workspace/WorkspaceUI";
import { requireAdmin } from "@/lib/auth/guards";

export default async function AdminPlansPage({ searchParams }: { searchParams: Promise<{ error?: string; actualizado?: string; plan?: string }> }) {
  const [{ supabase }, search] = await Promise.all([requireAdmin("/admin/planes"), searchParams]);
  const { data: plans, error } = await supabase.from("subscription_plans").select("*").order("sort_order");

  return <WorkspaceFrame width="max-w-[1360px]">
    <WorkspaceHeader title="Planes y precios" description="Administra los nombres, períodos, precios y beneficios que ven proveedores y empresas." />
    {search.error && <QueryNotice active param="error" value={search.error} tone="error">{search.error === "validation" ? "Revisa los campos: precio, días y beneficios deben tener valores válidos." : search.error === "duplicate" ? "Ya existe un plan con ese código. Usa un código único." : "No se pudo actualizar el plan. Confirma que las migraciones 009 y 014 estén aplicadas y vuelve a intentarlo."}</QueryNotice>}
    {search.actualizado && <QueryNotice active param="actualizado" value={search.actualizado}>Plan actualizado correctamente.</QueryNotice>}
    <div className="flex flex-col gap-6 lg:flex-row">
      <PanelNav kind="admin" />
      <div className="min-w-0 flex-1 space-y-6">
        {error ? <DataUnavailable>No se pudo cargar el catálogo de planes. Aplica las migraciones 009_admin_managed_plans.sql y 014_provider_segmented_plans.sql y vuelve a cargar la página.</DataUnavailable> : !plans?.length ? <EmptyState title="Aún no hay planes administrables">El catálogo se inicializa al aplicar la migración 009 de planes.</EmptyState> : <WorkspaceSection title="Editor de planes" description="Selecciona un plan para revisar su resumen y editarlo."><AdminPlansEditor plans={plans} selectedPlanCode={search.plan} /></WorkspaceSection>}
      </div>
    </div>
  </WorkspaceFrame>;
}
