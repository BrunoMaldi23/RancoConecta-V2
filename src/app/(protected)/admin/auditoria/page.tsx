import Link from "next/link";
import { redirect } from "next/navigation";
import { DataUnavailable, EmptyState, Field, PanelNav, WorkspaceFrame, WorkspaceHeader, WorkspaceSection, formatDate } from "@/components/workspace/WorkspaceUI";
import { requireAdmin } from "@/lib/auth/guards";

const pageSize = 50;
const actions = ["approve", "reject", "suspend", "show", "hide", "create", "update"] as const;
const entityTypes = ["provider", "review", "provider_membership", "subscription_payment", "subscription_plan", "location", "category"] as const;
const actionLabels: Record<string, string> = { approve: "Aprobó", reject: "Rechazó", suspend: "Suspendió", show: "Hizo visible", hide: "Ocultó", create: "Creó", update: "Actualizó" };
const entityLabels: Record<string, string> = { provider: "Proveedor", review: "Reseña", provider_membership: "Membresía", subscription_payment: "Solicitud de plan", subscription_plan: "Plan", location: "Ubicación", category: "Categoría" };

type Filters = { estado?: string; tipo?: string; q?: string; desde?: string; hasta?: string; pagina?: string };
const validDate = (value?: string) => Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)));

function santiagoMidnightIso(day: string) {
  const utcApproximation = new Date(`${day}T00:00:00Z`);
  const offsetLabel = new Intl.DateTimeFormat("en-US", { timeZone: "America/Santiago", timeZoneName: "shortOffset" }).formatToParts(utcApproximation).find((part) => part.type === "timeZoneName")?.value ?? "GMT-3";
  const match = offsetLabel.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  const offsetMinutes = match ? (match[1] === "+" ? 1 : -1) * (Number(match[2]) * 60 + Number(match[3] ?? 0)) : -180;
  return new Date(utcApproximation.getTime() - offsetMinutes * 60000).toISOString();
}

