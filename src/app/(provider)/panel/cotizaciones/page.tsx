import Link from "next/link";
import { Mail, MessageCircle, Search } from "lucide-react";
import { updateQuoteStatusAction } from "@/app/actions/sprint3";
import { ProviderActionFeedback } from "@/components/providers/ProviderActionFeedback";
import { AdminTablePagination } from "@/components/admin/AdminTablePagination";
import { DataUnavailable, EmptyState, SubmitButton, WorkspaceHeader, WorkspaceSection, formatDate } from "@/components/workspace/WorkspaceUI";
import { getProviderWorkspace } from "@/lib/providers/workspace";

type Search = { q?: string; estado?: string; pagina?: string; limite?: string; error?: string; actualizado?: string };
const statuses = [["new", "Nueva"], ["in_progress", "En curso"], ["answered", "Respondida"], ["closed", "Cerrada"]] as const;

export default async function ProviderQuotesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const [{ supabase, provider, providerError }, search] = await Promise.all([getProviderWorkspace("/panel/cotizaciones"), searchParams]);
  if (providerError) return <div className="mx-auto max-w-6xl space-y-6"><WorkspaceHeader title="Cotizaciones" description="Consulta las solicitudes recibidas para tus servicios." /><DataUnavailable>No pudimos comprobar tu ficha.</DataUnavailable></div>;
  if (!provider) return <div className="mx-auto max-w-6xl space-y-6"><WorkspaceHeader title="Cotizaciones" description="Consulta las solicitudes recibidas para tus servicios." /><EmptyState title="Registra primero tu negocio">Las solicitudes de cotización quedan asociadas a una ficha de proveedor.</EmptyState></div>;
  const query = (search.q ?? "").trim().slice(0, 100);
  const status = statuses.some(([value]) => value === search.estado) ? search.estado! : "";
  const pageSize = [10, 25, 50].includes(Number(search.limite)) ? Number(search.limite) : 25;
  const page = Math.max(1, Number.parseInt(search.pagina ?? "1", 10) || 1);
  let quotesQuery = supabase.from("b2b_quotes").select("id,company_or_name,requester_email,requester_phone,client_type,location_id,urgency,requires_invoice,details,status,created_at,updated_at", { count: "exact" }).eq("provider_id", provider.id).order("created_at", { ascending: false });
  if (query) quotesQuery = quotesQuery.or(`company_or_name.ilike.%${query.replace(/[%_]/g, "\\$&")}%,details.ilike.%${query.replace(/[%_]/g, "\\$&")}%`);
  if (status) quotesQuery = quotesQuery.eq("status", status);
  const { data: quotes, count, error } = await quotesQuery.range((page - 1) * pageSize, page * pageSize - 1);
  const total = count ?? 0;

  return <div className="mx-auto max-w-6xl space-y-6">
    <WorkspaceHeader title="Cotizaciones" description="Consulta las solicitudes recibidas para tus servicios." />
    <ProviderActionFeedback error={search.error} updated={search.actualizado} />
    <WorkspaceSection title="Solicitudes recibidas" description="Las cotizaciones son solicitudes comerciales; no representan ventas confirmadas.">
      <form action="/panel/cotizaciones" method="get" className="mb-5 grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_200px_auto_auto]">
        <label className="relative min-w-0"><span className="sr-only">Buscar solicitante o mensaje</span><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input name="q" defaultValue={query} placeholder="Buscar solicitante o mensaje" className="min-h-11 w-full rounded-lg border border-slate-200/80 bg-white pl-9 pr-3 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20" /></label>
        <label className="sr-only" htmlFor="quote-status">Estado</label><select id="quote-status" name="estado" defaultValue={status} className="min-h-11 rounded-lg border border-slate-200/80 bg-white px-3 text-sm"><option value="">Todos los estados</option>{statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        <button type="submit" className="min-h-11 rounded-lg bg-[#15803D] px-4 text-sm font-semibold text-white hover:bg-[#166534]">Buscar</button><Link href="/panel/cotizaciones" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50">Limpiar</Link>
      </form>
      {error ? <DataUnavailable>No pudimos cargar tus cotizaciones.</DataUnavailable> : !quotes?.length ? <EmptyState title={query || status ? "No encontramos solicitudes" : "Aún no has recibido solicitudes de cotización"}>{query || status ? "Prueba otra búsqueda o limpia los filtros." : "Cuando una persona envíe una solicitud a tu ficha, aparecerá aquí."}</EmptyState> : <>
        <p className="mb-3 text-sm text-slate-500">Mostrando {Math.min(total, (page - 1) * pageSize + 1)}–{Math.min(page * pageSize, total)} de {total} solicitudes</p>
        <div className="space-y-3">{quotes.map((quote) => {
          const phone = quote.requester_phone.replace(/\D/g, "");
          const whatsapp = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(`Hola ${quote.company_or_name}, te contacto por tu solicitud de cotización para ${provider.business_name}.`)}` : null;
          const mail = `mailto:${encodeURIComponent(quote.requester_email)}?subject=${encodeURIComponent(`Respuesta a tu cotización para ${provider.business_name}`)}`;
          return <article key={quote.id} className="min-w-0 rounded-xl border border-slate-200/80 bg-white p-4 sm:p-5">
            <div className="flex min-w-0 flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words font-semibold text-slate-900">{quote.company_or_name}</h3><p className="mt-1 text-xs leading-5 text-slate-500">{formatDate(quote.created_at)} · {quote.client_type === "company" ? "Empresa" : "Cliente"}{quote.requires_invoice ? " · Requiere factura" : ""}</p></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{statuses.find(([value]) => value === quote.status)?.[1] ?? "Estado registrado"}</span></div>
            <details className="mt-3"><summary className="cursor-pointer text-sm font-medium text-emerald-800 hover:underline">Ver detalle de solicitud</summary><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">{quote.details}</p><div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500"><span>Urgencia: {quote.urgency}</span>{quote.location_id && <span>Localidad indicada</span>}</div></details>
            <div className="mt-4 flex min-w-0 flex-wrap items-center gap-3 border-t border-slate-100 pt-3"><a href={mail} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-emerald-800 hover:bg-emerald-50"><Mail size={15} />Correo</a>{whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-emerald-800 hover:bg-emerald-50"><MessageCircle size={15} />WhatsApp</a>}
              <form action={updateQuoteStatusAction} className="ml-auto flex min-w-0 flex-wrap items-center gap-2"><input type="hidden" name="quote_id" value={quote.id} /><input type="hidden" name="q" value={query} /><input type="hidden" name="estado" value={status} /><input type="hidden" name="pagina" value={page} /><input type="hidden" name="limite" value={pageSize} /><label className="sr-only" htmlFor={`quote-${quote.id}`}>Actualizar estado de {quote.company_or_name}</label><select id={`quote-${quote.id}`} name="status" defaultValue={quote.status} className="min-h-9 rounded-lg border border-slate-200 px-2.5 text-sm">{statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><SubmitButton pendingLabel="Actualizando…" className="min-h-9 px-3 py-1.5">Actualizar</SubmitButton></form>
            </div>
          </article>;
        })}</div>
        <AdminTablePagination pathname="/panel/cotizaciones" page={page} pageSize={pageSize} total={total} params={{ q: query, estado: status }} label="cotizaciones" pageParam="pagina" pageSizeParam="limite" />
      </>}
    </WorkspaceSection>
  </div>;
}
