"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { BriefcaseBusiness, Compass, Cpu, Droplets, Hammer, SlidersHorizontal, Tractor, Truck, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";

type Category = { id: string; name: string; slug: string; icon_name: string };
type SearchValues = { [key: string]: string | string[] | undefined };
const icons: Record<string, LucideIcon> = { Hammer, Zap, Droplets, Compass, Tractor, Cpu, Truck, Briefcase: BriefcaseBusiness };
const categoryLabels: Record<string, string> = {
  "construccion-obras": "Construcción",
  "electricidad-climatizacion": "Electricidad",
  "gasfiteria-agua": "Gasfitería y Agua",
  "turismo-gastronomia": "Turismo y Gastronomía",
  "agro-forestal": "Agro y Forestal",
  "tecnologia-seguridad": "Tecnología y Redes",
  "transporte-logistica": "Transporte",
  "servicios-profesionales": "Servicios B2B",
};

function first(value: string | string[] | undefined) { return Array.isArray(value) ? value[0] : value; }
function filterHref(search: SearchValues, category: string | null) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    const item = first(value);
    if (item) params.set(key, item);
  }
  params.delete("page");
  if (category) params.set("category", category);
  else params.delete("category");
  const value = params.toString();
  return value ? `/?${value}` : "/";
}

export function CategoryCarousel({ categories, selected, search }: { categories: Category[]; selected: string; search: SearchValues }) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selected) return;
    const element = scrollerRef.current;
    const selectedItem = Array.from(element?.querySelectorAll<HTMLElement>("[data-category-slug]") ?? [])
      .find((item) => item.dataset.categorySlug === selected);
    selectedItem?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
  }, [selected]);

  return <div className="border-b border-[#E2E8F0]">
    <nav ref={scrollerRef} aria-label="Categorías de servicios" className="no-scrollbar flex w-full snap-x snap-proximity items-end justify-between gap-2 overflow-x-auto scroll-smooth whitespace-nowrap px-4 pt-3.5 lg:gap-4 lg:px-2">
      <Link href={filterHref(search, null)} onClick={() => scrollerRef.current?.scrollTo({ left: 0, behavior: "smooth" })} aria-current={!selected ? "page" : undefined} className={`flex shrink-0 snap-start flex-col items-center gap-1.5 border-b-2 px-2 pb-2.5 text-xs font-medium transition-colors ${!selected ? "border-emerald-600 text-slate-900" : "border-transparent text-slate-600 hover:text-slate-900"}`}><SlidersHorizontal size={20} strokeWidth={1.6} /><span>Todos</span></Link>
      {categories.map((category) => {
        const Icon = icons[category.icon_name] ?? BriefcaseBusiness;
        const active = selected === category.slug;
        return <Link key={category.id} data-category-slug={category.slug} href={filterHref(search, active ? null : category.slug)} aria-current={active ? "page" : undefined} className={`flex shrink-0 snap-start flex-col items-center gap-1.5 border-b-2 px-2 pb-2.5 text-center text-xs font-medium transition-colors ${active ? "border-emerald-600 text-slate-900" : "border-transparent text-slate-600 hover:text-slate-900"}`}><Icon size={20} strokeWidth={1.6} /><span>{categoryLabels[category.slug] ?? category.name}</span></Link>;
      })}
    </nav>
  </div>;
}
