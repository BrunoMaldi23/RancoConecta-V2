"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Boxes, CreditCard, MapPin, Tags, UsersRound } from "lucide-react";

const links = [
  { label: "Resumen", href: "/admin", icon: BarChart3 },
  { label: "Moderación", href: "/admin/moderacion", icon: UsersRound },
  { label: "Membresías", href: "/admin/membresias", icon: CreditCard },
  { label: "Planes y precios", href: "/admin/planes", icon: CreditCard },
  { label: "Ubicaciones", href: "/admin/ubicaciones", icon: MapPin },
  { label: "Categorías", href: "/admin/categorias", icon: Tags },
  { label: "Auditoría", href: "/admin/auditoria", icon: Boxes },
];

export function AdminPanelNav() {
  const pathname = usePathname();
  return <nav aria-label="Navegación de administración" className="-mx-1 flex min-w-0 gap-1 overflow-x-auto rounded-xl border border-slate-200/80 bg-white p-2.5 lg:mx-0 lg:grid lg:w-64 lg:shrink-0 lg:auto-rows-min lg:content-start lg:gap-1.5 lg:overflow-visible lg:self-start">
    {links.map(({ label, href, icon: Icon }) => {
      const active = pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));
      return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex shrink-0 items-center gap-2.5 rounded-lg border-l-2 px-3 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${active ? "border-emerald-600 bg-emerald-50 font-medium text-emerald-800" : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900"}`}>
        <Icon size={17} strokeWidth={1.8} aria-hidden="true" />{label}
      </Link>;
    })}
  </nav>;
}
