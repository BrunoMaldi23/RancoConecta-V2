"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, Search, UserRound, X } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { createClient } from "@/lib/supabase/client";

type LocationOption = { name: string; slug: string };

export function Navbar({ locations }: { locations: LocationOption[] }) {
  const locationOptions = locations;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState<number | null>(null);

  useEffect(() => {
    try {
      const supabase = createClient();
      const refreshSession = async (id?: string, email?: string) => {
        if (!id) {
          setUserName(null);
          setRole(null);
          setUnreadCount(0);
          return;
        }
        const [{ data: profile }, notificationResult] = await Promise.all([
          supabase.from("profiles").select("full_name, role").eq("id", id).maybeSingle(),
          supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", id).eq("is_read", false),
        ]);
        setUserName(profile?.full_name || email || "Mi cuenta");
        setRole(profile?.role ?? null);
        setUnreadCount(notificationResult.error ? null : notificationResult.count ?? 0);
      };
      void supabase.auth.getUser().then(({ data }) => refreshSession(data.user?.id, data.user?.email ?? undefined));
      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        void refreshSession(session?.user.id, session?.user.email ?? undefined);
      });
      return () => listener.subscription.unsubscribe();
    } catch {
      // Without Supabase configuration the account menu stays in visitor mode.
    }
  }, []);

  const closeDrawer = () => setDrawerOpen(false);
  const accountLinks: [string, string][] = userName
    ? [["Mi cuenta", "/cuenta"], ["Guardados", "/guardados"], ["Notificaciones", "/notificaciones"], ["Panel de proveedor", "/panel"], ...(role === "admin" ? [["Administración", "/admin"] as [string, string]] : [])]
    : [["Iniciar sesión", "/login"], ["Crear cuenta", "/login?tab=signup"]];
  const drawerLinks: [string, string][] = [
    ["Explorar servicios", "/"],
    ["Registra tu negocio u oficio", "/registro-proveedor"],
    ...(userName ? [["Mi cuenta", "/cuenta"], ["Guardados", "/guardados"], ["Notificaciones", "/notificaciones"], ["Panel de proveedor", "/panel"], ...(role === "admin" ? [["Administración", "/admin"] as [string, string]] : [])] as [string, string][] : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-3 px-4 md:h-20 md:gap-6 md:px-8 xl:px-10">
        <BrandLogo className="gap-2 text-[16px] md:text-[20px]" />
        <form action="/" className="hidden w-full max-w-[600px] items-center rounded-full border border-[#E2E8F0] bg-white py-1.5 pl-5 pr-2 shadow-[0_2px_12px_rgba(15,23,42,0.06)] md:flex">
          <label className="min-w-0 flex-1 pr-4"><span className="sr-only">Buscar servicios o proveedores</span><input name="q" type="search" placeholder="¿Qué servicio o proveedor buscas?" className="w-full border-0 bg-transparent p-0 text-sm text-[#0F172A] placeholder:text-[#475569] focus:outline-none focus:ring-0" /></label>
          <label className="flex shrink-0 items-center gap-2 border-l border-[#E2E8F0] px-4 text-xs text-[#475569]">Sector<select name="location" defaultValue="" aria-label="Sector o comuna" className="max-w-28 border-0 bg-transparent py-1 pl-0 pr-5 text-[13px] font-medium text-[#0F172A] focus:ring-0"><option value="">Todos</option>{locationOptions.map((location) => <option key={location.slug} value={location.slug}>{location.name}</option>)}</select></label>
          <button type="submit" aria-label="Buscar servicios" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#15803D] text-white hover:bg-[#166534] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] focus-visible:ring-offset-2"><Search size={19} /></button>
        </form>
        <div className="hidden shrink-0 items-center gap-3 lg:flex">
          <Link href="/registro-proveedor" className="rounded-full px-3 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC] hover:text-[#15803D]">Registra tu negocio</Link>
          <div className="relative">
            <button type="button" aria-label="Menú de usuario" aria-expanded={profileOpen} onClick={() => setProfileOpen(!profileOpen)} className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] py-1.5 pl-3 pr-2 hover:shadow-sm"><Menu size={19} className="text-[#475569]" /><span className="flex size-7 items-center justify-center rounded-full bg-[#0F172A] text-white"><UserRound size={16} /></span></button>
            {profileOpen && <div className="absolute right-0 top-12 z-50 w-64 rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-lg"><p className="px-3 py-2 text-sm text-[#475569]">{userName ? `Hola, ${userName}` : "Bienvenido a RancoConecta"}</p>{accountLinks.map(([label, href]) => <Link key={href} onClick={() => setProfileOpen(false)} href={href} className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium hover:bg-[#F8FAFC]">{label}{href === "/notificaciones" && unreadCount !== null && unreadCount > 0 && <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-xs font-semibold text-[#14532D]">{unreadCount}</span>}</Link>)}<Link href="/registro-proveedor" className="block rounded-lg px-3 py-2 text-sm font-medium text-[#15803D] hover:bg-[#F8FAFC]">Registra tu negocio</Link></div>}
          </div>
        </div>
        <button type="button" aria-label={drawerOpen ? "Cerrar menú" : "Abrir menú"} aria-expanded={drawerOpen} onClick={() => setDrawerOpen(!drawerOpen)} className="flex shrink-0 items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white p-1.5 pl-2.5 text-[#0F172A] lg:hidden"><Menu size={18} /><span className="flex size-6 items-center justify-center rounded-full bg-[#15803D] text-[10px] font-semibold text-white">{userName ? userName.slice(0, 1).toUpperCase() : <UserRound size={14} />}</span></button>
      </div>
      <form action="/" className="flex items-center gap-2 border-t border-[#E2E8F0] bg-white px-4 py-2.5 md:hidden">
        <label className="flex min-w-0 flex-1 items-center gap-2"><Search size={17} className="shrink-0 text-[#475569]" /><span className="sr-only">Buscar servicio o proveedor</span><input type="search" name="q" placeholder="¿Qué servicio buscas?" className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm placeholder:text-[#475569] focus:ring-0" /></label>
        <label className="max-w-[120px] shrink-0 border-l border-[#E2E8F0] pl-2 text-xs text-[#475569]"><span className="sr-only">Sector o comuna</span><select name="location" defaultValue="" className="max-w-full border-0 bg-transparent py-1 pl-0 pr-4 text-xs font-medium text-[#0F172A] focus:ring-0"><option value="">Todos</option>{locationOptions.map((location) => <option key={location.slug} value={location.slug}>{location.name}</option>)}</select></label>
        <button type="submit" aria-label="Buscar" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#15803D] text-white"><Search size={16} /></button>
      </form>
      {drawerOpen && <>
        <button type="button" aria-label="Cerrar menú" onClick={closeDrawer} className="fixed inset-0 z-40 bg-slate-950/30 lg:hidden" />
        <aside className="fixed inset-y-0 right-0 z-50 flex w-[min(360px,88vw)] flex-col overflow-y-auto border-l border-[#E2E8F0] bg-white p-5 shadow-xl lg:hidden" aria-label="Menú de perfil">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4"><span className="font-semibold">{userName ? "Tu cuenta" : "Menú"}</span><button onClick={closeDrawer} aria-label="Cerrar menú" className="rounded-full p-2 hover:bg-[#F8FAFC]"><X size={20} /></button></div>
          {userName ? <div className="mt-5 rounded-xl bg-[#F8FAFC] p-4"><p className="font-semibold text-[#0F172A]">{userName}</p><p className="mt-1 text-sm text-[#475569]">Sesión iniciada</p></div> : <div className="mt-5"><p className="text-lg font-semibold">Encuentra servicios locales</p><p className="mt-1 text-sm text-[#475569]">Ingresa o crea tu cuenta para conectar con la cuenca.</p><div className="mt-4 grid grid-cols-2 gap-2"><Link onClick={closeDrawer} href="/login" className="rounded-lg border border-[#E2E8F0] px-3 py-2.5 text-center text-sm font-semibold">Iniciar sesión</Link><Link onClick={closeDrawer} href="/login?tab=signup" className="rounded-lg bg-[#15803D] px-3 py-2.5 text-center text-sm font-semibold text-white">Crear cuenta</Link></div></div>}
          <nav className="mt-5 flex flex-col">{drawerLinks.map(([label, href]) => <Link key={href} onClick={closeDrawer} href={href} className="flex items-center justify-between border-b border-[#E2E8F0] py-4 text-sm font-medium text-[#0F172A]">{label}{href === "/notificaciones" && unreadCount !== null && unreadCount > 0 && <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-xs font-semibold text-[#14532D]">{unreadCount}</span>}</Link>)}</nav>
        </aside>
      </>}
    </header>
  );
}
