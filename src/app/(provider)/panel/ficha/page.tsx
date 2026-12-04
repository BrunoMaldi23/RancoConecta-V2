import Link from "next/link";
import { ArrowUpRight, Check, ImagePlus } from "lucide-react";
import { updateProviderAction, uploadProviderPhotoAction, deleteProviderPhotoAction, setProviderPhotoCoverAction } from "@/app/actions/sprint3";
import { ProviderActionFeedback } from "@/components/providers/ProviderActionFeedback";
import { ProviderAvatarUploader } from "@/components/providers/ProviderAvatarUploader";
import { PortfolioPhotoImage } from "@/components/providers/PortfolioPhotoImage";
import { DataUnavailable, Field, SubmitButton, TextAreaField, WorkspaceHeader, WorkspaceSection } from "@/components/workspace/WorkspaceUI";
import { getProviderWorkspace } from "@/lib/providers/workspace";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export default async function ProviderProfilePage({ searchParams }: { searchParams: Promise<{ error?: string; actualizado?: string }> }) {
  const [{ supabase, provider, providerError }, search] = await Promise.all([getProviderWorkspace("/panel/ficha"), searchParams]);
  if (providerError) return <div className="mx-auto max-w-6xl space-y-6"><WorkspaceHeader title="Mi ficha y portafolio" description="Mantén actualizada la información de tu negocio." /><DataUnavailable>No pudimos cargar tu ficha. Inténtalo nuevamente.</DataUnavailable></div>;
  if (!provider) return <div className="mx-auto max-w-6xl space-y-6"><WorkspaceHeader title="Mi ficha y portafolio" description="Mantén actualizada la información de tu negocio." /><DataUnavailable>Primero registra tu negocio para editar su ficha.</DataUnavailable><Link href="/registro-proveedor" className="text-sm font-semibold text-emerald-800 underline">Registrar mi negocio</Link></div>;

  const [categories, locations, photosResult] = await Promise.all([
    supabase.from("categories").select("id,name").eq("is_active", true).order("sort_order"),
    supabase.from("locations").select("id,name").eq("is_active", true).order("sort_order"),
    supabase.from("provider_photos").select("id,storage_path,caption,is_cover,sort_order").eq("provider_id", provider.id).order("sort_order"),
  ]);
  const lookupsError = categories.error || locations.error;
  const photos = photosResult.data ?? [];
  const publicUrl = getSupabasePublicEnv()?.url;
  const coverStatus = provider.verification_status === "approved" ? "Aprobada" : provider.verification_status === "pending" ? "Pendiente de revisión" : provider.verification_status === "rejected" ? "No aprobada" : "Suspendida";

  return <div className="mx-auto max-w-6xl space-y-6">
    <WorkspaceHeader title="Mi ficha y portafolio" description="Mantén actualizada la información de tu negocio." actions={provider.verification_status === "approved" && provider.is_active ? <Link href={`/proveedor/${provider.slug}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Ver ficha pública <ArrowUpRight size={16} /></Link> : undefined} />
    <ProviderActionFeedback error={search.error} updated={search.actualizado} />
    <WorkspaceSection id="ficha" title="Información del negocio" description="Estos datos forman parte de la información de tu ficha.">
      {lookupsError ? <DataUnavailable>No pudimos cargar categorías y localidades. Recarga la página antes de editar la ficha.</DataUnavailable> : <form action={updateProviderAction} className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Nombre comercial" name="business_name" defaultValue={provider.business_name} required maxLength={120} />
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-slate-900">Categoría<select className="min-h-11 w-full rounded-lg border border-slate-200/80 bg-white px-3.5 py-2.5 text-sm" name="category_id" defaultValue={provider.category_id} required>{(categories.data ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <Field label="Años de experiencia" name="years_experience" type="number" defaultValue={provider.years_experience} />
        <Field label="WhatsApp de contacto" name="phone_whatsapp" type="tel" defaultValue={provider.phone_whatsapp} required maxLength={20} />
        <Field label="RUT de empresa (opcional)" name="rut_company" defaultValue={provider.rut_company ?? ""} maxLength={20} />
        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-slate-900">Comuna principal<select className="min-h-11 w-full rounded-lg border border-slate-200/80 bg-white px-3.5 py-2.5 text-sm" name="main_location_id" defaultValue={provider.main_location_id} required>{(locations.data ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <div id="descripcion" className="md:col-span-2"><TextAreaField label="Descripción comercial" name="description" defaultValue={provider.description} required maxLength={2000} rows={5} /></div>
        <fieldset id="cobertura" className="min-w-0 md:col-span-2"><legend className="mb-2 text-sm font-medium text-slate-900">Sectores de cobertura</legend><p className="mb-3 text-sm leading-5 text-slate-500">Selecciona las localidades donde prestas tus servicios.</p><div className="flex flex-wrap gap-2">{(locations.data ?? []).map((item) => <label key={item.id} className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-3 py-2 text-sm text-slate-700"><input type="checkbox" name="coverage_location_ids" value={item.id} defaultChecked={provider.coverage_location_ids.includes(item.id)} className="size-4 accent-[#15803D]" />{item.name}</label>)}</div></fieldset>
        <label className="flex items-center gap-2 text-sm text-slate-700 md:col-span-2"><input type="checkbox" name="emits_invoice" defaultChecked={provider.emits_invoice} className="size-4 accent-[#15803D]" />Puedo emitir factura</label>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 md:col-span-2"><p className="text-xs leading-5 text-slate-500">Estado de verificación: <span className="font-medium text-slate-700">{coverStatus}</span></p><SubmitButton pendingLabel="Guardando ficha…">Guardar cambios</SubmitButton></div>
      </form>}
    </WorkspaceSection>

    <div id="identidad"><WorkspaceSection title="Fotografía del negocio" description="Una imagen de perfil ayuda a reconocer tu negocio en la ficha pública.">
      <ProviderAvatarUploader avatarUrl={provider.avatar_url} businessName={provider.business_name} />
    </WorkspaceSection></div>

    <WorkspaceSection id="portafolio" title="Portafolio" description="Agrega fotografías reales de tus trabajos o espacios. Puedes elegir una imagen de portada.">
      {photosResult.error && <DataUnavailable>No pudimos cargar el portafolio.</DataUnavailable>}
      {!photosResult.error && <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-slate-600">{photos.length} de 5 fotografías</p><span className="text-xs text-slate-500">JPG, PNG o WebP · hasta 8 MB por archivo</span></div>}
      {!photosResult.error && photos.length > 0 && <div className="mb-5 grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{photos.map((photo) => {
        const photoUrl = publicUrl ? `${publicUrl}/storage/v1/object/public/portfolio/${photo.storage_path.split("/").map(encodeURIComponent).join("/")}` : "";
        return <article key={photo.id} className="min-w-0 overflow-hidden rounded-xl border border-slate-200/80 bg-white">
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100"><PortfolioPhotoImage src={photoUrl} alt={photo.caption || `Fotografía de ${provider.business_name}`} />{photo.is_cover && <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-emerald-800"><Check size={13} />Portada</span>}</div>
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 p-3">{!photo.is_cover && <form action={setProviderPhotoCoverAction}><input type="hidden" name="photo_id" value={photo.id} /><SubmitButton tone="secondary" pendingLabel="Actualizando…" className="min-h-9 px-3 py-1.5 text-xs">Elegir como portada</SubmitButton></form>}<form action={deleteProviderPhotoAction}><input type="hidden" name="photo_id" value={photo.id} /><SubmitButton tone="secondary" pendingLabel="Eliminando…" confirmMessage="¿Quieres eliminar esta fotografía?" className="min-h-9 border-0 px-2 py-1.5 text-xs text-rose-700 hover:bg-rose-50">Eliminar</SubmitButton></form></div>
        </article>;
      })}</div>}
      {!photosResult.error && photos.length === 0 && <div className="mb-5 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-600">Aún no agregas fotografías. Sube una imagen para mostrar ejemplos reales de tu trabajo.</div>}
      {!photosResult.error && photos.length < 5 && <form action={uploadProviderPhotoAction} className="flex min-w-0 flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-end"><label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm font-medium text-slate-900">Agregar fotografía<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required className="min-w-0 rounded-lg border border-slate-200 bg-white p-2 text-sm font-normal" /></label><SubmitButton pendingLabel="Subiendo fotografía…" className="min-h-11 whitespace-nowrap"><span className="inline-flex items-center gap-2"><ImagePlus size={16} />Subir foto</span></SubmitButton></form>}
    </WorkspaceSection>
  </div>;
}
