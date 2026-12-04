"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUpRight, BadgeCheck, BriefcaseBusiness, ChevronDown, ChevronRight, CreditCard, FileText, Home, LayoutDashboard, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Pencil, Star, X } from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import { BrandLogo } from "@/components/layout/BrandLogo";

type Business = { name: string; slug: string; planName: string; avatarUrl: string | null; statusLabel: string; isPublic: boolean } | null;

const sections = [
  { label: "General", links: [{ label: "Resumen", href: "/panel", icon: LayoutDashboard }] },
  { label: "Mi negocio", links: [{ label: "Mi ficha y portafolio", href: "/panel/ficha", icon: BriefcaseBusiness }, { label: "Servicios y tarifas", href: "/panel/servicios", icon: Pencil }] },
  { label: "Actividad", links: [{ label: "Cotizaciones", href: "/panel/cotizaciones", icon: FileText }, { label: "Reseñas", href: "/panel/resenas", icon: Star }] },
  { label: "Membresía", links: [{ label: "Planes", href: "/panel/planes", icon: CreditCard }] },
];

function initials(value: string) {
  return value.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase("es-CL")).join("") || "RC";
}

function BusinessAvatar({ src, name }: { src: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  return <span className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-emerald-100 bg-emerald-50 text-sm font-semibold text-emerald-800">{src && !failed ? <Image src={src} alt="" fill unoptimized sizes="40px" onError={() => setFailed(true)} className="object-cover" /> : initials(name)}</span>;
}

export function ProviderChrome({ children, userName, userRole, business, businessLookupError = false }: { children: ReactNode; userName: string; userRole: string; business: Business; businessLookupError?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setCollapsed(window.localStorage.getItem("rancoconecta-provider-sidebar") === "collapsed"));
    return () => window.cancelAnimationFrame(frame);
  }, []);
  const route = [...sections.flatMap((section) => section.links)].find((item) => item.href === pathname);

  async function signOut() {
    setSigningOut(true);
    setSignOutError("");
    const result = await signOutAction();
    if (result.success) router.replace("/login");
    else {
      setSigningOut(false);
      setSignOutError(result.error ?? "No pudimos cerrar la sesión. Inténtalo de nuevo.");
    }
  }

  function toggleSidebar() {
    const next = !collapsed;
    setCollapsed(next);
    window.localStorage.setItem("rancoconecta-provider-sidebar", next ? "collapsed" : "expanded");
  }

  return <div className="flex min-h-dvh min-w-0 bg-[#F8FAF9] text-[#0F172A]">
    {mobileOpen && <button aria-label="Cerrar navegación" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-slate-950/30 md:hidden" />}
    <aside className={`fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col border-r border-[#E2E8F0] bg-white transition-[transform,width] duration-200 md:sticky md:top-0 md:z-20 md:h-dvh md:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"} ${collapsed ? "md:w-[72px]" : "md:w-[248px]"}`}>
      <div className={`flex h-16 shrink-0 items-center border-b border-slate-100 ${collapsed ? "justify-center px-2" : "justify-between px-4"}`}>
        <BrandLogo priority className={collapsed ? "[&>span]:!h-8 [&>span]:!w-10" : ""} />
        <button onClick={() => setMobileOpen(false)} aria-label="Cerrar menú" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 md:hidden"><X size={18} /></button>
      </div>

      {business ? <div className={`${collapsed ? "px-2 py-4" : "px-4 py-4"}`}>
        <div className={`flex min-w-0 items-center gap-3 rounded-xl bg-[#F8FAF9] p-3 ${collapsed ? "justify-center px-1" : ""}`}>
          <BusinessAvatar key={business.avatarUrl ?? business.name} src={business.avatarUrl} name={business.name} />
          {!collapsed && <span className="min-w-0"><span className="block truncate text-sm font-semibold text-slate-900" title={business.name}>{business.name}</span><span className="mt-0.5 block truncate text-xs text-slate-500" title={business.planName}>{business.planName}</span></span>}
        </div>
      </div> : !collapsed && <div className="px-4 py-4"><div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAF9] p-3"><p className="text-sm font-semibold">{businessLookupError ? "No pudimos comprobar tu ficha" : "Activa tu ficha comercial"}</p>{!businessLookupError && <Link href="/registro-proveedor" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-[#15803D] hover:underline">Crear ficha <ArrowUpRight size={14} /></Link>}</div></div>}

      <nav aria-label="Navegación del proveedor" className="min-h-0 flex-1 space-y-5 overflow-y-auto px-2.5 py-2">
        {sections.map((section) => <section key={section.label} aria-label={section.label}>
          {!collapsed && <h2 className="px-3 pb-1.5 text-xs font-semibold text-slate-500">{section.label}</h2>}
          <ul className="space-y-1">{section.links.map(({ label, href, icon: Icon }) => {
            const active = pathname === href;
            const disabled = !business && href !== "/panel";
              return <li key={href}>{disabled ? <span title="Crea primero tu ficha" className={`flex min-h-10 items-center gap-3 rounded-lg border-l-2 border-transparent px-3 py-2 text-sm text-slate-300 ${collapsed ? "justify-center px-0" : ""}`}><Icon size={18} aria-hidden="true" />{!collapsed && <span className="truncate">{label}</span>}</span> : <Link href={href} onClick={() => setMobileOpen(false)} title={collapsed ? label : undefined} aria-label={collapsed ? label : undefined} aria-current={active ? "page" : undefined} className={`flex min-h-10 items-center gap-3 rounded-lg border-l-2 px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${collapsed ? "justify-center px-0" : ""} ${active ? "border-emerald-700 bg-emerald-50 text-emerald-900" : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900"}`}><Icon size={18} strokeWidth={1.8} aria-hidden="true" />{!collapsed && <span className="min-w-0 flex-1 truncate font-medium">{label}</span>}</Link>}</li>;
          })}</ul>
        </section>)}
      </nav>

      <div className={`shrink-0 space-y-1 border-t border-slate-100 p-2.5 ${collapsed ? "text-center" : ""}`}>
        {business?.isPublic ? <Link href={`/proveedor/${business.slug}`} className={`flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-emerald-800 ${collapsed ? "justify-center px-0" : ""}`} title={collapsed ? "Ver mi ficha pública" : undefined}><ArrowUpRight size={17} />{!collapsed && <span>Ver mi ficha</span>}</Link> : business && !collapsed ? <p className="px-3 py-2 text-xs leading-5 text-slate-500"><BadgeCheck size={14} className="mr-1 inline text-amber-700" />{business.statusLabel}</p> : null}
        <Link href="/" className={`flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 ${collapsed ? "justify-center px-0" : ""}`} title={collapsed ? "Volver a RancoConecta" : undefined}><Home size={17} />{!collapsed && <span>Volver a RancoConecta</span>}</Link>
        <button onClick={toggleSidebar} aria-label={collapsed ? "Expandir menú" : "Contraer menú"} title={collapsed ? "Expandir menú" : "Contraer menú"} className="hidden min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm text-slate-600 hover:bg-slate-50 md:flex">{collapsed ? <PanelLeftOpen size={18} /> : <><PanelLeftClose size={18} /><span>Contraer menú</span></>}</button>
      </div>
    </aside>

    <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button onClick={() => setMobileOpen(true)} aria-label="Abrir navegación" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"><Menu size={19} /></button>
          <button onClick={toggleSidebar} aria-label={collapsed ? "Expandir menú" : "Contraer menú"} className="hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:inline-flex">{collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</button>
          <nav aria-label="Ruta de navegación" className="flex min-w-0 items-center gap-1.5 text-sm"><Link href="/panel" className="shrink-0 font-medium text-slate-500 hover:text-emerald-800">Mi negocio</Link>{route && <span className="flex min-w-0 items-center gap-1.5"><ChevronRight size={14} className="shrink-0 text-slate-300" /><span aria-current="page" className="truncate font-semibold text-slate-900">{route.label}</span></span>}</nav>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Link href="/" className="hidden items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex">Ver sitio <ArrowUpRight size={15} /></Link>
          <details className="group relative"><summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 [&::-webkit-details-marker]:hidden"><span className="hidden max-w-40 truncate font-medium sm:block">{userName}</span><span className="sm:hidden">Cuenta</span><ChevronDown size={15} className="shrink-0 text-slate-500 transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
            <div className="absolute right-0 top-full z-40 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-2 shadow-lg"><div className="px-2 py-2"><p className="truncate text-sm font-semibold text-slate-900" title={userName}>{userName}</p><p className="mt-0.5 text-xs text-slate-500">{userRole === "provider" ? "Proveedor" : userRole}</p></div><div className="my-1 border-t border-slate-100" /><Link href="/cuenta" className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm text-slate-700 hover:bg-slate-50">Mi cuenta</Link><Link href="/guardados" className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm text-slate-700 hover:bg-slate-50">Guardados</Link><Link href="/notificaciones" className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm text-slate-700 hover:bg-slate-50">Notificaciones</Link><div className="my-1 border-t border-slate-100" /><button onClick={signOut} disabled={signingOut} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-60"><LogOut size={16} aria-hidden="true" />{signingOut ? "Cerrando sesión…" : "Cerrar sesión"}</button></div>
          </details>
        </div>
      </header>
      {signOutError && <p role="alert" className="border-b border-rose-200 bg-rose-50 px-6 py-2 text-sm text-rose-800">{signOutError}</p>}
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8"><div className="mx-auto w-full max-w-[1600px]">{children}</div></main>
    </div>
  </div>;
}
