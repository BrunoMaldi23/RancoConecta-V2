import { MapPin, Plus } from "lucide-react";
import { saveLocationAction } from "@/app/actions/sprint3";
import { DataUnavailable, Field, PanelNav, SubmitButton, WorkspaceFrame, WorkspaceHeader, WorkspaceSection } from "@/components/workspace/WorkspaceUI";
import { QueryNotice } from "@/components/workspace/QueryNotice";
import { requireAdmin } from "@/lib/auth/guards";

export default async function AdminLocationsPage({ searchParams }: { searchParams: Promise<{ error?: string; actualizado?: string }> }) {
  const [{ supabase }, search] = await Promise.all([requireAdmin("/admin/ubicaciones"), searchParams]);
  const { data: locations, error } = await supabase.from("locations").select("*").order("sort_order");
  return <WorkspaceFrame width="max-w-[1360px]">
    <WorkspaceHeader title="Ubicaciones" description="Administra comunas y sectores disponibles en la cuenca del Lago Ranco." />
    {search.error && <QueryNotice active param="error" value={search.error} tone="error">{search.error === "validation" ? "Revisa el nombre, zona y orden de la ubicación." : "No pudimos guardar la ubicación. Revisa que el nombre no esté repetido y vuelve a intentarlo."}</QueryNotice>}{search.actualizado && <QueryNotice active param="actualizado" value={search.actualizado}>La ubicación quedó guardada.</QueryNotice>}
    <div className="flex flex-col gap-6 lg:flex-row"><PanelNav kind="admin" /><div className="min-w-0 flex-1 space-y-7">
      <WorkspaceSection title="Crear ubicación" description="El nombre se convierte en la dirección corta usada en filtros y enlaces."><form action={saveLocationAction} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"><Field label="Nombre" name="name" required maxLength={100} /><Field label="Zona" name="zone" defaultValue="Cuenca del Ranco" required maxLength={100} /><Field label="Orden" name="sort_order" type="number" defaultValue={0} /><label className="flex items-center gap-2 self-end pb-3 text-sm"><input type="checkbox" name="is_active" defaultChecked className="size-4 accent-[#15803D]" />Activa</label><div className="sm:col-span-2 lg:col-span-4"><SubmitButton><span className="inline-flex items-center gap-2"><Plus size={16} /> Crear ubicación</span></SubmitButton></div></form></WorkspaceSection>
      <WorkspaceSection title="Comunas y sectores" description="Puedes desactivar un registro sin borrar sus referencias históricas.">{error ? <DataUnavailable /> : <div className="divide-y divide-[#E2E8F0]">{locations?.map((item) => <form action={saveLocationAction} key={item.id} className="grid grid-cols-1 items-end gap-3 py-4 sm:grid-cols-2 lg:grid-cols-[1.3fr_1.3fr_100px_100px_auto]"><input type="hidden" name="id" value={item.id} /><Field label="Nombre" name="name" defaultValue={item.name} required maxLength={100} /><Field label="Zona" name="zone" defaultValue={item.zone} required maxLength={100} /><Field label="Orden" name="sort_order" type="number" defaultValue={item.sort_order} /><label className="flex items-center gap-2 pb-3 text-sm text-[#475569]"><input type="checkbox" name="is_active" defaultChecked={item.is_active} className="size-4 accent-[#15803D]" />Activa</label><SubmitButton tone="secondary">Guardar</SubmitButton></form>)}</div>}</WorkspaceSection>
      <p className="flex items-center gap-2 text-xs text-[#64748B]"><MapPin size={14} />Las ubicaciones inactivas no aparecen en la búsqueda pública ni en nuevos registros.</p>
    </div></div>
  </WorkspaceFrame>;
}
