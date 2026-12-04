import Link from "next/link";
import { ArrowUpRight, BadgeCheck, BriefcaseBusiness, Camera, FileText, MessageCircle, Pencil, Star } from "lucide-react";
import { DataUnavailable, EmptyState, WorkspaceHeader, WorkspaceSection, formatDate } from "@/components/workspace/WorkspaceUI";
import { QueryNotice } from "@/components/workspace/QueryNotice";
import { ProviderLegacyHashRedirect } from "@/components/providers/ProviderLegacyHashRedirect";
import { getProviderWorkspace } from "@/lib/providers/workspace";
import { isPublicProvider } from "@/lib/queries/provider-visibility";

function metric(label: string, value: number | null, detail: string, icon: typeof BriefcaseBusiness) {
  const Icon = icon;
  return <article className="min-w-0 rounded-xl border border-slate-200/80 bg-white p-4 sm:p-5"><div className="flex items-center gap-2 text-sm font-medium text-slate-600"><Icon size={16} className="shrink-0 text-emerald-700" aria-hidden="true" />{label}</div><p className="mt-3 text-3xl font-semibold tabular-nums tracking-tight text-slate-900">{value === null ? "—" : value}</p><p className="mt-1 text-xs leading-5 text-slate-500">{detail}</p></article>;
}

const verificationText: Record<string, string> = { pending: "En revisión", approved: "Aprobada", rejected: "No aprobada", suspended: "Suspendida" };

