import Link from "next/link";
import { ArrowUpRight, BriefcaseBusiness, Clock3, CreditCard, UsersRound } from "lucide-react";
import { DataUnavailable, PanelNav, WorkspaceFrame, WorkspaceHeader } from "@/components/workspace/WorkspaceUI";
import { requireAdmin } from "@/lib/auth/guards";
import { QueryNotice } from "@/components/workspace/QueryNotice";
import { publicPlanVisibilityFilter } from "@/lib/queries/provider-visibility";

function Stat({ title, value, icon, href, hint }: { title: string; value: number | null; icon: "provider" | "review" | "membership" | "expiry"; href: string; hint: string }) {
  const Icon = icon === "provider" ? BriefcaseBusiness : icon === "review" ? UsersRound : icon === "membership" ? CreditCard : Clock3;
  return <Link href={href} className="group block min-w-0 rounded-xl border border-slate-200/80 bg-white p-5 transition-colors hover:border-emerald-300 hover:bg-emerald-50/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
    <div className="flex items-center justify-between gap-3"><p className="truncate whitespace-nowrap text-sm font-medium text-slate-600">{title}</p><Icon size={18} className="shrink-0 text-emerald-700" /></div>
    <div className="mt-4 flex items-end justify-between gap-3"><p className="text-3xl font-semibold tabular-nums tracking-tight text-slate-900">{value === null ? "—" : value.toLocaleString("es-CL")}</p><span className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 group-hover:text-emerald-800">{hint}<ArrowUpRight size={14} aria-hidden="true" /></span></div>
  </Link>;
}

export default async function AdminDashboardPage({ searchParams }: { searchParams: Promise<{ launch_payment?: string }> }) {
  const { supabase } = await requireAdmin("/admin");
  const search = await searchParams;
  const now = new Date();
  const [active, pending, launch, expiring] = await Promise.all([
    supabase.from("providers").select("id", { count: "exact", head: true }).eq("is_active", true).eq("verification_status", "approved").or(publicPlanVisibilityFilter()),
    supabase.from("providers").select("id", { count: "exact", head: true }).eq("verification_status", "pending"),
    supabase.from("subscription_payments").select("id", { count: "exact", head: true }).eq("status", "pending_activation"),
    supabase.from("providers").select("id", { count: "exact", head: true }).eq("subscription_status", "active").gt("subscription_expires_at", now.toISOString()).lte("subscription_expires_at", new Date(now.getTime() + 30 * 86400000).toISOString()),
  ]);
  const failed = [active, pending, launch, expiring].some((result) => result.error);
  const queues = [
    { count: pending.count ?? 0, title: "Fichas por revisar", text: "Validar los datos y decidir si se publica el negocio.", href: "/admin/moderacion?estado=pending", action: "Abrir revisión" },
    { count: launch.count ?? 0, title: "Solicitudes de lanzamiento", text: "Revisar la ficha antes de activar el plan sin cobro.", href: "/admin/membresias?vista=solicitudes", action: "Revisar solicitudes" },
    { count: expiring.count ?? 0, title: "Membresías por vencer", text: "Contactar a proveedores cuyo plan vence en los próximos 30 días.", href: "/admin/membresias?estado=por_vencer", action: "Ver vencimientos" },
  ];

  return <WorkspaceFrame width="max-w-[1360px]">
    <WorkspaceHeader title="Administración" description="Atiende primero las tareas que afectan la publicación y continuidad de los proveedores." />
    {search.launch_payment && <QueryNotice active param="launch_payment" value={search.launch_payment} tone="error">La solicitud ya no se puede aprobar desde aquí. Revisa su estado en Membresías.</QueryNotice>}
    {failed && <DataUnavailable>Algunos indicadores no están disponibles. Comprueba la migración 010 y las políticas RLS de administración.</DataUnavailable>}
    <div className="flex min-w-0 flex-col gap-6 lg:flex-row"><PanelNav kind="admin" /><div className="min-w-0 flex-1 space-y-6">
      <section aria-label="Indicadores operativos" className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat title="Fichas públicas" value={active.error ? null : active.count ?? 0} icon="provider" href="/admin/membresias" hint="Gestionar" />
        <Stat title="Pendientes de revisión" value={pending.error ? null : pending.count ?? 0} icon="review" href="/admin/moderacion?estado=pending" hint="Revisar" />
        <Stat title="Solicitudes de lanzamiento" value={launch.error ? null : launch.count ?? 0} icon="membership" href="/admin/membresias?vista=solicitudes" hint="Revisar" />
        <Stat title="Vencen en 30 días" value={expiring.error ? null : expiring.count ?? 0} icon="expiry" href="/admin/membresias?estado=por_vencer" hint="Preparar renovación" />
      </section>
      <section className="rounded-xl border border-slate-200/80 bg-white p-5" aria-labelledby="admin-queue-title">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 pb-4"><div><h2 id="admin-queue-title" className="text-lg font-semibold text-slate-900">Requiere tu atención</h2><p className="mt-1 text-sm leading-5 text-slate-600">Las tareas están agrupadas por decisión; los indicadores enlazan al filtro correspondiente.</p></div><Link href="/admin/auditoria" className="text-sm font-medium text-emerald-800 hover:underline">Ver actividad administrativa</Link></div>
        <ul className="divide-y divide-slate-100">{queues.map((item) => <li key={item.href} className="flex min-w-0 flex-col gap-3 py-4 last:pb-0 sm:flex-row sm:items-center sm:justify-between"><div className="flex min-w-0 items-start gap-3"><span className={`min-w-10 rounded-lg px-2 py-1 text-center text-sm font-semibold tabular-nums ${item.count > 0 ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}>{item.count}</span><div className="min-w-0"><h3 className="font-medium text-slate-900">{item.title}</h3><p className="mt-1 break-words text-sm leading-5 text-slate-600">{item.count > 0 ? item.text : "No hay tareas pendientes en este momento."}</p></div></div>{item.count > 0 && <Link href={item.href} className="shrink-0 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800">{item.action}</Link>}</li>)}</ul>
      </section>
    </div></div>
  </WorkspaceFrame>;
}
