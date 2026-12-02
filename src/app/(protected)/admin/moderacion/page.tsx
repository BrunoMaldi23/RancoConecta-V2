import Link from "next/link";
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
  let providerQuery = supabase.from("providers").select("*", { count: "exact" }).eq("verification_status", selected).order("created_at", { ascending: false }).range((page - 1) * pageSize, page * pageSize - 1);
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
  return <WorkspaceFrame width="max-w-[1360px]">
    <WorkspaceHeader title="Moderación y verificación" description="Revisa las fichas y reseñas con datos enviados por sus autores." />
    {search.error && <QueryNotice active param="error" value={search.error} tone="error">{search.error === "service" ? "La acción administrativa no está disponible en este entorno." : search.error === "audit" ? "La decisión ya se aplicó, pero no pudo registrarse en auditoría. Revisa la migración 004 y la política de inserción para perfiles admin." : "No pudimos guardar la decisión. Revisa los permisos y vuelve a intentarlo."}</QueryNotice>}{search.actualizado && <QueryNotice active param="actualizado" value={search.actualizado}>La moderación quedó registrada.</QueryNotice>}
    <div className="flex flex-col gap-6 lg:flex-row"><PanelNav kind="admin" /><div className="min-w-0 flex-1 space-y-7">
      <form className="flex flex-wrap gap-2" action="/admin/moderacion"><input type="hidden" name="estado" value={selected} /><label className="sr-only" htmlFor="moderation-q">Buscar proveedor</label><input id="moderation-q" name="q" defaultValue={query} placeholder="Buscar negocio" className="min-w-0 flex-1 rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm sm:max-w-sm" /><button className="rounded-lg bg-[#15803D] px-4 py-2 text-sm font-semibold text-white">Buscar</button></form>
      <nav aria-label="Filtros de moderación" className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-4">{states.map(([value, label]) => <Link key={value} href={moderationHref({ estado: value, pagina: "1" })} aria-current={selected === value ? "page" : undefined} className={`rounded-full border px-4 py-2 text-sm font-medium ${selected === value ? "border-[#15803D] bg-[#DCFCE7] text-[#14532D]" : "border-[#E2E8F0] text-[#475569] hover:border-[#0F172A]"}`}>{label}</Link>)}</nav>
      {providerResult.error || profiles.error || reviewResult.error || categoryResult.error || locationResult.error ? <DataUnavailable /> : <WorkspaceSection title={`Proveedores · ${states.find(([value]) => value === selected)?.[1]}`} description="Aprobar publica el sello de verificación. Rechazar o suspender conserva el registro y sus notas.">
        {!providerResult.data?.length ? <EmptyState title="No hay proveedores en este estado">Las nuevas fichas aparecerán aquí cuando se registren.</EmptyState> : <div className="space-y-4">{providerResult.data.map((provider) => {
          const profile = profileById.get(provider.owner_id);
          return <article key={provider.id} className="grid gap-4 rounded-2xl border border-slate-200/90 p-4 md:p-5 xl:grid-cols-[minmax(0,1fr)_340px]"><div className="min-w-0"><div className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><h2 className="line-clamp-1 font-semibold text-slate-900">{provider.business_name}</h2><p className="mt-1 break-all text-sm text-slate-600">{profile?.full_name ?? "Sin nombre de perfil"} · {profile?.email ?? "Sin correo"}</p></div><span className={`rounded-full px-3 py-1 text-xs font-medium ${provider.verification_status === "approved" ? "bg-emerald-50 text-emerald-800" : provider.verification_status === "pending" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}>{provider.verification_status}</span></div><p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600">{provider.description}</p><div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500"><span>Creado {formatDate(provider.created_at)}</span><span>{provider.emits_invoice ? "Emite factura" : "Sin factura declarada"}</span><span>{provider.rut_company ?? "Sin RUT de empresa"}</span><span>{categoryById.get(provider.category_id) ?? "Sin categoría"}</span><span>{locationById.get(provider.main_location_id) ?? "Sin localidad"}</span></div>{provider.coverage_location_ids.length > 0 && <p className="mt-2 text-xs text-emerald-800">Cobertura: {provider.coverage_location_ids.map((id) => locationById.get(id)).filter(Boolean).join(" · ")}</p>}{provider.is_active && provider.verification_status === "approved" && (provider.plan_tier === "free" || (provider.subscription_status === "active" && Boolean(provider.subscription_expires_at && new Date(provider.subscription_expires_at) > new Date()))) ? <Link href={`/proveedor/${provider.slug}`} className="mt-3 inline-flex text-sm font-semibold text-emerald-800 hover:underline">Revisar ficha pública</Link> : <p className="mt-3 text-xs text-slate-500">La ficha todavía no está habilitada para el público.</p>}</div>
            <form action={moderateProviderAction} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"><input type="hidden" name="provider_id" value={provider.id} /><TextAreaField label="Nota administrativa" name="admin_notes" defaultValue={provider.admin_notes ?? ""} rows={2} maxLength={1000} /><div className="flex flex-wrap gap-2"><SubmitButton name="decision" value="approve" pendingLabel="Aprobando…" className="px-3 py-2 text-xs">Aprobar</SubmitButton><SubmitButton name="decision" value="reject" pendingLabel="Rechazando…" tone="secondary" className="border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 hover:bg-amber-100">Rechazar</SubmitButton><SubmitButton name="decision" value="suspend" pendingLabel="Suspendiendo…" tone="secondary" className="border-slate-300 px-3 py-2 text-xs text-slate-700 hover:bg-slate-100">Suspender</SubmitButton></div></form>
          </article>;
        })}</div>}
        {(providerResult.count ?? 0) > pageSize && <nav aria-label="Paginación de proveedores" className="mt-5 flex items-center justify-between text-sm"><span className="text-[#475569]">Página {page} de {providerPages}</span><div className="flex gap-2">{page > 1 && <Link className="rounded-md border px-3 py-2" href={moderationHref({ pagina: String(page - 1) })}>Anterior</Link>}{page < providerPages && <Link className="rounded-md border px-3 py-2" href={moderationHref({ pagina: String(page + 1) })}>Siguiente</Link>}</div></nav>}
      </WorkspaceSection>}
      <WorkspaceSection title="Reseñas" description="Oculta reseñas que incumplan las reglas del sitio. La acción queda en la bitácora de administración.">
        <form action="/admin/moderacion" className="mb-4 flex flex-wrap gap-2"><input type="hidden" name="estado" value={selected} /><input type="hidden" name="pagina" value={String(page)} /><label className="sr-only" htmlFor="review-q">Buscar reseña</label><input id="review-q" name="resena_q" defaultValue={reviewQuery} placeholder="Buscar en comentarios" className="min-w-0 flex-1 rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm sm:max-w-sm" /><label className="sr-only" htmlFor="review-state">Estado de reseña</label><select id="review-state" name="resena_estado" defaultValue={reviewState} className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm"><option value="">Todas</option><option value="visible">Visibles</option><option value="hidden">Ocultas</option></select><button className="rounded-lg bg-[#15803D] px-4 py-2 text-sm font-semibold text-white">Filtrar</button></form>
        {!reviewResult.data?.length ? <EmptyState title="No hay reseñas registradas">Las reseñas se mostrarán aquí cuando existan.</EmptyState> : <div className="divide-y divide-[#E2E8F0]">{reviewResult.data.map((review) => <article key={review.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"><div className="max-w-2xl"><div className="flex gap-2 text-sm"><strong className="text-[#0F172A]">{review.rating_overall} / 5</strong><span className="text-xs text-[#64748B]">{formatDate(review.created_at)}</span><span className="text-xs text-[#64748B]">{review.is_visible ? "Visible" : "Oculta"}</span></div><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#475569]">{review.comment}</p></div><form action={moderateReviewAction}><input type="hidden" name="review_id" value={review.id} /><input type="hidden" name="visible" value={String(!review.is_visible)} /><SubmitButton tone="secondary" pendingLabel={review.is_visible ? "Ocultando…" : "Publicando…"}>{review.is_visible ? "Ocultar" : "Mostrar"}</SubmitButton></form></article>)}</div>}
        {(reviewResult.count ?? 0) > pageSize && <nav aria-label="Paginación de reseñas" className="mt-5 flex items-center justify-between text-sm"><span className="text-[#475569]">Página {reviewPage} de {reviewPages}</span><div className="flex gap-2">{reviewPage > 1 && <Link className="rounded-md border px-3 py-2" href={moderationHref({ resena_pagina: String(reviewPage - 1) })}>Anterior</Link>}{reviewPage < reviewPages && <Link className="rounded-md border px-3 py-2" href={moderationHref({ resena_pagina: String(reviewPage + 1) })}>Siguiente</Link>}</div></nav>}
      </WorkspaceSection>
    </div></div>
  </WorkspaceFrame>;
}
