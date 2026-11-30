"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BriefcaseBusiness, ChevronLeft, ChevronRight, Compass, Cpu, Droplets, Hammer, SlidersHorizontal, Tractor, Truck, Zap } from "lucide-react";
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
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const element = scrollerRef.current;
    if (!element) return;
    setCanScrollLeft(element.scrollLeft > 1);
    setCanScrollRight(element.scrollLeft + element.clientWidth < element.scrollWidth - 1);
  }, []);

  useEffect(() => {
    const element = scrollerRef.current;
    if (!element) return;
    updateScrollState();
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(element);
    window.addEventListener("resize", updateScrollState);
    return () => { observer.disconnect(); window.removeEventListener("resize", updateScrollState); };
  }, [categories, updateScrollState]);

  function move(direction: -1 | 1) {
    scrollerRef.current?.scrollBy({ left: direction * Math.max(240, scrollerRef.current.clientWidth * 0.65), behavior: "smooth" });
  }

  return <div className="group relative border-b border-[#E2E8F0]">
    {canScrollLeft && <><div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-white to-transparent" /><button type="button" aria-label="Ver categorías anteriores" onClick={() => move(-1)} className="absolute left-0 top-1/2 z-20 flex size-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-[#0F172A] shadow-md hover:bg-[#F8FAFC]"><ChevronLeft size={18} /></button></>}
    {canScrollRight && <><div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-white to-transparent" /><button type="button" aria-label="Ver más categorías" onClick={() => move(1)} className="absolute right-0 top-1/2 z-20 flex size-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-[#0F172A] shadow-md hover:bg-[#F8FAFC]"><ChevronRight size={18} /></button></>}
    <nav ref={scrollerRef} onScroll={updateScrollState} aria-label="Categorías de servicios" className="no-scrollbar flex scroll-smooth items-center gap-7 overflow-x-auto px-4 pt-3.5 md:px-0">
      <Link href={filterHref(search, null)} aria-current={!selected ? "page" : undefined} className={`flex shrink-0 flex-col items-center gap-1.5 border-b-2 pb-2 text-xs font-medium transition-colors ${!selected ? "border-[#0F172A] text-[#0F172A]" : "border-transparent text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"}`}><SlidersHorizontal size={22} strokeWidth={1.7} /><span className="whitespace-nowrap">Todos</span></Link>
      {categories.map((category) => {
        const Icon = icons[category.icon_name] ?? BriefcaseBusiness;
        const active = selected === category.slug;
        return <Link key={category.id} href={filterHref(search, active ? null : category.slug)} aria-current={active ? "page" : undefined} className={`flex shrink-0 flex-col items-center gap-1.5 border-b-2 pb-2 text-center text-xs font-medium transition-colors ${active ? "border-[#15803D] text-[#15803D]" : "border-transparent text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"}`}><Icon size={22} strokeWidth={1.7} /><span className="whitespace-nowrap">{category.name}</span></Link>;
      })}
    </nav>
  </div>;
}
