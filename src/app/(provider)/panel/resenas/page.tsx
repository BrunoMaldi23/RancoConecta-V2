import Link from "next/link";
import { Star } from "lucide-react";
import { replyToReviewAction } from "@/app/actions/sprint3";
import { ProviderActionFeedback } from "@/components/providers/ProviderActionFeedback";
import { AdminTablePagination } from "@/components/admin/AdminTablePagination";
import { DataUnavailable, EmptyState, SubmitButton, TextAreaField, WorkspaceHeader, WorkspaceSection, formatDate } from "@/components/workspace/WorkspaceUI";
import { getProviderWorkspace } from "@/lib/providers/workspace";

type Search = { q?: string; rating?: string; orden?: string; pagina?: string; limite?: string; error?: string; actualizado?: string };

export default async function ProviderReviewsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const [{ supabase, provider, providerError }, search] = await Promise.all([getProviderWorkspace("/panel/resenas"), searchParams]);
  if (providerError) return <div className="mx-auto max-w-6xl space-y-6"><WorkspaceHeader title="Reseñas" description="Consulta las opiniones publicadas sobre tu negocio." /><DataUnavailable>No pudimos comprobar tu ficha.</DataUnavailable></div>;
  if (!provider) return <div className="mx-auto max-w-6xl space-y-6"><WorkspaceHeader title="Reseñas" description="Consulta las opiniones publicadas sobre tu negocio." /><EmptyState title="Registra primero tu negocio">Las reseñas aparecerán aquí cuando las personas opinen sobre tu ficha.</EmptyState></div>;
  const query = (search.q ?? "").trim().slice(0, 100);
  const rating = ["1", "2", "3", "4", "5"].includes(search.rating ?? "") ? search.rating! : "";
  const order = search.orden === "antiguas" ? "antiguas" : "recientes";
  const pageSize = [10, 25, 50].includes(Number(search.limite)) ? Number(search.limite) : 25;
  const page = Math.max(1, Number.parseInt(search.pagina ?? "1", 10) || 1);
  let reviewsQuery = supabase.from("reviews").select("id,author_id,rating_overall,rating_quality,rating_punctuality,rating_communication,rating_value,comment,provider_reply,created_at", { count: "exact" }).eq("provider_id", provider.id).eq("is_visible", true).order("created_at", { ascending: order === "antiguas" });
  if (query) reviewsQuery = reviewsQuery.ilike("comment", `%${query.replace(/[%_]/g, "\\$&")}%`);
  if (rating) reviewsQuery = reviewsQuery.eq("rating_overall", Number(rating));
  const { data: reviews, count, error } = await reviewsQuery.range((page - 1) * pageSize, page * pageSize - 1);
  const total = count ?? 0;
  const average = provider.rating_avg;
  const visibleReviewCount = provider.reviews_count;

  return <div className="mx-auto max-w-6xl space-y-6">
    <WorkspaceHeader title="Reseñas" description="Consulta las opiniones que las personas han publicado sobre tu negocio." />
    <ProviderActionFeedback error={search.error} updated={search.actualizado} />
    <div className="grid min-w-0 gap-4 md:grid-cols-[220px_minmax(0,1fr)]">
      <WorkspaceSection title="Tu reputación" description="Reseñas visibles en la ficha pública.">
        {!visibleReviewCount ? <div className="py-2"><p className="font-semibold text-slate-900">Sin reseñas</p><p className="mt-1 text-sm leading-5 text-slate-500">Cuando publiques tu ficha, las opiniones aparecerán aquí.</p></div> : <><p className="flex items-center gap-2 text-3xl font-semibold tabular-nums text-slate-900"><Star size={21} fill="#D97706" stroke="#D97706" />{Number(average).toFixed(1)}<span className="text-sm font-medium text-slate-500">/ 5</span></p><p className="mt-1 text-sm text-slate-600">{visibleReviewCount} {visibleReviewCount === 1 ? "reseña visible" : "reseñas visibles"}</p></>}
      </WorkspaceSection>
      <WorkspaceSection title="Opiniones de clientes" description="Solo puedes consultar las reseñas visibles; su moderación corresponde al equipo de RancoConecta.">
        <form action="/panel/resenas" method="get" className="mb-5 grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_160px_160px_auto_auto]">
          <label className="min-w-0"><span className="sr-only">Buscar en comentarios</span><input name="q" defaultValue={query} placeholder="Buscar en comentarios" className="min-h-11 w-full rounded-lg border border-slate-200/80 bg-white px-3.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20" /></label>
          <label className="sr-only" htmlFor="review-rating">Calificación</label><select id="review-rating" name="rating" defaultValue={rating} className="min-h-11 rounded-lg border border-slate-200/80 bg-white px-3 text-sm"><option value="">Todas las notas</option>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} estrellas</option>)}</select>
          <label className="sr-only" htmlFor="review-order">Orden</label><select id="review-order" name="orden" defaultValue={order} className="min-h-11 rounded-lg border border-slate-200/80 bg-white px-3 text-sm"><option value="recientes">Más recientes</option><option value="antiguas">Más antiguas</option></select>
          <button type="submit" className="min-h-11 rounded-lg bg-[#15803D] px-4 text-sm font-semibold text-white hover:bg-[#166534]">Filtrar</button><Link href="/panel/resenas" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50">Limpiar</Link>
        </form>
        {error ? <DataUnavailable>No pudimos cargar las reseñas.</DataUnavailable> : !reviews?.length ? <EmptyState title={query || rating ? "No encontramos reseñas" : "Aún no tienes reseñas visibles"}>{query || rating ? "Cambia los filtros o limpia la búsqueda." : "Las opiniones publicadas por tus clientes aparecerán en esta sección."}</EmptyState> : <>
          <p className="mb-3 text-sm text-slate-500">{total} reseñas encontradas</p>
          <div className="space-y-3">{reviews.map((review) => <article key={review.id} className="min-w-0 rounded-xl border border-slate-200/80 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><Star size={16} fill="#D97706" stroke="#D97706" aria-hidden="true" /><strong className="text-sm tabular-nums text-slate-900">{review.rating_overall.toFixed(1)} / 5</strong><span className="text-xs text-slate-500">Cliente de RancoConecta</span></div><time dateTime={review.created_at} className="text-xs text-slate-500">{formatDate(review.created_at)}</time></div>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{review.comment}</p>
            {review.provider_reply && <div className="mt-3 rounded-lg bg-slate-50 p-3"><p className="text-xs font-semibold text-slate-700">Tu respuesta</p><p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">{review.provider_reply}</p></div>}
            <form action={replyToReviewAction} className="mt-4 space-y-3 border-t border-slate-100 pt-4"><input type="hidden" name="review_id" value={review.id} /><input type="hidden" name="q" value={query} /><input type="hidden" name="rating" value={rating} /><input type="hidden" name="orden" value={order} /><input type="hidden" name="pagina" value={page} /><input type="hidden" name="limite" value={pageSize} /><TextAreaField label={review.provider_reply ? "Actualizar respuesta" : "Responder a esta reseña"} name="provider_reply" defaultValue={review.provider_reply ?? ""} rows={2} required maxLength={1200} /><SubmitButton pendingLabel="Publicando respuesta…" className="min-h-10 px-3 py-2">{review.provider_reply ? "Guardar respuesta" : "Responder"}</SubmitButton></form>
          </article>)}</div>
          <AdminTablePagination pathname="/panel/resenas" page={page} pageSize={pageSize} total={total} params={{ q: query, rating, orden: order }} label="reseñas" />
        </>}
      </WorkspaceSection>
    </div>
  </div>;
}
