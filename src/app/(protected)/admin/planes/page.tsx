import { CreditCard, Sparkles } from "lucide-react";
import { updateSubscriptionPlanAction } from "@/app/actions/plans";
import { QueryNotice } from "@/components/workspace/QueryNotice";
import { DataUnavailable, EmptyState, Field, PanelNav, SubmitButton, TextAreaField, WorkspaceFrame, WorkspaceHeader, WorkspaceSection } from "@/components/workspace/WorkspaceUI";
import { planFeatures } from "@/lib/plans";
import { requireAdmin } from "@/lib/auth/guards";

export default async function AdminPlansPage({ searchParams }: { searchParams: Promise<{ error?: string; actualizado?: string }> }) {
  const [{ supabase }, search] = await Promise.all([requireAdmin("/admin/planes"), searchParams]);
  const { data: plans, error } = await supabase.from("subscription_plans").select("*").order("sort_order");

  return <WorkspaceFrame width="max-w-[1360px]">
    <WorkspaceHeader title="Planes y precios" description="Administra los nombres, períodos, precios y beneficios que ven proveedores y empresas." />
    {search.error && <QueryNotice active param="error" value={search.error} tone="error">{search.error === "validation" ? "Revisa los campos: precio, días y beneficios deben tener valores válidos." : "No se pudo actualizar el plan. Confirma que la migración 009 esté aplicada y vuelve a intentarlo."}</QueryNotice>}
    {search.actualizado && <QueryNotice active param="actualizado" value={search.actualizado}>Plan actualizado correctamente.</QueryNotice>}
    <div className="flex flex-col gap-6 lg:flex-row">
      <PanelNav kind="admin" />
      <div className="min-w-0 flex-1 space-y-6">
        {error ? <DataUnavailable>No se pudo cargar el catálogo de planes. Aplica la migración 009_admin_managed_plans.sql y vuelve a cargar la página.</DataUnavailable> : !plans?.length ? <EmptyState title="Aún no hay planes administrables">El catálogo se inicializa al aplicar la migración 009 de planes.</EmptyState> : plans.map((plan) => {
          const features = planFeatures(plan.features);
          return <WorkspaceSection key={plan.id} title={plan.name} description={`Código ${plan.code} · ${plan.is_active ? "Visible en el sitio" : "Oculto al público"}`}>
            <form action={updateSubscriptionPlanAction} className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
              <input type="hidden" name="plan_id" value={plan.id} />
              <input type="hidden" name="plan_code" value={plan.code} />
              <Field label="Nombre comercial" name="name" defaultValue={plan.name} required maxLength={100} />
              <Field label="Precio en CLP" name="price_clp" type="number" defaultValue={plan.price_clp} required />
              <Field label="Etiqueta del período" name="billing_period_label" defaultValue={plan.billing_period_label} required maxLength={80} />
              <Field label="Duración en días" name="duration_days" type="number" defaultValue={plan.duration_days} required />
              <div className="md:col-span-2"><TextAreaField label="Descripción corta" name="tagline" defaultValue={plan.tagline} required maxLength={240} rows={2} /></div>
              <Field label="Badge opcional" name="badge_text" defaultValue={plan.badge_text ?? ""} maxLength={60} placeholder="Ej. Más elegido" />
              <Field label="Orden de aparición" name="sort_order" type="number" defaultValue={plan.sort_order} required />
              <div className="md:col-span-2"><TextAreaField label="Beneficios · uno por línea (máximo 20)" name="features_text" defaultValue={features.join("\n")} maxLength={6000} rows={5} /></div>
              <label className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] p-3 text-sm text-[#0F172A]"><input type="checkbox" name="is_featured" defaultChecked={plan.is_featured} className="size-4 accent-[#15803D]" /><Sparkles size={16} className="text-[#15803D]" />Destacar este plan</label>
              <label className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] p-3 text-sm text-[#0F172A]"><input type="checkbox" name="is_active" defaultChecked={plan.is_active} className="size-4 accent-[#15803D]" /><CreditCard size={16} className="text-[#15803D]" />Mostrar como activo</label>
              <div className="md:col-span-2"><SubmitButton pendingLabel="Guardando plan…">Guardar cambios del plan</SubmitButton></div>
            </form>
          </WorkspaceSection>;
        })}
      </div>
    </div>
  </WorkspaceFrame>;
}
