"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import { Bell, Bookmark, ClipboardCheck, LayoutDashboard, LayoutGrid, LogIn, MapPin, Menu, ScrollText, ShieldCheck, Store, Tags, UserRound, X } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { NavbarSearch, type SearchCategory, type SearchLocation, type SearchProvider } from "@/components/layout/NavbarSearch";
import { SignOutButton } from "@/components/auth/SignOutButton";

type NavbarProps = {
  locations: SearchLocation[];
  categories: SearchCategory[];
  providers: SearchProvider[];
  initialUserName: string | null;
  initialAvatarUrl: string | null;
  initialRole: string | null;
  initialHasProvider: boolean;
  initialIsAuthenticated: boolean;
  initialUnreadCount: number | null;
};

export function Navbar({ locations, categories, providers, initialUserName, initialAvatarUrl, initialRole, initialHasProvider, initialIsAuthenticated, initialUnreadCount }: NavbarProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const isAdminArea = pathname.startsWith("/admin");
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const userName = initialUserName;
  const isAuthenticated = initialIsAuthenticated;
  const isAdmin = initialRole === "admin";
  const unreadCount = initialUnreadCount;
  const canRegisterProvider = !isAdmin && (!isAuthenticated || initialRole === "user" || initialRole === "provider");
  const hasProvider = isAuthenticated && initialHasProvider;
  const providerCtaHref = hasProvider ? "/panel" : "/registro-proveedor";
  const providerCtaLabel = hasProvider ? "Panel de proveedor" : "Registra tu negocio";

  const adminLinks: [string, string][] = [["Administración", "/admin"], ["Moderación", "/admin/moderacion"], ["Categorías", "/admin/categorias"], ["Ubicaciones", "/admin/ubicaciones"], ["Auditoría", "/admin/auditoria"]];
  const accountLinks: [string, string][] = isAdmin
    ? [["Mi cuenta", "/cuenta"], ["Guardados", "/guardados"], ["Notificaciones", "/notificaciones"]]
    : isAuthenticated
      ? [["Mi cuenta", "/cuenta"], ["Guardados", "/guardados"], ["Notificaciones", "/notificaciones"], ...(hasProvider ? [["Panel de proveedor", "/panel"] as [string, string]] : [])]
      : [["Iniciar sesión", "/login"], ["Crear cuenta", "/login?tab=signup"]];
  const drawerLinks: [string, string][] = isAdmin
    ? [["Explorar servicios", "/"], ...adminLinks, ["Mi cuenta", "/cuenta"], ["Guardados", "/guardados"], ["Notificaciones", "/notificaciones"]]
    : [["Explorar servicios", "/"], ...(hasProvider ? [["Panel de proveedor", "/panel"] as [string, string]] : canRegisterProvider ? [["Registra tu negocio", "/registro-proveedor"] as [string, string]] : []), ...(isAuthenticated ? [["Mi cuenta", "/cuenta"], ["Guardados", "/guardados"], ["Notificaciones", "/notificaciones"]] as [string, string][] : [])];
  const closeMenus = () => { setProfileOpen(false); setDrawerOpen(false); };

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { setProfileOpen(false); setDrawerOpen(false); });
    return () => window.cancelAnimationFrame(frame);
  }, [pathname, queryString]);

  useEffect(() => {
    if (!profileOpen && !drawerOpen) return;
    const closeOnOutsideMouseDown = (event: MouseEvent) => {
      if (profileOpen && event.target instanceof Node && !profileMenuRef.current?.contains(event.target)) setProfileOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setProfileOpen(false); setDrawerOpen(false); }
    };
    document.addEventListener("mousedown", closeOnOutsideMouseDown);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideMouseDown);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [profileOpen, drawerOpen]);

  return <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white">
    <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-3 px-4 md:h-20 md:gap-6 md:px-8 xl:px-10">
      <BrandLogo priority className="shrink-0" />
      {!isAdminArea && <NavbarSearch variant="desktop" locations={locations} categories={categories} providers={providers} />}
      <div className="hidden shrink-0 items-center gap-3 lg:flex">
        {isAdmin ? <Link href="/admin" className="inline-flex h-[54px] items-center justify-center gap-2 whitespace-nowrap rounded-full border border-slate-200 bg-emerald-50/90 px-4 text-sm font-medium text-emerald-700 transition-colors hover:border-slate-300 hover:bg-emerald-100/80"><LayoutGrid className="size-4" strokeWidth={1.8} />Mi panel</Link> : canRegisterProvider && <Link href={providerCtaHref} className="rounded-full px-3 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC] hover:text-[#15803D]">{providerCtaLabel}</Link>}
        <div ref={profileMenuRef} className="relative">
          <button type="button" aria-label="Menú de usuario" aria-expanded={profileOpen} onClick={() => setProfileOpen(!profileOpen)} className="inline-flex h-[54px] items-center gap-2 rounded-full border border-[#E2E8F0] py-1.5 pl-3 pr-2 hover:shadow-sm"><Menu size={19} className="text-[#475569]" /><span className="relative flex size-7 items-center justify-center overflow-hidden rounded-full bg-[#0F172A] text-white">{initialAvatarUrl ? <Image src={initialAvatarUrl} alt="" fill sizes="28px" unoptimized className="object-cover" /> : <UserRound size={16} />}</span></button>
          {profileOpen && <div className="absolute right-0 top-12 z-50 min-w-[230px] w-64 rounded-xl border border-slate-200/90 bg-white py-1.5 shadow-lg">
            <div className="px-3 py-2.5">
              <p className="truncate text-sm font-semibold text-[#0F172A]">{userName ? `Hola, ${userName}` : "Bienvenido a RancoConecta"}</p>
              {isAuthenticated && <p className="mt-0.5 text-xs text-[#64748B]">{isAdmin ? "Cuenta de administración" : hasProvider ? "Panel de proveedor" : "Tu cuenta"}</p>}
            </div>
            {isAdmin && <>
              <p className="px-3 pb-1 pt-1 text-[11px] font-semibold text-slate-500">Gestión</p>
              {adminLinks.map(([label, href]) => {
                const Icon = href === "/admin" ? ShieldCheck : href.endsWith("moderacion") ? ClipboardCheck : href.endsWith("categorias") ? Tags : href.endsWith("ubicaciones") ? MapPin : ScrollText;
                return <Link key={href} onClick={() => setProfileOpen(false)} href={href} className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-slate-50 ${href === "/admin" ? "font-medium text-emerald-800" : "text-slate-700"}`}><Icon size={16} strokeWidth={1.8} className="shrink-0 text-slate-500" />{label}</Link>;
              })}
              <div className="my-1 border-t border-slate-100" />
            </>}
            <p className="px-3 pb-1 pt-1 text-[11px] font-semibold text-slate-500">Cuenta</p>
            {accountLinks.map(([label, href]) => {
              const Icon = href === "/cuenta" ? UserRound : href === "/guardados" ? Bookmark : href === "/notificaciones" ? Bell : href === "/panel" ? LayoutDashboard : href === "/registro-proveedor" ? Store : LogIn;
              return <Link key={href} onClick={() => setProfileOpen(false)} href={href} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-50"><Icon size={16} strokeWidth={1.8} className="shrink-0 text-slate-500" /><span className="min-w-0 flex-1">{label}</span>{href === "/notificaciones" && unreadCount !== null && unreadCount > 0 && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">{unreadCount}</span>}</Link>;
            })}
            {canRegisterProvider && !hasProvider && <Link onClick={() => setProfileOpen(false)} href={providerCtaHref} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-emerald-800 transition-colors hover:bg-emerald-50"><Store size={16} strokeWidth={1.8} className="shrink-0" />{providerCtaLabel}</Link>}
            {isAuthenticated && <>
              <div className="my-1 border-t border-slate-100" />
              <div className="px-1.5"><SignOutButton onClick={() => setProfileOpen(false)} className="w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50" /></div>
            </>}
          </div>}
        </div>
      </div>
      <button type="button" aria-label={drawerOpen ? "Cerrar menú" : "Abrir menú"} aria-expanded={drawerOpen} onClick={() => setDrawerOpen(!drawerOpen)} className="flex shrink-0 items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white p-1.5 pl-2.5 text-[#0F172A] lg:hidden"><Menu size={18} /><span className="relative flex size-6 items-center justify-center overflow-hidden rounded-full bg-[#15803D] text-[10px] font-semibold text-white">{initialAvatarUrl ? <Image src={initialAvatarUrl} alt="" fill sizes="24px" unoptimized className="object-cover" /> : userName ? userName.slice(0, 1).toUpperCase() : <UserRound size={14} />}</span></button>
    </div>
    {!isAdminArea && <NavbarSearch variant="mobile" locations={locations} categories={categories} providers={providers} />}
    {drawerOpen && <>
      <button type="button" aria-label="Cerrar menú" onClick={() => setDrawerOpen(false)} className="fixed inset-0 z-40 bg-slate-950/30 lg:hidden" />
      <aside className="fixed inset-y-0 right-0 z-50 flex w-[min(360px,88vw)] flex-col overflow-y-auto border-l border-[#E2E8F0] bg-white p-5 shadow-xl lg:hidden" aria-label="Menú de perfil">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4"><span className="font-semibold">{isAuthenticated ? "Tu cuenta" : "Menú"}</span><button onClick={() => setDrawerOpen(false)} aria-label="Cerrar menú" className="rounded-full p-2 hover:bg-[#F8FAFC]"><X size={20} /></button></div>
        {isAuthenticated ? <div className="mt-5 rounded-xl bg-[#F8FAFC] p-4"><p className="font-semibold text-[#0F172A]">{userName || "Mi cuenta"}</p><p className="mt-1 text-sm text-[#475569]">{isAdmin ? "Cuenta de administración" : "Sesión iniciada"}</p></div> : <div className="mt-5"><p className="text-lg font-semibold">Encuentra servicios locales</p><p className="mt-1 text-sm text-[#475569]">Ingresa o crea tu cuenta para conectar con la cuenca.</p><div className="mt-4 grid grid-cols-2 gap-2"><Link onClick={closeMenus} href="/login" className="rounded-lg border border-[#E2E8F0] px-3 py-2.5 text-center text-sm font-semibold">Iniciar sesión</Link><Link onClick={closeMenus} href="/login?tab=signup" className="rounded-lg bg-[#15803D] px-3 py-2.5 text-center text-sm font-semibold text-white">Crear cuenta</Link></div></div>}
        <nav className="mt-5 flex flex-col">{drawerLinks.map(([label, href]) => <Link key={href} onClick={closeMenus} href={href} className={`flex items-center justify-between border-b border-[#E2E8F0] py-4 text-sm font-medium ${isAdmin && href === "/admin" ? "font-semibold text-[#15803D]" : "text-[#0F172A]"}`}>{label}{href === "/notificaciones" && unreadCount !== null && unreadCount > 0 && <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-xs font-semibold text-[#14532D]">{unreadCount}</span>}</Link>)}</nav>
        {isAuthenticated && <div className="mt-auto border-t border-[#E2E8F0] pt-4"><SignOutButton onClick={() => setDrawerOpen(false)} className="w-full rounded-lg px-3 py-3 text-left text-sm font-semibold text-[#B91C1C] hover:bg-red-50" /></div>}
      </aside>
    </>}
  </header>;
}
