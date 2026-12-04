import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Star } from "lucide-react";
import { ReviewVisibilityActionForm } from "@/components/admin/ReviewVisibilityActionForm";
import { DataUnavailable, WorkspaceFrame, WorkspaceHeader, WorkspaceSection, formatDate } from "@/components/workspace/WorkspaceUI";
import { requireAdmin } from "@/lib/auth/guards";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Context = { resena_q?: string; resena_proveedor_q?: string; resena_estado?: string; resena_rating?: string; resena_orden?: string; resena_proveedor?: string; resena_qa?: string; resena_pagina?: string; resena_limite?: string };

export default async function AdminReviewDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Context> }) {
  const [{ supabase }, { id }, context] = await Promise.all([requireAdmin("/admin/resenas"), params, searchParams]);
  if (!uuid.test(id)) notFound();
  const { data: review, error } = await supabase.from("reviews").select("id,provider_id,author_id,is_b2b_company,service_hired,rating_overall,rating_quality,rating_punctuality,rating_communication,rating_value,comment,provider_reply,is_visible,created_at").eq("id", id).maybeSingle();
  if (error) return <WorkspaceFrame width="max-w-none"><DataUnavailable>No se pudo consultar esta reseña.</DataUnavailable></WorkspaceFrame>;
  if (!review) notFound();
  const [provider, author, audit] = await Promise.all([
    supabase.from("providers").select("id,business_name,slug").eq("id", review.provider_id).maybeSingle(),
    supabase.from("profiles").select("id,full_name").eq("id", review.author_id).maybeSingle(),
    supabase.from("admin_audit_logs").select("id,action,details,created_at").eq("entity_type", "review").eq("entity_id", id).order("created_at", { ascending: false }).limit(20),
  ]);
  const listParams = new URLSearchParams();
  for (const [key, value] of Object.entries(context)) if (value) listParams.set(key, value);
  const listHref = `/admin/resenas${listParams.size ? `?${listParams.toString()}` : ""}`;

  return <WorkspaceFrame width="max-w-none">
    <Link href={listHref} className="mb-4 inline-flex min-h-9 items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-800"><ArrowLeft size={16} />Volver a reseñas</Link>
    <WorkspaceHeader title="Detalle de reseña" description={`Opinión recibida el ${formatDate(review.created_at)}.`} actions={provider.data ? <Link href={`/admin/proveedores/${provider.data.id}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Ficha del proveedor <ExternalLink size={15} /></Link> : undefined} />
    {audit.error ? <DataUnavailable>No pudimos consultar el historial de moderación.</DataUnavailable> : null}
    <div className="mt-5 grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <WorkspaceSection title="Opinión completa"><div className="flex flex-wrap items-center gap-3"><span className="inline-flex items-center gap-1.5 text-lg font-semibold tabular-nums text-slate-900"><Star size={18} fill="#D97706" stroke="#D97706" aria-hidden="true" />{review.rating_overall}/5</span><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${review.is_visible ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>{review.is_visible ? "Visible" : "Oculta"}</span><time className="text-sm text-slate-500" dateTime={review.created_at}>{formatDate(review.created_at)}</time></div>
        <p className="mt-5 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{review.comment}</p>
        {review.service_hired && <p className="mt-4 text-sm text-slate-600">Servicio mencionado: <strong className="font-medium text-slate-800">{review.service_hired}</strong></p>}
        {review.provider_reply && <div className="mt-5 rounded-lg border-l-2 border-emerald-600 bg-slate-50 p-4"><p className="text-sm font-semibold text-slate-800">Respuesta del proveedor</p><p className="mt-1 whitespace-pre-wrap break-words text-sm leading-5 text-slate-600">{review.provider_reply}</p></div>}
        <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">{[["Calidad", review.rating_quality], ["Puntualidad", review.rating_punctuality], ["Comunicación", review.rating_communication], ["Relación precio-valor", review.rating_value]].map(([label, value]) => <div key={String(label)} className="rounded-lg bg-slate-50 p-3"><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-1 text-base font-semibold tabular-nums text-slate-900">{value}/5</dd></div>)}</dl>
      </WorkspaceSection>
      <aside className="min-w-0 space-y-4">
        <WorkspaceSection title="Relaciones"><p className="text-sm text-slate-500">Proveedor</p>{provider.data ? <Link href={`/admin/proveedores/${provider.data.id}`} className="mt-1 block break-words font-semibold text-emerald-800 hover:underline">{provider.data.business_name}</Link> : <p className="mt-1 text-sm text-slate-600">No disponible</p>}<p className="mt-4 text-sm text-slate-500">Autor</p><p className="mt-1 break-words font-medium text-slate-900">{author.data?.full_name || "Usuario"}</p><p className="mt-1 text-xs text-slate-500">{review.is_b2b_company ? "Reseña de cliente empresa" : "Reseña de cliente"}</p></WorkspaceSection>
        <WorkspaceSection title="Visibilidad"><p className="text-sm leading-5 text-slate-600">{review.is_visible ? "Esta reseña se muestra en la ficha pública." : "Esta reseña está oculta y no se muestra en la ficha pública."}</p><div className="mt-3"><ReviewVisibilityActionForm reviewId={review.id} isVisible={review.is_visible} context={{ ...context, resena_pagina: context.resena_pagina ?? "1", resena_limite: context.resena_limite ?? "25" }} /></div></WorkspaceSection>
        <WorkspaceSection title="Historial de moderación">{audit.error ? <p className="text-sm text-rose-700">No se pudo leer la bitácora.</p> : !audit.data?.length ? <p className="text-sm text-slate-500">No hay acciones registradas para esta reseña.</p> : <ul className="divide-y divide-slate-100">{audit.data.map((entry) => <li key={entry.id} className="py-3 first:pt-0"><div className="flex items-center justify-between gap-2"><span className="text-sm font-medium text-slate-800">{entry.action === "hide" ? "Ocultada" : entry.action === "show" ? "Restaurada" : entry.action}</span><time className="text-xs text-slate-500">{formatDate(entry.created_at)}</time></div></li>)}</ul>}</WorkspaceSection>
      </aside>
    </div>
  </WorkspaceFrame>;
}
