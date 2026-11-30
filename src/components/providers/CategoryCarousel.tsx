"use client";

import Link from "next/link";
import { BriefcaseBusiness, Compass, Cpu, Droplets, Hammer, SlidersHorizontal, Tractor, Truck, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";

type Category = { id: string; name: string; slug: string; icon_name: string };
type SearchValues = { [key: string]: string | string[] | undefined };
const icons: Record<string, LucideIcon> = { Hammer, Zap, Droplets, Compass, Tractor, Cpu, Truck, Briefcase: BriefcaseBusiness };

function first(value: string | string[] | undefined) { return Array.isArray(value) ? value[0] : value; }
function filterHref(search: SearchValues, category: string | null) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    const item = first(value);
    if (item) params.set(key, item);
  }
  if (category) params.set("category", category);
  else params.delete("category");
  const value = params.toString();
  return value ? `/?${value}` : "/";
}

export function CategoryCarousel({ categories, selected, search }: { categories: Category[]; selected: string; search: SearchValues }) {
  return <div className="border-b border-[#E2E8F0]">
    <nav aria-label="Categorías de servicios" className="no-scrollbar flex snap-x snap-proximity items-center gap-6 overflow-x-auto scroll-smooth px-4 pt-3.5 lg:justify-between lg:gap-4 lg:px-0">
      <Link href={filterHref(search, null)} aria-current={!selected ? "page" : undefined} className={`flex shrink-0 snap-start flex-col items-center gap-1.5 border-b-2 px-1 pb-2 text-xs font-medium transition-colors ${!selected ? "border-[#15803D] text-[#15803D]" : "border-transparent text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"}`}><SlidersHorizontal size={21} strokeWidth={1.6} /><span className="whitespace-nowrap">Todos</span></Link>
      {categories.map((category) => {
        const Icon = icons[category.icon_name] ?? BriefcaseBusiness;
        const active = selected === category.slug;
        return <Link key={category.id} href={filterHref(search, active ? null : category.slug)} aria-current={active ? "page" : undefined} className={`flex shrink-0 snap-start flex-col items-center gap-1.5 border-b-2 px-1 pb-2 text-center text-xs font-medium transition-colors ${active ? "border-[#15803D] text-[#15803D]" : "border-transparent text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"}`}><Icon size={21} strokeWidth={1.6} /><span className="whitespace-nowrap">{category.name}</span></Link>;
      })}
    </nav>
  </div>;
}
