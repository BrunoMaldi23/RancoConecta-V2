"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, BriefcaseBusiness, ChevronDown, ChevronRight, CreditCard, ExternalLink, FileClock, Layers3, LogOut, MapPin, Menu, PanelLeftClose, PanelLeftOpen, ShieldCheck, Tags, UsersRound, X } from "lucide-react";
import { signOutAction } from "@/app/actions/auth";

const groups = [
  { label: "General", items: [{ label: "Resumen", href: "/admin", icon: BarChart3 }] },
  { label: "Gestión de plataforma", items: [{ label: "Proveedores", href: "/admin/proveedores", icon: BriefcaseBusiness }, { label: "Moderación", href: "/admin/moderacion", icon: ShieldCheck }, { label: "Usuarios", href: "/admin/usuarios", icon: UsersRound }, { label: "Reseñas", href: "/admin/resenas", icon: Layers3 }] },
  { label: "Gestión comercial", items: [{ label: "Membresías", href: "/admin/membresias", icon: CreditCard }, { label: "Planes y precios", href: "/admin/planes", icon: Tags }] },
  { label: "Configuración territorial", items: [{ label: "Ubicaciones", href: "/admin/ubicaciones", icon: MapPin }, { label: "Categorías", href: "/admin/categorias", icon: Layers3 }] },
  { label: "Sistema", items: [{ label: "Auditoría", href: "/admin/auditoria", icon: FileClock }] },
];

const routeLabels: Record<string, string> = Object.fromEntries(groups.flatMap((group) => group.items.map((item) => [item.href.split("#")[0], item.label])));

