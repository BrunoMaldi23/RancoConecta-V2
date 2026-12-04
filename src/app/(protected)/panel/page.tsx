import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, BadgeCheck, Camera, FileText, MessageCircle, Pencil, Star, Trash2 } from "lucide-react";
import { addProviderServiceAction, deleteProviderPhotoAction, deleteProviderServiceAction, removeProviderAvatarAction, replyToReviewAction, setProviderPhotoCoverAction, updateProviderAction, updateProviderServiceAction, updateQuoteStatusAction, uploadProviderAvatarAction, uploadProviderPhotoAction } from "@/app/actions/sprint3";
import { DataUnavailable, EmptyState, Field, Notice, PanelNav, SubmitButton, TextAreaField, WorkspaceFrame, WorkspaceHeader, WorkspaceSection, formatDate } from "@/components/workspace/WorkspaceUI";
import { QueryNotice } from "@/components/workspace/QueryNotice";
import { requireUser } from "@/lib/auth/guards";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { isPublicProvider } from "@/lib/queries/provider-visibility";

const statusLabel: Record<string, string> = { pending: "Pendiente de verificación", approved: "Verificado", rejected: "No aprobado", suspended: "Suspendido" };
const quoteStatuses = [["new", "Nueva"], ["in_progress", "En curso"], ["answered", "Respondida"], ["closed", "Cerrada"]];

function metricCount(result: { count: number | null; error: unknown }) { return result.error ? null : result.count ?? 0; }
function metric(label: string, value: number | string | null, detail?: string) { return <article className="rounded-lg border border-[#E2E8F0] bg-white p-5"><p className="text-sm text-[#475569]">{label}</p><p className="mt-2 text-3xl font-semibold tabular-nums text-[#0F172A]">{value ?? "—"}</p>{detail && <p className="mt-1 text-xs text-[#64748B]">{detail}</p>}</article>; }

