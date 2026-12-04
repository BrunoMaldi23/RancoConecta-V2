import Link from "next/link";
import { redirect } from "next/navigation";
import { moderateProviderAction, moderateReviewAction } from "@/app/actions/sprint3";
import { DataUnavailable, EmptyState, PanelNav, SubmitButton, TextAreaField, WorkspaceFrame, WorkspaceHeader, WorkspaceSection, formatDate } from "@/components/workspace/WorkspaceUI";
import { QueryNotice } from "@/components/workspace/QueryNotice";
import { requireAdmin } from "@/lib/auth/guards";

const states = [["pending", "Pendientes"], ["approved", "Verificados"], ["rejected", "Rechazados"], ["suspended", "Suspendidos"]];

export default async function AdminModerationPage({ searchParams }: { searchParams: Promise<{ estado?: string; q?: string; pagina?: string; resena_q?: string; resena_estado?: string; resena_pagina?: string; error?: string; actualizado?: string }> }) {
  const [{ supabase }, search] = await Promise.all([requireAdmin("/admin/moderacion"), searchParams]);
  const selected = states.some(([value]) => value === search.estado) ? search.estado! : "pending";
  const query = search.q?.trim() ?? "";
  const pageSize = 20;
  const page = Math.max(1, Number.parseInt(search.pagina ?? "1", 10) || 1);
  const reviewPage = Math.max(1, Number.parseInt(search.resena_pagina ?? "1", 10) || 1);
  const reviewQuery = search.resena_q?.trim() ?? "";
  const reviewState = search.resena_estado ?? "";
  let providerQuery = supabase.from("providers").select("id, owner_id, business_name, slug, category_id, main_location_id, coverage_location_ids, description, created_at, emits_invoice, rut_company, verification_status, is_active, plan_tier, subscription_status, subscription_expires_at, admin_notes", { count: "exact" }).eq("verification_status", selected).order("created_at", { ascending: false }).range((page - 1) * pageSize, page * pageSize - 1);
  if (query) providerQuery = providerQuery.ilike("business_name", `%${query.replace(/[%_]/g, "\\$&")}%`);
  let reviewsQuery = supabase.from("reviews").select("*", { count: "exact" }).order("created_at", { ascending: false }).range((reviewPage - 1) * pageSize, reviewPage * pageSize - 1);
  if (reviewState === "visible") reviewsQuery = reviewsQuery.eq("is_visible", true);
  if (reviewState === "hidden") reviewsQuery = reviewsQuery.eq("is_visible", false);
  if (reviewQuery) reviewsQuery = reviewsQuery.ilike("comment", `%${reviewQuery.replace(/[%_]/g, "\\$&")}%`);
  const [providerResult, reviewResult] = await Promise.all([providerQuery, reviewsQuery]);
  const categoryIds = [...new Set((providerResult.data ?? []).map((item) => item.category_id))];
  const locationIds = [...new Set((providerResult.data ?? []).flatMap((item) => [item.main_location_id, ...item.coverage_location_ids]))];
  const [categoryResult, locationResult] = await Promise.all([
    categoryIds.length ? supabase.from("categories").select("id, name").in("id", categoryIds) : Promise.resolve({ data: [], error: null }),
    locationIds.length ? supabase.from("locations").select("id, name").in("id", locationIds) : Promise.resolve({ data: [], error: null }),
  ]);
  const categoryById = new Map((categoryResult.data ?? []).map((item) => [item.id, item.name]));
  const locationById = new Map((locationResult.data ?? []).map((item) => [item.id, item.name]));
  const profiles = providerResult.data?.length ? await supabase.from("profiles").select("id, full_name, email").in("id", providerResult.data.map((item) => item.owner_id)) : { data: [], error: null };
  const profileById = new Map((profiles.data ?? []).map((item) => [item.id, item]));
  const reviewProviderIds = [...new Set((reviewResult.data ?? []).map((review) => review.provider_id))];
  const reviewProviders = reviewProviderIds.length ? await supabase.from("providers").select("id, business_name, slug").in("id", reviewProviderIds) : { data: [], error: null };
  const reviewProviderById = new Map((reviewProviders.data ?? []).map((provider) => [provider.id, provider]));
  const providerPages = Math.max(1, Math.ceil((providerResult.count ?? 0) / pageSize));
  const reviewPages = Math.max(1, Math.ceil((reviewResult.count ?? 0) / pageSize));
  const moderationHref = (changes: Record<string, string | null>) => {
    const params = new URLSearchParams({ estado: selected, pagina: String(page), resena_pagina: String(reviewPage) });
    if (query) params.set("q", query);
    if (reviewQuery) params.set("resena_q", reviewQuery);
    if (reviewState) params.set("resena_estado", reviewState);
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    return `/admin/moderacion?${params.toString()}`;
  };
  if ((providerResult.count ?? 0) > 0 && page > providerPages) redirect(moderationHref({ pagina: String(providerPages) }));
  if ((reviewResult.count ?? 0) > 0 && reviewPage > reviewPages) redirect(moderationHref({ resena_pagina: String(reviewPages) }));
  return <WorkspaceFrame width="max-w-none">
    <WorkspaceHeader title="Moderación y verificación" description="Revisa las fichas y reseñas con datos enviados por sus autores." />
    {search.error && <QueryNotice active param="error" value={search.error} tone="error">{search.error === "service" ? "La acción administrativa no está disponible en este entorno." : search.error === "audit" ? "La decisión ya se aplicó, pero no pudo registrarse en auditoría. Revisa la migración 004 y la política de inserción para perfiles admin." : "No pudimos guardar la decisión. Revisa los permisos y vuelve a intentarlo."}</QueryNotice>}{search.actualizado && <QueryNotice active param="actualizado" value={search.actualizado}>La moderación quedó registrada.</QueryNotice>}
    <div className="flex min-w-0 flex-col gap-6 lg:flex-row"><PanelNav kind="admin" /><div className="min-w-0 flex-1 space-y-6">
      <form className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end" action="/admin/moderacion"><input type="hidden" name="estado" value={selected} /><input type="hidden" name="resena_q" value={reviewQuery} /><input type="hidden" name="resena_estado" value={reviewState} /><input type="hidden" name="resena_pagina" value={reviewPage} /><label className="min-w-0 text-sm font-medium text-slate-700" htmlFor="moderation-q">Buscar proveedor<input id="moderation-q" name="q" defaultValue={query} placeholder="Nombre del negocio" className="mt-1.5 h-11 w-full min-w-0 rounded-lg border border-slate-200/80 px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20" /></label><button className="h-11 rounded-lg bg-[#15803D] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#166534]">Buscar</button></form>
      <nav aria-label="Filtros de moderación" className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-4">{states.map(([value, label]) => <Link key={value} href={moderationHref({ estado: value, pagina: "1" })} aria-current={selected === value ? "page" : undefined} className={`rounded-full border px-4 py-2 text-sm font-medium ${selected === value ? "border-[#15803D] bg-[#DCFCE7] text-[#14532D]" : "border-[#E2E8F0] text-[#475569] hover:border-[#0F172A]"}`}>{label}</Link>)}</nav>
      {providerResult.error || profiles.error || reviewResult.error || reviewProviders.error || categoryResult.error || locationResult.error ? <DataUnavailable /> : <WorkspaceSection title={`Proveedores · ${states.find(([value]) => value === selected)?.[1]}`} description="Aprobar publica el sello de verificación. Rechazar o suspender conserva el registro y sus notas.">
        {!providerResult.data?.length ? <EmptyState title="No hay proveedores en este estado">Las nuevas fichas aparecerán aquí cuando se registren.</EmptyState> : <div className="space-y-2.5">{providerResult.data.map((provider) => {
          const profile = profileById.get(provider.owner_id);
          const queueAgeDays = Math.max(0, Math.floor((new Date().getTime() - new Date(provider.created_at).getTime()) / 86400000));
          const isQaSeed = provider.admin_notes?.includes("[QA-SEED]") ?? provider.business_name.includes("[QA-SEED]");
          const coverage = provider.coverage_location_ids.map((id) => locationById.get(id)).filter(Boolean).join(" · ");
          const isPublic = provider.is_active && provider.verification_status === "approved" && (provider.plan_tier === "free" || (provider.subscription_status === "active" && Boolean(provider.subscription_expires_at && new Date(provider.subscription_expires_at) > new Date())));
          return <article key={provider.id} className="grid min-w-0 gap-3 rounded-xl border border-slate-200/80 bg-white p-3 sm:p-4 xl:grid-cols-[minmax(0,1fr)_270px] xl:items-start">
            <div className="min-w-0">
              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5">
                <h2 className="min-w-0 max-w-full truncate text-sm font-semibold leading-5 text-slate-900 sm:text-base">{provider.business_name}</h2>
                {isQaSeed && <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-slate-500">QA-SEED</span>}
                <span className={"shrink-0 rounded-full px-2.5 py-1 text-xs font-medium " + (provider.verification_status === "approved" ? "bg-emerald-50 text-emerald-800" : provider.verification_status === "pending" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600")}>{states.find(([value]) => value === provider.verification_status)?.[1] ?? provider.verification_status}</span>
              </div>
              <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs leading-4 text-slate-600">
                <span className="min-w-0 max-w-full truncate">{profile?.full_name ?? "Sin nombre de perfil"}</span><span className="hidden text-slate-300 sm:inline" aria-hidden="true">·</span><span className="min-w-0 max-w-full truncate" title={profile?.email ?? "Sin correo"}>{profile?.email ?? "Sin correo"}</span>
              </div>
              <p className="mt-2 line-clamp-2 break-words text-sm leading-5 text-slate-600">{provider.description}</p>
              <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs leading-4 text-slate-600">
                <span className="min-w-0 max-w-full truncate" title={categoryById.get(provider.category_id) ?? "Sin categoría"}><strong className="font-medium text-slate-500">Rubro</strong> · {categoryById.get(provider.category_id) ?? "Sin categoría"}</span>
                <span className="min-w-0 max-w-full truncate" title={[locationById.get(provider.main_location_id) ?? "Sin localidad", coverage].filter(Boolean).join(" · ")}><strong className="font-medium text-slate-500">Localidad/cobertura</strong> · {[locationById.get(provider.main_location_id) ?? "Sin localidad", coverage].filter(Boolean).join(" · ")}</span>
                <span className="shrink-0"><strong className="font-medium text-slate-500">Factura</strong> · {provider.emits_invoice ? "Sí" : "No declarada"}</span>
                {provider.rut_company && <span className="max-w-full truncate" title={provider.rut_company}><strong className="font-medium text-slate-500">RUT</strong> · {provider.rut_company}</span>}
                <span className="shrink-0"><strong className="font-medium text-slate-500">Creado</strong> · {formatDate(provider.created_at)}{selected === "pending" && <span className="text-amber-800"> · {queueAgeDays} {queueAgeDays === 1 ? "día" : "días"} en espera</span>}</span>
              </div>
              <div className="mt-2">{isPublic ? <Link href={"/proveedor/" + provider.slug} className="inline-flex max-w-full truncate text-xs font-semibold text-emerald-800 hover:underline">Abrir ficha pública</Link> : <span className="text-xs text-slate-500">Ficha no visible al público</span>}</div>
            </div>
            <form action={moderateProviderAction} className="min-w-0 border-t border-slate-100 pt-2.5 xl:border-l xl:border-t-0 xl:pl-3 xl:pt-0"><input type="hidden" name="provider_id" value={provider.id} /><input type="hidden" name="estado" value={selected} /><input type="hidden" name="q" value={query} /><input type="hidden" name="pagina" value={page} />
              <details className="group"><summary className="cursor-pointer list-none text-xs font-medium text-slate-600 marker:hidden hover:text-slate-900"><span>{provider.admin_notes ? "Ver nota administrativa" : "Añadir nota administrativa (opcional)"}</span></summary><TextAreaField label="Nota administrativa" name="admin_notes" defaultValue={provider.admin_notes ?? ""} rows={2} maxLength={1000} /></details>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <SubmitButton name="decision" value="approve" pendingLabel="Aprobando…" confirmMessage={"¿Aprobar y publicar " + provider.business_name + "?"} className="px-2.5 py-1.5 text-xs">Aprobar</SubmitButton>
                <SubmitButton name="decision" value="reject" pendingLabel="Rechazando…" confirmMessage={"¿Rechazar la ficha de " + provider.business_name + "?"} tone="secondary" className="border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 hover:bg-amber-100">Rechazar</SubmitButton>
                <SubmitButton name="decision" value="suspend" pendingLabel="Suspendiendo…" confirmMessage={"¿Suspender la ficha pública de " + provider.business_name + "?"} tone="secondary" className="border-slate-300 px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-100">Suspender</SubmitButton>
              </div>
            </form>
          </article>;
        })}</div>}
        {(providerResult.count ?? 0) > pageSize && <nav aria-label="Paginación de proveedores" className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm"><span className="text-[#475569]">Mostrando {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, providerResult.count ?? 0)} de {providerResult.count ?? 0} · página {page} de {providerPages}</span><div className="flex gap-2">{page > 1 && <Link className="rounded-md border px-3 py-2" href={moderationHref({ pagina: String(page - 1) })}>Anterior</Link>}{page < providerPages && <Link className="rounded-md border px-3 py-2" href={moderationHref({ pagina: String(page + 1) })}>Siguiente</Link>}</div></nav>}
      </WorkspaceSection>}
      <WorkspaceSection id="resenas" title="Reseñas" description="Oculta reseñas que incumplan las reglas del sitio. La acción queda en la bitácora de administración.">
        <form action="/admin/moderacion" className="mb-5 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end"><input type="hidden" name="estado" value={selected} /><input type="hidden" name="pagina" value={String(page)} /><input type="hidden" name="q" value={query} /><label className="min-w-0 text-sm font-medium text-slate-700" htmlFor="review-q">Buscar reseña<input id="review-q" name="resena_q" defaultValue={reviewQuery} placeholder="Comentario" className="mt-1.5 h-11 w-full min-w-0 rounded-lg border border-slate-200/80 px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20" /></label><label className="min-w-0 text-sm font-medium text-slate-700" htmlFor="review-state">Estado<select id="review-state" name="resena_estado" defaultValue={reviewState} className="mt-1.5 h-11 w-full min-w-0 rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20"><option value="">Todas</option><option value="visible">Visibles</option><option value="hidden">Ocultas</option></select></label><button className="h-11 rounded-lg bg-[#15803D] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#166534]">Filtrar</button></form>
        {!reviewResult.data?.length ? <EmptyState title="No hay reseñas en este filtro">Prueba con otro estado o comentario; el registro completo se mantiene en la bitácora.</EmptyState> : <div className="divide-y divide-slate-100">{reviewResult.data.map((review) => { const reviewedProvider = reviewProviderById.get(review.provider_id); return <article key={review.id} className="flex min-w-0 flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0 max-w-2xl"><div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"><strong className="text-[#0F172A]">{review.rating_overall} / 5</strong><span className="text-sm text-slate-600">{formatDate(review.created_at)}</span><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{review.is_visible ? "Visible" : "Oculta"}</span></div><p className="mt-1 text-xs text-slate-600">Proveedor: {reviewedProvider ? <Link href={`/proveedor/${reviewedProvider.slug}`} className="font-medium text-emerald-800 hover:underline">{reviewedProvider.business_name}</Link> : "Ficha no disponible"}</p><p className="mt-2 break-words whitespace-pre-wrap text-sm leading-5 text-[#475569]">{review.comment}</p></div><form className="shrink-0" action={moderateReviewAction}><input type="hidden" name="review_id" value={review.id} /><input type="hidden" name="visible" value={String(!review.is_visible)} /><input type="hidden" name="estado" value={selected} /><input type="hidden" name="q" value={query} /><input type="hidden" name="pagina" value={page} /><input type="hidden" name="resena_q" value={reviewQuery} /><input type="hidden" name="resena_estado" value={reviewState} /><input type="hidden" name="resena_pagina" value={reviewPage} /><SubmitButton tone="secondary" pendingLabel={review.is_visible ? "Ocultando…" : "Publicando…"} confirmMessage={review.is_visible ? "¿Ocultar esta reseña?" : "¿Volver a mostrar esta reseña?"}>{review.is_visible ? "Ocultar" : "Mostrar"}</SubmitButton></form></article>; })}</div>}
        {(reviewResult.count ?? 0) > pageSize && <nav aria-label="Paginación de reseñas" className="mt-5 flex items-center justify-between text-sm"><span className="text-[#475569]">Página {reviewPage} de {reviewPages}</span><div className="flex gap-2">{reviewPage > 1 && <Link className="rounded-md border px-3 py-2" href={moderationHref({ resena_pagina: String(reviewPage - 1) })}>Anterior</Link>}{reviewPage < reviewPages && <Link className="rounded-md border px-3 py-2" href={moderationHref({ resena_pagina: String(reviewPage + 1) })}>Siguiente</Link>}</div></nav>}
      </WorkspaceSection>
    </div></div>
  </WorkspaceFrame>;
}