export function AdminChrome({ children, userName, userRole, pendingModerationCount }: { children: ReactNode; userName: string; userRole: string; pendingModerationCount: number | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setCollapsed(window.localStorage.getItem("rancoconecta-admin-sidebar") === "collapsed"));
    return () => window.cancelAnimationFrame(frame);
  }, []);
  const detailCrumb = pathname.match(/^\/admin\/(proveedores|moderacion|usuarios|resenas)\/[^/]+$/)?.[1];
  const detailLabels: Record<string, string> = {
    proveedores: "Detalle del proveedor",
    moderacion: "Revisión de ficha",
    usuarios: "Detalle de cuenta",
    resenas: "Detalle de reseña",
  };
  const crumbs = [
    "Administración",
    ...(pathname === "/admin"
      ? ["Resumen"]
      : detailCrumb
        ? [routeLabels[`/admin/${detailCrumb}`], detailLabels[detailCrumb]]
        : pathname.split("/").filter(Boolean).slice(1).map((part) => routeLabels[`/admin/${part}`] ?? part)),
  ];

  async function signOut() {
    setSigningOut(true);
    setSignOutError("");
    const result = await signOutAction();
    if (result?.success) router.replace("/login");
    else { setSigningOut(false); setSignOutError(result?.error ?? "No pudimos cerrar la sesión."); }
  }

  function toggleSidebar() {
    const next = !collapsed;
    setCollapsed(next);
    window.localStorage.setItem("rancoconecta-admin-sidebar", next ? "collapsed" : "expanded");
  }

  return <div className="min-h-dvh bg-[#F8FAF9] text-slate-900 md:flex">
    {mobileOpen && <button aria-label="Cerrar navegación" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-slate-950/30 md:hidden" />}
    <aside className={`fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col border-r border-slate-200 bg-white transition-[transform,width] duration-200 md:sticky md:top-0 md:z-20 md:h-dvh md:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"} ${collapsed ? "md:w-[72px]" : "md:w-[240px]"}`}>
      <div className={`flex h-16 shrink-0 items-center border-b border-slate-100 ${collapsed ? "justify-center px-2" : "justify-between px-4"}`}>
        <Link href="/admin" className="inline-flex min-w-0 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600" aria-label="RancoConecta, administración">
          <Image src="/brand/logo-rancoconecta.png" alt="RancoConecta" width={176} height={40} priority unoptimized className={`h-auto object-contain ${collapsed ? "w-9" : "w-[164px]"}`} />
        </Link>
        <button onClick={() => setMobileOpen(false)} aria-label="Cerrar menú" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 md:hidden"><X size={18} /></button>
      </div>
      <nav aria-label="Navegación administrativa" className="min-h-0 flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
        {groups.map((group) => <section key={group.label} aria-label={group.label}>
          {!collapsed && <h2 className="px-3 pb-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-slate-500">{group.label}</h2>}
          <ul className="space-y-1">{group.items.map(({ label, href, icon: Icon }) => {
            const targetPath = href.split("#")[0];
            const active = pathname === targetPath || (targetPath !== "/admin" && pathname.startsWith(`${targetPath}/`));
            const moderationCount = targetPath === "/admin/moderacion" ? pendingModerationCount : null;
            const accessibleLabel = label === "Moderación" && moderationCount !== null && moderationCount > 0 ? `${label}: ${moderationCount} pendientes` : label;
            return <li key={href}><Link href={href} onClick={() => setMobileOpen(false)} title={collapsed ? accessibleLabel : undefined} aria-label={collapsed ? accessibleLabel : undefined} aria-current={active ? "page" : undefined} className={`flex min-h-10 items-center gap-3 rounded-lg border-l-2 px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${collapsed ? "justify-center px-0" : ""} ${active ? "border-emerald-700 bg-emerald-50 text-emerald-800" : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900"}`}>
              <Icon size={18} strokeWidth={1.8} aria-hidden="true" />{!collapsed && <span className="min-w-0 flex-1 truncate font-medium">{label}</span>}{!collapsed && label === "Moderación" && moderationCount !== null && moderationCount > 0 && <span className="min-w-6 rounded-full bg-amber-50 px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums text-amber-800">{moderationCount}</span>}
            </Link></li>;
          })}</ul>
        </section>)}
      </nav>
      <div className={`shrink-0 border-t border-slate-100 p-2.5 ${collapsed ? "text-center" : ""}`}>
        <button onClick={toggleSidebar} aria-label={collapsed ? "Expandir menú" : "Contraer menú"} title={collapsed ? "Expandir menú" : "Contraer menú"} className="hidden min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm text-slate-600 hover:bg-slate-50 md:flex">
          {collapsed ? <PanelLeftOpen size={18} /> : <><PanelLeftClose size={18} /><span>Contraer menú</span></>}
        </button>
        {!collapsed && <p className="px-3 pb-1 pt-2 text-xs text-slate-400">RancoConecta · Administración</p>}
      </div>
    </aside>
    <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button onClick={() => setMobileOpen(true)} aria-label="Abrir navegación" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"><Menu size={19} /></button>
          <button onClick={toggleSidebar} aria-label={collapsed ? "Expandir menú" : "Contraer menú"} className="hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:inline-flex"><PanelLeftClose size={18} /></button>
          <nav aria-label="Ruta de navegación" className="flex min-w-0 items-center gap-1.5 text-sm"><Link href="/admin" className="shrink-0 font-medium text-slate-500 hover:text-emerald-800">Administración</Link>{crumbs.slice(1).map((crumb, index) => <span key={`${crumb}-${index}`} className="flex min-w-0 items-center gap-1.5"><ChevronRight size={14} className="shrink-0 text-slate-300" /><span aria-current="page" className="truncate font-semibold text-slate-900">{crumb}</span></span>)}</nav>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Link href="/" className="hidden items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex">Ver sitio <ExternalLink size={15} /></Link>
          <details className="group relative">
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 [&::-webkit-details-marker]:hidden">
              <span className="hidden max-w-40 truncate font-medium sm:block" title={userName}>{userName}</span>
              <span className="sm:hidden">Cuenta</span>
              <ChevronDown size={15} className="shrink-0 text-slate-500 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="absolute right-0 top-full z-40 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
              <div className="min-w-0 px-2 py-2">
                <p className="truncate text-sm font-semibold text-slate-900" title={userName}>{userName}</p>
                <p className="mt-0.5 text-xs text-slate-500">{userRole === "admin" ? "Administrador" : userRole}</p>
              </div>
              <div className="my-1 border-t border-slate-100" />
              <button onClick={signOut} disabled={signingOut} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-60"><LogOut size={16} aria-hidden="true" />{signingOut ? "Cerrando sesión…" : "Cerrar sesión"}</button>
            </div>
          </details>
        </div>
      </header>
      {signOutError && <p role="alert" className="border-b border-rose-200 bg-rose-50 px-6 py-2 text-sm text-rose-800">{signOutError}</p>}
      <div className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8"><div className="mx-auto w-full max-w-[1600px] [&>main]:!mx-0 [&>main]:!max-w-none [&>main]:!px-0 [&>main]:!py-0">{children}</div></div>
    </div>
  </div>;
}
