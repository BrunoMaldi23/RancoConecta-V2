import Link from "next/link";
import { Bell, CheckCheck, MessageSquareText, Star, Settings2 } from "lucide-react";
import { markAllNotificationsReadAction, markNotificationReadAction } from "@/app/actions/sprint3";
import { DataUnavailable, EmptyState, Notice, SubmitButton, WorkspaceFrame, WorkspaceHeader, formatDate } from "@/components/workspace/WorkspaceUI";
import { requireUser } from "@/lib/auth/guards";

const filters = [
  { label: "Todas", value: "", icon: Bell },
  { label: "Cotizaciones", value: "quote", icon: MessageSquareText },
  { label: "Reseñas", value: "review", icon: Star },
  { label: "Sistema", value: "system", icon: Settings2 },
];

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ tipo?: string; error?: string }> }) {
  const [{ supabase, user }, search] = await Promise.all([requireUser("/notificaciones"), searchParams]);
  const validType = filters.some((filter) => filter.value === search.tipo) ? search.tipo ?? "" : "";
  let query = supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
  if (validType) query = query.eq("type", validType);
  const { data: notifications, error } = await query;
  const unreadCount = (notifications ?? []).filter((item) => !item.is_read).length;

  return <WorkspaceFrame width="max-w-[920px]">
    <WorkspaceHeader title="Notificaciones" description="Actividad reciente de tus cotizaciones, reseñas y cuenta." actions={unreadCount > 0 ? <form action={markAllNotificationsReadAction}><SubmitButton tone="secondary"><span className="inline-flex items-center gap-2"><CheckCheck size={16} /> Marcar todas como leídas</span></SubmitButton></form> : undefined} />
    {search.error && <Notice tone="error">No pudimos actualizar las notificaciones. Vuelve a intentarlo.</Notice>}
    <nav aria-label="Filtrar notificaciones" className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-4">
      {filters.map(({ label, value }) => <Link key={label} href={value ? `/notificaciones?tipo=${value}` : "/notificaciones"} aria-current={validType === value ? "page" : undefined} className={`rounded-full border px-4 py-2 text-sm font-medium ${validType === value ? "border-[#15803D] bg-[#DCFCE7] text-[#14532D]" : "border-[#E2E8F0] text-[#475569] hover:border-[#0F172A]"}`}>{label}{!value ? ` (${notifications?.length ?? 0})` : ""}</Link>)}
    </nav>
    {error ? <DataUnavailable /> : !notifications?.length ? <EmptyState title="No hay notificaciones" href="/" linkLabel="Explorar servicios">Cuando recibas una cotización o actualización, aparecerá aquí.</EmptyState> : <section aria-label="Bandeja de notificaciones" className="divide-y divide-[#E2E8F0] overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
      {notifications.map((item) => {
        const Icon = item.type === "quote" ? MessageSquareText : item.type === "review" ? Star : Settings2;
        const legacyTarget = item.link_url === "/cuenta/proveedor/cotizaciones" ? "/panel/cotizaciones" : item.link_url === "/proveedor" && item.type === "review" ? "/panel/resenas" : item.link_url;
        const knownRoute = legacyTarget === "/" || ["/panel", "/panel/cotizaciones", "/panel/resenas", "/panel/planes", "/cuenta", "/guardados", "/notificaciones"].includes(legacyTarget ?? "") || Boolean(legacyTarget && /^\/proveedor\/[a-z0-9-]+$/i.test(legacyTarget));
        const target = knownRoute && legacyTarget ? legacyTarget : item.type === "quote" ? "/panel/cotizaciones" : item.type === "review" ? "/panel/resenas" : "/notificaciones";
        return <article key={item.id} className={`flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5 ${item.is_read ? "bg-white" : "bg-[#F8FAFC]"}`}>
          <div className="flex min-w-0 items-start gap-3"><span className="relative mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-[#14532D]"><Icon size={18} />{!item.is_read && <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-white bg-[#15803D]" aria-label="No leída" />}</span><div className="min-w-0"><h2 className="font-semibold leading-5 text-[#0F172A]">{item.title}</h2><p className="mt-1 text-sm leading-6 text-[#475569]">{item.body}</p><p className="mt-2 text-xs text-[#64748B]">{formatDate(item.created_at)}</p></div></div>
          <div className="flex shrink-0 items-center gap-3 pl-[52px] sm:pl-0">{target && <Link href={target} className="text-sm font-semibold text-[#15803D] hover:underline">Ver detalle</Link>}{!item.is_read && <form action={markNotificationReadAction}><input type="hidden" name="notification_id" value={item.id} /><button type="submit" className="text-sm font-medium text-[#475569] hover:text-[#15803D]">Marcar leída</button></form>}</div>
        </article>;
      })}
    </section>}
  </WorkspaceFrame>;
}