export default async function AdminAuditPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const filters = await searchParams;
  const { supabase } = await requireAdmin("/admin/auditoria");
  const query = (filters.q ?? "").trim().slice(0, 100);
  const safeQuery = query.replace(/[^\p{L}\p{N}\s_.@-]/gu, " ").replace(/\s+/g, " ").trim();
  const selectedAction = actions.includes(filters.estado as (typeof actions)[number]) ? filters.estado! : "";
  const selectedType = entityTypes.includes(filters.tipo as (typeof entityTypes)[number]) ? filters.tipo! : "";
  const from = validDate(filters.desde) ? filters.desde : "";
  const until = validDate(filters.hasta) ? filters.hasta : "";
  const page = Math.max(1, Number.parseInt(filters.pagina ?? "1", 10) || 1);
  let entriesQuery = supabase.from("admin_audit_logs").select("id, actor_id, action, entity_type, entity_id, details, created_at", { count: "exact" }).order("created_at", { ascending: false });
  if (selectedAction) entriesQuery = entriesQuery.eq("action", selectedAction);
  if (selectedType) entriesQuery = entriesQuery.eq("entity_type", selectedType);
  if (from) entriesQuery = entriesQuery.gte("created_at", santiagoMidnightIso(from));
  if (until) {
    const nextDay = new Date(`${until}T00:00:00Z`);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    entriesQuery = entriesQuery.lt("created_at", santiagoMidnightIso(nextDay.toISOString().slice(0, 10)));
  }
  if (safeQuery) {
    const { data: matchingProfiles } = await supabase.from("profiles").select("id").or(`full_name.ilike.*${safeQuery}*,email.ilike.*${safeQuery}*`).limit(100);
    const fragments = [`action.ilike.*${safeQuery}*`, `entity_type.ilike.*${safeQuery}*`];
    if (/^[\p{L}\p{N}_.@-]+$/u.test(safeQuery)) fragments.push(`entity_id.ilike.*${safeQuery}*`);
    const actorIds = [...new Set((matchingProfiles ?? []).map((item) => item.id))].filter((id) => /^[0-9a-f-]{36}$/i.test(id));
    if (actorIds.length) fragments.push(`actor_id.in.(${actorIds.join(",")})`);
    entriesQuery = entriesQuery.or(fragments.join(","));
  }
  const { data: entries, error, count } = await entriesQuery.range((page - 1) * pageSize, page * pageSize - 1);
  const pages = Math.max(1, Math.ceil((count ?? 0) / pageSize));
  const actorById = new Map<string, string>();
  if (entries?.length) {
    const { data: profiles } = await supabase.from("profiles").select("id, full_name, email").in("id", [...new Set(entries.map((entry) => entry.actor_id).filter((id): id is string => Boolean(id)))]);
    for (const profile of profiles ?? []) actorById.set(profile.id, profile.full_name || profile.email);
  }
  const href = (targetPage: number) => {
    const params = new URLSearchParams();
    if (selectedAction) params.set("estado", selectedAction);
    if (selectedType) params.set("tipo", selectedType);
    if (query) params.set("q", query);
    if (from) params.set("desde", from);
    if (until) params.set("hasta", until);
    params.set("pagina", String(targetPage));
    return `/admin/auditoria?${params.toString()}`;
  };
  const hasFilters = Boolean(query || selectedAction || selectedType || from || until);
  if ((count ?? 0) > 0 && page > pages) redirect(href(pages));

  return <WorkspaceFrame width="max-w-[1360px]">
    <WorkspaceHeader title="Auditoría" description="Investiga quién hizo cada cambio, sobre qué registro y en qué fecha." />
    <div className="flex min-w-0 flex-col gap-6 lg:flex-row"><PanelNav kind="admin" /><div className="min-w-0 flex-1"><WorkspaceSection title="Actividad administrativa" description="La bitácora conserva el contexto de la búsqueda mientras recorres las páginas.">
      <form action="/admin/auditoria" className="mb-5 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-6 xl:items-end">
        <label className="min-w-0 text-sm font-medium text-slate-700">Acción<select name="estado" defaultValue={selectedAction} className="mt-1.5 h-11 w-full min-w-0 rounded-lg border border-slate-200/80 bg-white px-3 text-sm font-normal outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20"><option value="">Todas</option>{actions.map((action) => <option key={action} value={action}>{actionLabels[action]}</option>)}</select></label>
        <label className="min-w-0 text-sm font-medium text-slate-700">Tipo de registro<select name="tipo" defaultValue={selectedType} className="mt-1.5 h-11 w-full min-w-0 rounded-lg border border-slate-200/80 bg-white px-3 text-sm font-normal outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-600/20"><option value="">Todos</option>{entityTypes.map((type) => <option key={type} value={type}>{entityLabels[type]}</option>)}</select></label>
        <div className="min-w-0"><Field label="Desde" name="desde" type="date" defaultValue={from} /></div>
        <div className="min-w-0"><Field label="Hasta" name="hasta" type="date" defaultValue={until} /></div>
        <div className="min-w-0 xl:col-span-2"><Field label="Buscar acción, registro o administrador" name="q" defaultValue={query} placeholder="Nombre, correo o identificador" /></div>
        <div className="flex gap-2 sm:col-span-2 xl:col-span-6"><button className="h-11 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800">Aplicar filtros</button>{hasFilters && <Link href="/admin/auditoria" className="inline-flex h-11 items-center rounded-lg border border-slate-200/80 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50">Limpiar</Link>}</div>
      </form>
      {error ? <DataUnavailable>No se pudo leer la bitácora. Comprueba la migración 004, la migración 010 y el permiso de lectura administrativa.</DataUnavailable> : !entries?.length ? <EmptyState title={hasFilters ? "No hay acciones con estos filtros" : "Aún no hay acciones registradas"}>{hasFilters ? "Amplía el rango de fechas o prueba con otro administrador, tipo o acción." : "Las decisiones administrativas aparecerán aquí después de la primera acción."}</EmptyState> : <>
        <p className="mb-3 text-sm text-slate-600">Mostrando {Math.min(count ?? 0, (page - 1) * pageSize + 1)}–{Math.min(count ?? 0, page * pageSize)} de {count ?? 0} acciones</p>
        <div className="overflow-x-auto rounded-lg border border-slate-200/80"><table className="w-full min-w-[760px] border-collapse text-left text-sm"><thead><tr className="border-b border-slate-200/80 bg-slate-50 text-slate-600"><th className="px-3 py-3 font-medium">Fecha</th><th className="px-3 py-3 font-medium">Administrador</th><th className="px-3 py-3 font-medium">Acción</th><th className="px-3 py-3 font-medium">Registro</th><th className="px-3 py-3 font-medium">Detalle</th></tr></thead><tbody>{entries.map((entry) => <tr key={entry.id} className="border-b border-slate-100 align-top last:border-b-0"><td className="whitespace-nowrap px-3 py-3 text-slate-600">{formatDate(entry.created_at)}</td><td className="max-w-48 break-words px-3 py-3 text-slate-700">{entry.actor_id ? actorById.get(entry.actor_id) ?? "Administrador" : "Cuenta eliminada"}</td><td className="px-3 py-3 font-medium text-slate-900">{actionLabels[entry.action] ?? entry.action}</td><td className="px-3 py-3"><span className="block text-slate-700">{entityLabels[entry.entity_type] ?? entry.entity_type}</span><span className="mt-1 block max-w-48 break-all font-mono text-xs text-slate-500">{entry.entity_id ?? "—"}</span></td><td className="max-w-[360px] px-3 py-3"><details><summary className="cursor-pointer text-sm font-medium text-emerald-800">Ver detalle</summary><pre className="mt-2 max-w-full whitespace-pre-wrap break-words text-xs leading-5 text-slate-600">{JSON.stringify(entry.details, null, 2)}</pre></details></td></tr>)}</tbody></table></div>
        <nav aria-label="Paginación de auditoría" className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm"><span className="text-slate-600">Página {page} de {pages}</span><div className="flex gap-2">{page > 1 && <Link href={href(page - 1)} className="rounded-lg border border-slate-200/80 px-3 py-2 hover:bg-slate-50">Anterior</Link>}{page < pages && <Link href={href(page + 1)} className="rounded-lg border border-slate-200/80 px-3 py-2 hover:bg-slate-50">Siguiente</Link>}</div></nav>
      </>}
    </WorkspaceSection></div></div>
  </WorkspaceFrame>;
}
