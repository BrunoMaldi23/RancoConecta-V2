import Link from "next/link";
import { redirect } from "next/navigation";
import { Star } from "lucide-react";
import { AdminTablePagination } from "@/components/admin/AdminTablePagination";
import { DataUnavailable, EmptyState, WorkspaceFrame, WorkspaceHeader, WorkspaceSection, formatDate } from "@/components/workspace/WorkspaceUI";
import { requireAdmin } from "@/lib/auth/guards";
import { isQaProvider } from "@/lib/admin/labels";
import { ReviewVisibilityActionForm } from "@/components/admin/ReviewVisibilityActionForm";

type Filters = { resena_q?: string; resena_proveedor_q?: string; resena_estado?: string; resena_rating?: string; resena_orden?: string; resena_proveedor?: string; resena_qa?: string; resena_pagina?: string; resena_limite?: string; actualizado?: string; error?: string };
const emptyUuid = "00000000-0000-0000-0000-000000000000";
const validOrders = ["recientes", "antiguas", "mayor_calificacion", "menor_calificacion"] as const;

export default async function AdminReviewsPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const [{ supabase }, search] = await Promise.all([requireAdmin("/admin/resenas"), searchParams]);
  const q = (search.resena_q ?? "").trim().slice(0, 120);
  const providerQ = (search.resena_proveedor_q ?? "").trim().slice(0, 100);
  const visibility = ["visible", "hidden"].includes(search.resena_estado ?? "") ? search.resena_estado! : "";
  const rating = ["1", "2", "3", "4", "5"].includes(search.resena_rating ?? "") ? Number(search.resena_rating) : null;
  const order = validOrders.includes(search.resena_orden as typeof validOrders[number]) ? search.resena_orden! : "recientes";
  const qa = search.resena_qa === "excluir" ? "excluir" : "incluir";
  const pageSize = [10, 25, 50].includes(Number(search.resena_limite)) ? Number(search.resena_limite) : 25;
  const page = Math.max(1, Number.parseInt(search.resena_pagina ?? "1", 10) || 1);

  const [qaResult, providerMatches] = await Promise.all([
    qa === "excluir" ? supabase.from("providers").select("id").or("business_name.ilike.%[QA-SEED]%,admin_notes.ilike.%[QA-SEED]%") : Promise.resolve({ data: [], error: null }),
    providerQ ? supabase.from("providers").select("id").ilike("business_name", `%${providerQ.replace(/[%_]/g, "\\$&")}%`).limit(1000) : Promise.resolve({ data: [], error: null }),
  ]);
  let reviewsQuery = supabase.from("reviews").select("id,provider_id,author_id,rating_overall,comment,is_visible,created_at,service_hired,is_b2b_company", { count: "exact" }).order(order.startsWith("mayor") ? "rating_overall" : order.startsWith("menor") ? "rating_overall" : "created_at", { ascending: order === "antiguas" || order === "menor_calificacion" }).order("created_at", { ascending: order === "antiguas" });
  if (visibility === "visible") reviewsQuery = reviewsQuery.eq("is_visible", true);
  if (visibility === "hidden") reviewsQuery = reviewsQuery.eq("is_visible", false);
  if (q) reviewsQuery = reviewsQuery.ilike("comment", `%${q.replace(/[%_]/g, "\\$&")}%`);
  if (rating) reviewsQuery = reviewsQuery.eq("rating_overall", rating);
  if (search.resena_proveedor) reviewsQuery = reviewsQuery.eq("provider_id", search.resena_proveedor);
  else if (providerQ) reviewsQuery = reviewsQuery.in("provider_id", providerMatches.data?.length ? providerMatches.data.map((provider) => provider.id) : [emptyUuid]);
  if (qa === "excluir" && qaResult.data?.length) reviewsQuery = reviewsQuery.not("provider_id", "in", `(${qaResult.data.map((provider) => provider.id).join(",")})`);
  const { data: reviews, count, error } = await reviewsQuery.range((page - 1) * pageSize, page * pageSize - 1);
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (page > pages) redirect(`/admin/resenas?${new URLSearchParams({ ...(q ? { resena_q: q } : {}), ...(providerQ ? { resena_proveedor_q: providerQ } : {}), ...(visibility ? { resena_estado: visibility } : {}), ...(rating ? { resena_rating: String(rating) } : {}), resena_orden: order, resena_qa: qa, resena_limite: String(pageSize), resena_pagina: String(pages) })}`);
  const providerIds = [...new Set((reviews ?? []).map((review) => review.provider_id))];
  const authorIds = [...new Set((reviews ?? []).map((review) => review.author_id))];
  const [providerResult, authorResult] = await Promise.all([
    providerIds.length ? supabase.from("providers").select("id,business_name,slug,admin_notes").in("id", providerIds) : Promise.resolve({ data: [], error: null }),
    authorIds.length ? supabase.from("profiles").select("id,full_name").in("id", authorIds) : Promise.resolve({ data: [], error: null }),
  ]);
  const unavailable = Boolean(qaResult.error || providerMatches.error || providerResult.error || authorResult.error);
  const providerById = new Map((providerResult.data ?? []).map((provider) => [provider.id, provider]));
  const authorById = new Map((authorResult.data ?? []).map((author) => [author.id, author.full_name]));
  const context = {
    resena_q: q || undefined,
    resena_proveedor_q: providerQ || undefined,
    resena_estado: visibility || undefined,
    resena_rating: rating ? String(rating) : undefined,
    resena_orden: order,
    resena_proveedor: search.resena_proveedor,
    resena_qa: qa,
  };
  const hrefFor = (changes: Record<string, string | null>) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...context, resena_limite: String(pageSize) })) if (value) params.set(key, value);
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    return `/admin/resenas?${params.toString()}`;
  };
  const qaHref = hrefFor({ resena_qa: qa === "excluir" ? "incluir" : "excluir", resena_pagina: "1" });
  const rowContext = { ...context, resena_pagina: String(page), resena_limite: String(pageSize) };
  const rowQuery = new URLSearchParams(Object.fromEntries(Object.entries(rowContext).filter((entry): entry is [string, string] => Boolean(entry[1])))).toString();

  return <WorkspaceFrame width="max-w-none">
    <WorkspaceHeader title="Reseñas" description="Supervisa las opiniones publicadas sobre los proveedores de RancoConecta." />
    <WorkspaceSection title="Opiniones de clientes" description="Las acciones de ocultamiento y restauración quedan registradas en la bitácora de administración.">
      {search.actualizado && <p role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">Se actualizó la visibilidad de la reseña.</p>}
      {search.error && <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">No pudimos actualizar la reseña. Comprueba permisos y vuelve a intentarlo.</p>}
      <nav aria-label="Visibilidad de reseñas" className="mb-4 flex flex-wrap gap-2">{[["", "Todas"], ["visible", "Visibles"], ["hidden", "Ocultas"]].map(([value, label]) => <Link key={value} href={hrefFor({ resena_estado: value || null, resena_pagina: "1" })} aria-current={visibility === value ? "page" : undefined} className={`inline-flex min-h-9 items-center rounded-lg border px-3 text-sm font-medium transition-colors ${visibility === value ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>{label}</Link>)}</nav>
      <form action="/admin/resenas" method="get" className="mb-4 grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6 xl:items-end">
        <input type="hidden" name="resena_pagina" value="1" /><input type="hidden" name="resena_limite" value={pageSize} /><input type="hidden" name="resena_qa" value={qa} />
        <label className="text-sm font-medium text-slate-700 xl:col-span-2">Buscar en el comentario<input name="resena_q" defaultValue={q} placeholder="Palabras del comentario" className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20" /></label>
        <label className="text-sm font-medium text-slate-700 xl:col-span-2">Proveedor<input name="resena_proveedor_q" defaultValue={providerQ} placeholder="Nombre comercial" className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20" />{search.resena_proveedor && <input type="hidden" name="resena_proveedor" value={search.resena_proveedor} />}</label>
        <label className="text-sm font-medium text-slate-700">Calificación<select name="resena_rating" defaultValue={rating ? String(rating) : ""} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="">Todas</option>{[5, 4, 3, 2, 1].map((score) => <option key={score} value={score}>{score} / 5</option>)}</select></label>
        <label className="text-sm font-medium text-slate-700">Ordenar por<select name="resena_orden" defaultValue={order} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="recientes">Más recientes</option><option value="antiguas">Más antiguas</option><option value="mayor_calificacion">Mayor calificación</option><option value="menor_calificacion">Menor calificación</option></select></label>
        {visibility && <input type="hidden" name="resena_estado" value={visibility} />}
        <div className="flex items-center gap-2 xl:col-span-6"><button className="h-10 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800">Aplicar filtros</button><Link href={qaHref} className={`inline-flex h-10 items-center rounded-lg border px-3 text-sm font-medium ${qa === "excluir" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>{qa === "excluir" ? "Incluir QA-SEED" : "Excluir QA-SEED"}</Link>{(q || providerQ || rating || visibility || order !== "recientes" || qa !== "incluir") && <Link href="/admin/resenas" className="inline-flex h-10 items-center rounded-lg border border-slate-200 px-3 text-sm text-slate-600 hover:bg-slate-50">Limpiar filtros</Link>}<span aria-live="polite" className="ml-auto text-sm text-slate-500">{total.toLocaleString("es-CL")} reseñas</span></div>
      </form>
      {error || unavailable ? <DataUnavailable>No se pudieron consultar las reseñas y sus datos asociados. Revisa los permisos de lectura administrativa.</DataUnavailable> : !reviews?.length ? <EmptyState title="No hay reseñas con estos filtros">Cambia la búsqueda o la visibilidad para revisar otras opiniones.</EmptyState> : <div className="overflow-x-auto rounded-lg border border-slate-200/80"><table className="w-full min-w-[980px] text-left text-sm"><thead className="bg-slate-50 text-xs font-semibold text-slate-600"><tr>{["Proveedor", "Comentario", "Calificación", "Autor", "Fecha", "Estado", "Acción"].map((label) => <th key={label} scope="col" className="px-3.5 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{reviews.map((review) => { const provider = providerById.get(review.provider_id); const qaRecord = provider ? isQaProvider(provider) : false; return <tr key={review.id} className="align-top hover:bg-slate-50/60">
        <td className="max-w-48 px-3.5 py-3">{provider ? <div className="min-w-0"><Link href={`/admin/proveedores/${provider.id}`} className="block truncate font-medium text-slate-900 hover:text-emerald-800 hover:underline">{provider.business_name}</Link>{qaRecord && <span className="mt-1 inline-flex rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">QA-SEED</span>}</div> : <span className="text-slate-500">Proveedor no disponible</span>}</td>
        <td className="max-w-[360px] px-3.5 py-3"><p className="line-clamp-2 break-words text-slate-700">{review.comment}</p><details className="mt-1"><summary className="cursor-pointer text-xs font-medium text-emerald-800 hover:underline">Ver comentario completo</summary><p className="mt-2 max-w-xl whitespace-pre-wrap break-words text-sm leading-5 text-slate-600">{review.comment}</p><Link href={`/admin/resenas/${review.id}?${rowQuery}`} className="mt-2 inline-flex text-xs font-semibold text-emerald-800 hover:underline">Abrir detalle</Link></details></td>
        <td className="whitespace-nowrap px-3.5 py-3"><span className="inline-flex items-center gap-1.5 font-semibold tabular-nums text-slate-800"><Star size={15} fill="#D97706" stroke="#D97706" aria-hidden="true" />{review.rating_overall}/5</span></td>
        <td className="max-w-36 truncate px-3.5 py-3 text-slate-600">{authorById.get(review.author_id) || "Usuario"}</td>
        <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">{formatDate(review.created_at)}</td>
        <td className="px-3.5 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${review.is_visible ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>{review.is_visible ? "Visible" : "Oculta"}</span></td>
        <td className="px-3.5 py-3"><div className="flex items-center gap-2"><Link href={`/admin/resenas/${review.id}?${rowQuery}`} className="font-medium text-emerald-800 hover:underline">Revisar</Link><ReviewVisibilityActionForm reviewId={review.id} isVisible={review.is_visible} context={rowContext} compact /></div></td>
      </tr>; })}</tbody></table></div>}
      {reviews?.length ? <AdminTablePagination pathname="/admin/resenas" page={page} pageSize={pageSize} total={total} params={context} label="reseñas" pageParam="resena_pagina" pageSizeParam="resena_limite" /> : null}
    </WorkspaceSection>
  </WorkspaceFrame>;
}