export default async function ProviderPanelPage({ searchParams }: { searchParams: Promise<{ error?: string; actualizado?: string; registro?: string }> }) {
  const [{ supabase, user, profile }, search] = await Promise.all([requireUser("/panel"), searchParams]);
  if (profile.role === "admin") {
    return <WorkspaceFrame width="max-w-[1120px]">
      <WorkspaceHeader title="Panel de administración" description="Tu sesión corresponde a una cuenta de administrador; no necesitas registrar una ficha de proveedor." />
      <Notice>Este panel de proveedor no aplica a tu cuenta. Accede a los módulos de administración desde el panel correspondiente.</Notice>
      <Link href="/admin" className="inline-flex items-center gap-2 rounded-md bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534]">Ir a administración <ArrowUpRight size={16} /></Link>
    </WorkspaceFrame>;
  }

  const { data: provider, error: providerError } = await supabase.from("providers").select("*").eq("owner_id", user.id).maybeSingle();
  const [categories, locations, photos, services, quotes, reviews, subscriptions, viewCount, whatsappCount, quoteCount] = await Promise.all([
    supabase.from("categories").select("*").eq("is_active", true).order("sort_order"),
    supabase.from("locations").select("*").eq("is_active", true).order("sort_order"),
    provider ? supabase.from("provider_photos").select("*").eq("provider_id", provider.id).order("sort_order") : Promise.resolve({ data: [], error: null }),
    provider ? supabase.from("provider_services").select("*").eq("provider_id", provider.id).order("sort_order") : Promise.resolve({ data: [], error: null }),
    provider ? supabase.from("b2b_quotes").select("*").eq("provider_id", provider.id).order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
    provider ? supabase.from("reviews").select("*").eq("provider_id", provider.id).order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
    provider ? supabase.from("subscriptions").select("*").eq("provider_id", provider.id).order("created_at", { ascending: false }).limit(1).maybeSingle() : Promise.resolve({ data: null, error: null }),
    provider ? supabase.from("analytics_events").select("id", { count: "exact", head: true }).eq("provider_id", provider.id).eq("event_type", "profile_view") : Promise.resolve({ count: 0, error: null }),
    provider ? supabase.from("analytics_events").select("id", { count: "exact", head: true }).eq("provider_id", provider.id).eq("event_type", "whatsapp_click") : Promise.resolve({ count: 0, error: null }),
    provider ? supabase.from("analytics_events").select("id", { count: "exact", head: true }).eq("provider_id", provider.id).eq("event_type", "quote_sent") : Promise.resolve({ count: 0, error: null }),
  ]);
  const providerData = provider;
  const providerIsPublic = providerData ? isPublicProvider(providerData) : false;
  const photoRows = photos.data ?? [];
  const serviceRows = services.data ?? [];
  const quoteRows = quotes.data ?? [];
  const reviewRows = reviews.data ?? [];
  const subscriptionCurrent = providerData?.subscription_status === "active" && Boolean(providerData.subscription_expires_at && new Date(providerData.subscription_expires_at) > new Date());
  const effectivePlan = providerData?.plan_tier === "free" || subscriptionCurrent ? providerData.plan_tier : "free";
  const completedFields = providerData ? [providerData.business_name, providerData.description, providerData.category_id, providerData.main_location_id, providerData.phone_whatsapp, photoRows.length > 0, serviceRows.length > 0].filter(Boolean).length : 0;
  const completion = Math.round(completedFields / 7 * 100);
  const dataError = providerError || categories.error || locations.error || photos.error || services.error || quotes.error || reviews.error || subscriptions.error || viewCount.error || whatsappCount.error || quoteCount.error;
  const publicUrl = getSupabasePublicEnv()?.url;
  const errorMessage = search.error === "avatar" ? "No pudimos actualizar la foto. Usa una imagen JPG, PNG o WebP de hasta 5 MB." : search.error === "photo_limit" ? "Puedes mantener hasta cinco fotografías en tu portafolio. Elimina una antes de subir otra." : search.error === "photo" ? "Usa una imagen JPG, PNG o WebP de hasta 8 MB y vuelve a intentar." : search.error === "validation" ? "Revisa los campos: el RUT, teléfono, categoría, localidad y zonas de cobertura deben ser válidos y estar disponibles." : search.error ? "No pudimos guardar ese cambio. Revisa los datos y vuelve a intentarlo." : null;
  const updatedMessage = search.actualizado === "avatar" ? "Foto de perfil del negocio actualizada." : search.actualizado === "avatar_quitado" ? "Foto de perfil del negocio eliminada." : search.actualizado === "ficha" ? "Datos de la ficha actualizados." : search.actualizado === "foto" ? "Fotografía del portafolio actualizada." : search.actualizado ? "Cambios guardados." : null;

  return <WorkspaceFrame width="max-w-[1360px]">
    <WorkspaceHeader title="Panel del proveedor" description={providerData ? `Administra la ficha de ${providerData.business_name}, sus servicios y solicitudes recibidas.` : "Consulta el estado de tu ficha de proveedor."} actions={providerData && providerIsPublic ? <Link href={`/proveedor/${providerData.slug}`} className="inline-flex items-center gap-2 rounded-md border border-[#CBD5E1] px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]">Ver ficha pública <ArrowUpRight size={16} /></Link> : undefined} />
    {errorMessage && <QueryNotice active param="error" value={search.error} tone="error">{errorMessage}</QueryNotice>}
    {updatedMessage && <QueryNotice active param="actualizado" value={search.actualizado}>{updatedMessage}</QueryNotice>}
    {search.registro === "creada" && <QueryNotice active param="registro" value="creada" tone="success">Tu ficha se creó correctamente y quedó enviada a revisión. Puedes completar tus fotos y servicios desde este panel; se publicará cuando el equipo la apruebe.</QueryNotice>}
    {providerData && !providerIsPublic && search.registro !== "creada" && <Notice tone={providerData.verification_status === "pending" ? "info" : "warning"}>{providerData.verification_status === "pending" ? "Tu ficha está en revisión y todavía no aparece en el catálogo público." : providerData.verification_status === "rejected" ? "Tu ficha no está publicada. Revisa la nota de moderación o contacta al equipo para conocer los pasos siguientes." : providerData.verification_status === "suspended" ? "Tu ficha está suspendida y no aparece en el catálogo público." : "Tu ficha está aprobada, pero no está visible porque el plan o su vigencia requieren atención."} {providerData.verification_status === "approved" && <Link href="/panel/planes" className="font-semibold underline">Revisar membresía</Link>}</Notice>}
    {dataError ? <DataUnavailable>Algunas secciones no están disponibles. Confirma que la migración de permisos del Sprint 3 esté aplicada.</DataUnavailable> : null}
    {!providerData ? <EmptyState title={providerError ? "No pudimos comprobar tu ficha" : "Aún no tienes una ficha de proveedor"} href={!providerError ? "/registro-proveedor" : undefined} linkLabel={!providerError ? "Crear mi ficha" : undefined}>{providerError ? "No se pudo consultar tu ficha ahora. Inténtalo nuevamente más tarde." : "Registra tu negocio u oficio para administrar su información, fotos, servicios y solicitudes desde este panel."}</EmptyState> : <div className="flex flex-col gap-6 lg:flex-row">
      <PanelNav kind="provider" />
      <div className="min-w-0 flex-1 space-y-7">
        <WorkspaceSection id="resumen" title={`Resumen de ${providerData.business_name}`} description="Actividad y estado actual de tu ficha, con datos registrados en RancoConecta.">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {metric("Completitud del perfil", `${completion}%`, "Calculada con datos y contenido de la ficha")}
            {metric("Visitas a la ficha", metricCount(viewCount), "Eventos profile_view registrados")}
            {metric("Clics en WhatsApp", metricCount(whatsappCount), "Eventos whatsapp_click registrados")}
            {metric("Cotizaciones recibidas", metricCount(quoteCount), "Solicitudes enviadas a tu ficha")}
            {metric("Reseñas visibles", reviewRows.filter((review) => review.is_visible).length, "Reseñas publicadas en tu ficha")}
          </div>
          <div className="mt-5 flex flex-wrap gap-3 border-t border-[#E2E8F0] pt-4 text-sm"><span className="inline-flex items-center gap-1.5 rounded-full bg-[#F8FAFC] px-3 py-1.5 text-[#475569]"><BadgeCheck size={16} className="text-[#15803D]" />{statusLabel[providerData.verification_status] ?? providerData.verification_status}</span><span className="rounded-full bg-[#F8FAFC] px-3 py-1.5 text-[#475569]">Plan: {effectivePlan === "free" ? "Base" : effectivePlan === "annual" ? "Anual" : "Semestral"}</span>{subscriptionCurrent && providerData.subscription_expires_at && <span className="px-2 py-1.5 text-[#64748B]">Vence {formatDate(providerData.subscription_expires_at)}</span>}<Link href="/panel/planes" className="font-semibold text-[#15803D] hover:underline">Revisar planes</Link></div>
        </WorkspaceSection>

        <WorkspaceSection id="ficha" title="Mi ficha y cobertura" description="Mantén al día la información que aparece en tu perfil público.">
          <div id="identidad" className="mb-6 flex min-w-0 flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="flex shrink-0 items-center gap-3">
              {providerData.avatar_url ? <Image src={providerData.avatar_url} alt={`Foto de ${providerData.business_name}`} width={80} height={80} unoptimized className="size-20 rounded-full border border-[#E2E8F0] bg-white object-cover" /> : <span aria-hidden="true" className="flex size-20 items-center justify-center rounded-full border border-emerald-100 bg-emerald-50 text-xl font-semibold text-emerald-800">{providerData.business_name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase("es-CL")).join("")}</span>}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-[#0F172A]">Foto de perfil del negocio</h3>
              <p className="mt-1 text-sm leading-5 text-[#475569]">Aparece junto al nombre de tu ficha y ayuda a que las personas reconozcan tu negocio. JPG, PNG o WebP · máximo 5 MB.</p>
              <div className="mt-3 flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end">
                <form action={uploadProviderAvatarAction} className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-end">
                  <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm font-medium text-[#0F172A]">Seleccionar foto<input type="file" name="avatar" accept="image/jpeg,image/png,image/webp" required className="min-w-0 rounded-md border border-[#CBD5E1] bg-white p-2 text-sm font-normal" /></label>
                  <SubmitButton pendingLabel="Guardando foto…"><span className="inline-flex items-center gap-2 whitespace-nowrap"><Camera size={16} />{providerData.avatar_url ? "Cambiar foto" : "Subir foto"}</span></SubmitButton>
                </form>
                {providerData.avatar_url && <form action={removeProviderAvatarAction}><SubmitButton tone="secondary" pendingLabel="Quitando…" className="border-0 px-2 text-rose-700 hover:bg-rose-50"><span className="inline-flex items-center gap-1.5 whitespace-nowrap"><Trash2 size={15} />Quitar foto</span></SubmitButton></form>}
              </div>
            </div>
          </div>
          <form action={updateProviderAction} className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Nombre comercial" name="business_name" defaultValue={providerData.business_name} required maxLength={120} />
            <label className="flex flex-col gap-1.5 text-sm font-medium text-[#0F172A]">Categoría<select className="w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm" name="category_id" defaultValue={providerData.category_id} required>{(categories.data ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-[#0F172A]">Comuna principal<select className="w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm" name="main_location_id" defaultValue={providerData.main_location_id} required>{(locations.data ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <Field label="Años de experiencia" name="years_experience" type="number" defaultValue={providerData.years_experience} />
            <Field label="WhatsApp de contacto" name="phone_whatsapp" type="tel" defaultValue={providerData.phone_whatsapp} required maxLength={20} />
            <Field label="RUT de empresa (opcional)" name="rut_company" defaultValue={providerData.rut_company ?? ""} maxLength={20} />
            <div className="md:col-span-2"><TextAreaField label="Descripción del negocio" name="description" defaultValue={providerData.description} required maxLength={2000} /></div>
            <fieldset className="md:col-span-2"><legend className="mb-2 text-sm font-medium text-[#0F172A]">Zonas de cobertura</legend><div className="flex flex-wrap gap-2">{(locations.data ?? []).map((item) => <label key={item.id} className="flex items-center gap-2 rounded-full border border-[#E2E8F0] px-3 py-2 text-sm text-[#475569]"><input type="checkbox" name="coverage_location_ids" value={item.id} defaultChecked={providerData.coverage_location_ids.includes(item.id)} className="accent-[#15803D]" />{item.name}</label>)}</div></fieldset>
            <label className="flex items-center gap-2 text-sm text-[#0F172A] md:col-span-2"><input type="checkbox" name="emits_invoice" defaultChecked={providerData.emits_invoice} className="size-4 accent-[#15803D]" />Emito factura</label>
            <div className="md:col-span-2"><SubmitButton><span className="inline-flex items-center gap-2"><Pencil size={16} /> Guardar información</span></SubmitButton></div>
          </form>
        </WorkspaceSection>

        <WorkspaceSection id="portafolio" title="Portafolio de trabajos" description="Sube fotografías reales de tus trabajos. Puedes destacar una como portada; cada archivo admite JPG, PNG o WebP de hasta 8 MB.">
          <form action={uploadProviderPhotoAction} className="flex flex-col gap-3 sm:flex-row sm:items-end"><label className="flex flex-1 flex-col gap-1.5 text-sm font-medium">Seleccionar fotografía<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required className="rounded-md border border-[#CBD5E1] bg-white p-2 text-sm" /></label><SubmitButton pendingLabel="Subiendo fotografía…"><span className="inline-flex items-center gap-2"><Camera size={16} /> Subir fotografía</span></SubmitButton></form>
          {!photoRows.length ? <p className="mt-5 rounded-md bg-[#F8FAFC] p-4 text-sm text-[#475569]">Todavía no agregas fotografías a tu portafolio.</p> : <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{photoRows.map((photo) => {
            const src = publicUrl ? `${publicUrl}/storage/v1/object/public/portfolio/${photo.storage_path.split("/").map(encodeURIComponent).join("/")}` : "";
            return <article key={photo.id} className="overflow-hidden rounded-lg border border-[#E2E8F0]"><div className="relative aspect-[1.5] bg-[#F8FAFC]">{src && <Image src={src} alt={photo.caption || "Trabajo del proveedor"} fill unoptimized sizes="(max-width:640px) 100vw, 33vw" className="object-cover" />}{photo.is_cover && <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#14532D]">Portada</span>}</div><div className="flex flex-wrap items-center justify-between gap-2 p-3">{!photo.is_cover && <form action={setProviderPhotoCoverAction}><input type="hidden" name="photo_id" value={photo.id} /><SubmitButton tone="secondary" pendingLabel="Actualizando…" className="border-0 px-0 py-0 text-[#15803D]">Usar de portada</SubmitButton></form>}<form action={deleteProviderPhotoAction}><input type="hidden" name="photo_id" value={photo.id} /><SubmitButton pendingLabel="Eliminando…" className="bg-transparent px-0 py-0 text-[#B91C1C] shadow-none hover:bg-transparent">Eliminar</SubmitButton></form></div></article>;
          })}</div>}
        </WorkspaceSection>

        <WorkspaceSection id="servicios" title="Servicios y tarifas referenciales" description="Publica los servicios que ofreces y cómo cotizas. Los precios son referenciales cuando los informas.">
          {serviceRows.length > 0 && <div className="mb-6 divide-y divide-[#E2E8F0] rounded-md border border-[#E2E8F0]">{serviceRows.map((service) => <form key={service.id} action={updateProviderServiceAction} className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2"><input type="hidden" name="service_id" value={service.id} /><Field label="Nombre del servicio" name="title" defaultValue={service.title} required maxLength={120} /><label className="flex flex-col gap-1.5 text-sm font-medium">Tipo de tarifa<select name="pricing_type" defaultValue={service.pricing_type} className="rounded-md border border-[#CBD5E1] px-3.5 py-2.5 text-sm"><option value="on_site_quote">Cotización en terreno</option><option value="from_price">Desde un precio</option><option value="monthly_plan">Plan mensual</option></select></label><Field label="Precio referencial en CLP" name="reference_price" type="number" defaultValue={service.reference_price ?? ""} /><TextAreaField label="Descripción" name="description" defaultValue={service.description ?? ""} rows={2} maxLength={800} /><div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2"><SubmitButton tone="secondary">Guardar servicio</SubmitButton><button formAction={deleteProviderServiceAction} name="service_id" value={service.id} className="text-sm font-medium text-[#B91C1C] hover:underline">Eliminar</button></div></form>)}</div>}
          <form action={addProviderServiceAction} className="grid grid-cols-1 gap-4 md:grid-cols-2"><Field label="Nombre del servicio" name="title" required maxLength={120} /><label className="flex flex-col gap-1.5 text-sm font-medium">Tipo de tarifa<select name="pricing_type" className="rounded-md border border-[#CBD5E1] px-3.5 py-2.5 text-sm"><option value="on_site_quote">Cotización en terreno</option><option value="from_price">Desde un precio</option><option value="monthly_plan">Plan mensual</option></select></label><Field label="Precio referencial en CLP (opcional)" name="reference_price" type="number" /><div className="md:col-span-2"><TextAreaField label="Descripción (opcional)" name="description" rows={2} maxLength={800} /></div><div className="md:col-span-2"><SubmitButton>Agregar servicio</SubmitButton></div></form>
        </WorkspaceSection>

        <WorkspaceSection id="cotizaciones" title="Cotizaciones B2B recibidas" description="Revisa las solicitudes y mantén actualizado su estado. Puedes responder por el canal que prefieras.">
          {!quoteRows.length ? <p className="rounded-md bg-[#F8FAFC] p-4 text-sm text-[#475569]">No tienes solicitudes de cotización.</p> : <div className="space-y-4">{quoteRows.map((quote) => {
            const phone = quote.requester_phone.replace(/\D/g, "");
            const mail = `mailto:${encodeURIComponent(quote.requester_email)}?subject=${encodeURIComponent(`Respuesta a tu cotización para ${providerData.business_name}`)}`;
            const whatsapp = `https://wa.me/${phone}?text=${encodeURIComponent(`Hola ${quote.company_or_name}, te contacto por tu solicitud de cotización.`)}`;
            return <article key={quote.id} className="rounded-md border border-[#E2E8F0] p-4"><div className="flex flex-wrap justify-between gap-2"><div><h3 className="font-semibold text-[#0F172A]">{quote.company_or_name}</h3><p className="mt-1 text-xs text-[#64748B]">{formatDate(quote.created_at)} · {quote.requires_invoice ? "Requiere factura" : "Sin requisito de factura"}</p></div><span className="rounded-full bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#475569]">{quoteStatuses.find(([key]) => key === quote.status)?.[1] ?? quote.status}</span></div><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#475569]">{quote.details}</p><div className="mt-4 flex flex-wrap items-center gap-3"><a href={whatsapp} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#15803D]"><MessageCircle size={16} /> WhatsApp</a><a href={mail} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#15803D]"><FileText size={16} /> Correo</a><form action={updateQuoteStatusAction} className="ml-auto flex items-center gap-2"><input type="hidden" name="quote_id" value={quote.id} /><label className="sr-only" htmlFor={`quote-${quote.id}`}>Estado de la solicitud</label><select id={`quote-${quote.id}`} name="status" defaultValue={quote.status} className="rounded-md border border-[#CBD5E1] bg-white px-2 py-1.5 text-sm">{quoteStatuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><SubmitButton pendingLabel="Actualizando…" className="px-2 py-1.5">Actualizar</SubmitButton></form></div></article>;
          })}</div>}
        </WorkspaceSection>

        <WorkspaceSection id="resenas" title="Reseñas recibidas" description="Lee los comentarios de tus clientes y publica una respuesta desde tu ficha.">
          {!reviewRows.length ? <p className="rounded-md bg-[#F8FAFC] p-4 text-sm text-[#475569]">Aún no recibes reseñas.</p> : <div className="space-y-4">{reviewRows.map((review) => <article key={review.id} className="rounded-md border border-[#E2E8F0] p-4"><div className="flex items-center gap-2"><Star size={16} fill="#D97706" stroke="#D97706" /><strong className="text-[#0F172A]">{review.rating_overall.toFixed(1)} / 5</strong><span className="text-xs text-[#64748B]">{formatDate(review.created_at)}</span></div><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#475569]">{review.comment}</p><form action={replyToReviewAction} className="mt-4 space-y-3"><input type="hidden" name="review_id" value={review.id} /><TextAreaField label="Respuesta del proveedor" name="provider_reply" defaultValue={review.provider_reply ?? ""} rows={3} required maxLength={1200} /><SubmitButton>{review.provider_reply ? "Actualizar respuesta" : "Publicar respuesta"}</SubmitButton></form></article>)}</div>}
        </WorkspaceSection>
      </div>
    </div>}
  </WorkspaceFrame>;
}