export default async function ProviderPanelPage({ searchParams }: { searchParams: Promise<{ error?: string; actualizado?: string; registro?: string }> }) {
  const [{ supabase, provider, providerError }, search] = await Promise.all([getProviderWorkspace("/panel"), searchParams]);
  if (providerError) return <div className="mx-auto max-w-6xl space-y-6"><WorkspaceHeader title="Resumen de tu negocio" description="Gestiona tu presencia en RancoConecta." /><DataUnavailable>No pudimos cargar el estado de tu ficha. Vuelve a intentarlo más tarde.</DataUnavailable></div>;
  if (!provider) return <div className="mx-auto max-w-6xl space-y-6"><WorkspaceHeader title="Resumen de tu negocio" description="Gestiona tu presencia en RancoConecta." /><EmptyState title="Aún no tienes una ficha de proveedor">Registra tu negocio u oficio para administrar su información, fotos y servicios desde este panel. <Link href="/registro-proveedor" className="font-semibold text-emerald-800 underline">Crear mi ficha</Link></EmptyState></div>;

  const [photoCount, serviceCount, views, whatsapp, quotes, reviews, planResult, subscriptionResult] = await Promise.all([
    supabase.from("provider_photos").select("id", { count: "exact", head: true }).eq("provider_id", provider.id),
    supabase.from("provider_services").select("id", { count: "exact", head: true }).eq("provider_id", provider.id),
    supabase.from("analytics_events").select("id", { count: "exact", head: true }).eq("provider_id", provider.id).eq("event_type", "profile_view"),
    supabase.from("analytics_events").select("id", { count: "exact", head: true }).eq("provider_id", provider.id).eq("event_type", "whatsapp_click"),
    supabase.from("b2b_quotes").select("id", { count: "exact", head: true }).eq("provider_id", provider.id),
    supabase.from("reviews").select("id", { count: "exact", head: true }).eq("provider_id", provider.id).eq("is_visible", true),
    supabase.from("subscription_plans").select("code, name, tagline, billing_period_label, features, price_clp").order("sort_order"),
    supabase.from("subscriptions").select("status, starts_at, ends_at, plan_tier, created_at").eq("provider_id", provider.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const metricResults = [photoCount, serviceCount, views, whatsapp, quotes, reviews];
  const metricsError = metricResults.some((result) => result.error);
  const count = (result: { count: number | null; error: unknown }) => result.error ? null : result.count ?? 0;
  const completionFields = [
    Boolean(provider.business_name), Boolean(provider.description?.trim()), Boolean(provider.category_id), Boolean(provider.main_location_id),
    Boolean(provider.phone_whatsapp), (photoCount.count ?? 0) > 0, (serviceCount.count ?? 0) > 0,
  ];
  const completion = Math.round(completionFields.filter(Boolean).length / completionFields.length * 100);
  const tasks = [
    !provider.description?.trim() && { label: "Completar descripción comercial", href: "/panel/ficha#descripcion" },
    !provider.phone_whatsapp && { label: "Agregar contacto", href: "/panel/ficha#contacto" },
    !(photoCount.count ?? 0) && { label: "Subir una foto al portafolio", href: "/panel/ficha#portafolio" },
    !(serviceCount.count ?? 0) && { label: "Registrar tu primer servicio", href: "/panel/servicios" },
  ].filter((task): task is { label: string; href: string } => Boolean(task));
  const now = new Date();
  const activeSubscription = provider.subscription_status === "active" && Boolean(provider.subscription_expires_at && new Date(provider.subscription_expires_at) > now);
  const isBase = provider.plan_tier === "free";
  const activePlan = planResult.data?.find((plan) => plan.code === provider.plan_tier);
  const planName = activePlan?.name ?? (isBase ? "Plan Base" : "Membresía registrada");
  const subscriptionEnd = provider.subscription_expires_at ?? subscriptionResult.data?.ends_at ?? null;
  const publicProfile = isPublicProvider(provider);
  const notice = provider.verification_status === "pending"
    ? { tone: "warning" as const, title: "Tu ficha está en revisión.", body: "El equipo revisará la información antes de publicarla. Mientras tanto, puedes completar tus fotos y servicios." }
    : provider.verification_status === "rejected"
      ? { tone: "error" as const, title: "Tu ficha no fue aprobada.", body: "Revisa el estado de tu ficha y las observaciones disponibles para conocer los pasos siguientes." }
      : provider.verification_status === "suspended"
        ? { tone: "error" as const, title: "Tu ficha está suspendida.", body: "No aparece en el catálogo mientras se mantenga este estado." }
        : !publicProfile
          ? { tone: "warning" as const, title: "Tu ficha no está visible todavía.", body: "La membresía o su vigencia requiere atención para que el perfil vuelva a mostrarse." }
          : { tone: "success" as const, title: "Tu ficha está publicada.", body: "Tu negocio puede aparecer en las búsquedas del catálogo." };

  return <div className="mx-auto max-w-6xl space-y-6">
    <ProviderLegacyHashRedirect />
    <WorkspaceHeader title="Resumen de tu negocio" description={`Gestiona la presencia de ${provider.business_name} en RancoConecta.`} actions={publicProfile ? <Link href={`/proveedor/${provider.slug}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Ver ficha pública <ArrowUpRight size={16} /></Link> : undefined} />
    {search.registro === "creada" && <QueryNotice active param="registro" value="creada" tone="success">Tu ficha se creó y quedó enviada a revisión. Puedes completar la información desde este panel.</QueryNotice>}
    {search.error && <QueryNotice active param="error" value={search.error} tone="error">No pudimos guardar el cambio. Revisa los datos e inténtalo nuevamente.</QueryNotice>}
    {search.actualizado && <QueryNotice active param="actualizado" value={search.actualizado}>Cambios guardados correctamente.</QueryNotice>}

    <section aria-label="Estado de publicación" className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5 ${notice.tone === "success" ? "border-emerald-200 bg-emerald-50/70" : notice.tone === "error" ? "border-rose-200 bg-rose-50" : "border-amber-200 bg-amber-50/80"}`}>
      <div className="min-w-0"><div className="flex items-center gap-2"><BadgeCheck size={18} className={notice.tone === "success" ? "text-emerald-700" : notice.tone === "error" ? "text-rose-700" : "text-amber-700"} /><h2 className="font-semibold text-slate-900">{notice.title}</h2></div><p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-600">{notice.body}</p></div>
      <span className="shrink-0 rounded-full border border-white/80 bg-white px-3 py-1.5 text-sm font-medium text-slate-700">{verificationText[provider.verification_status] ?? "Estado no disponible"}</span>
    </section>

    <div className="grid min-w-0 gap-5 xl:grid-cols-[1.35fr_1fr]">
      <WorkspaceSection title="Completitud del perfil" description="Completa la información que ayuda a las personas a conocer tu negocio.">
        <div className="flex items-end justify-between gap-4"><p className="text-4xl font-semibold tabular-nums tracking-tight text-slate-900">{completion}<span className="ml-1 text-xl text-slate-500">%</span></p><Link href="/panel/ficha" className="mb-1 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800 hover:underline">Editar ficha <Pencil size={15} /></Link></div>
        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Completitud del perfil" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completion}><div className="h-full rounded-full bg-[#15803D] transition-[width]" style={{ width: `${completion}%` }} /></div>
        {tasks.length ? <ul className="mt-4 divide-y divide-slate-100">{tasks.map((task) => <li key={task.label} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span className="min-w-0 text-slate-600">{task.label}</span><Link href={task.href} className="shrink-0 font-semibold text-emerald-800 hover:underline">Completar</Link></li>)}</ul> : <p className="mt-4 text-sm leading-6 text-emerald-800">Tu perfil tiene toda la información considerada en este indicador.</p>}
      </WorkspaceSection>

      <WorkspaceSection title="Tu membresía" description="Plan y vigencia registrados para tu ficha.">
        {planResult.error || subscriptionResult.error ? <DataUnavailable>No pudimos consultar el detalle de la membresía.</DataUnavailable> : <>
          <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="font-semibold text-slate-900">{planName}</p><p className="mt-1 text-sm text-slate-600">{isBase ? "Plan base" : activeSubscription ? "Activa y vigente" : "Sin vigencia activa"}</p></div><span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${isBase || activeSubscription ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{isBase ? "Base" : activeSubscription ? "Activa" : "Revisar"}</span></div>
          {subscriptionResult.data?.starts_at && <p className="mt-4 text-sm text-slate-600">Inicio: {formatDate(subscriptionResult.data.starts_at)}</p>}
          {subscriptionEnd && !isBase && <p className="mt-1 text-sm text-slate-600">{activeSubscription ? "Vigente hasta" : "Venció el"} {formatDate(subscriptionEnd)}</p>}
          {activePlan?.features && Array.isArray(activePlan.features) && activePlan.features.length > 0 && <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-3">{activePlan.features.filter((feature): feature is string => typeof feature === "string").slice(0, 3).map((feature) => <li key={feature} className="text-sm leading-5 text-slate-600">{feature}</li>)}</ul>}
          <Link href="/panel/planes" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800 hover:underline">Ver planes y pagos <ArrowUpRight size={15} /></Link>
        </>}
      </WorkspaceSection>
    </div>

    <WorkspaceSection title="Actividad comercial" description="Acumulado de eventos registrados en tu ficha; las vistas no representan visitantes únicos.">
      {metricsError && <div className="mb-4"><DataUnavailable>Algunas métricas no están disponibles ahora; se muestran como no disponibles y no como cero.</DataUnavailable></div>}
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metric("Visitas a la ficha", count(views), publicProfile ? "Vistas acumuladas" : "Se registrarán cuando la ficha esté publicada", BriefcaseBusiness)}
        {metric("Clics en WhatsApp", count(whatsapp), "Clics registrados; no equivalen a conversaciones", MessageCircle)}
        {metric("Cotizaciones recibidas", count(quotes), "Solicitudes registradas", FileText)}
        {metric("Reseñas visibles", count(reviews), "Opiniones publicadas en tu ficha", Star)}
      </div>
    </WorkspaceSection>

    <WorkspaceSection title="Accesos frecuentes" description="Continúa una tarea habitual en tu negocio.">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Link href="/panel/ficha" className="flex min-w-0 items-center gap-3 rounded-lg border border-slate-200 p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"><BriefcaseBusiness size={19} className="shrink-0 text-emerald-700" /><span className="min-w-0"><strong className="block text-sm text-slate-900">Editar mi ficha</strong><span className="mt-1 block text-xs leading-5 text-slate-500">Datos, contacto y cobertura</span></span></Link>
        <Link href="/panel/ficha#portafolio" className="flex min-w-0 items-center gap-3 rounded-lg border border-slate-200 p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"><Camera size={19} className="shrink-0 text-emerald-700" /><span className="min-w-0"><strong className="block text-sm text-slate-900">Agregar fotografías</strong><span className="mt-1 block text-xs leading-5 text-slate-500">Muestra trabajos y espacios</span></span></Link>
        <Link href="/panel/servicios" className="flex min-w-0 items-center gap-3 rounded-lg border border-slate-200 p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"><Pencil size={19} className="shrink-0 text-emerald-700" /><span className="min-w-0"><strong className="block text-sm text-slate-900">Gestionar servicios</strong><span className="mt-1 block text-xs leading-5 text-slate-500">Tarifas y modalidades existentes</span></span></Link>
        {(count(quotes) ?? 0) > 0 && <Link href="/panel/cotizaciones" className="flex min-w-0 items-center gap-3 rounded-lg border border-slate-200 p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"><FileText size={19} className="shrink-0 text-emerald-700" /><span className="min-w-0"><strong className="block text-sm text-slate-900">Revisar cotizaciones</strong><span className="mt-1 block text-xs leading-5 text-slate-500">Responder y actualizar estado</span></span></Link>}
      </div>
    </WorkspaceSection>
  </div>;
}
