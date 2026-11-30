"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { WheelEvent as ReactWheelEvent } from "react";
import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, Compass, Cpu, Droplets, Hammer, SlidersHorizontal, Tractor, Truck, Zap } from "lucide-react";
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
  const [hasOverflow, setHasOverflow] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const element = scrollerRef.current;
    if (!element) return;
    setHasOverflow(element.scrollWidth > element.clientWidth + 4);
    setCanScrollLeft(element.scrollLeft > 0);
    setCanScrollRight(element.scrollLeft + element.clientWidth < element.scrollWidth - 4);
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

  useEffect(() => {
    if (!selected) return;
    const element = scrollerRef.current;
    const selectedItem = Array.from(element?.querySelectorAll<HTMLElement>("[data-category-slug]") ?? [])
      .find((item) => item.dataset.categorySlug === selected);
    selectedItem?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
  }, [selected]);

  function handleWheel(event: ReactWheelEvent<HTMLDivElement>) {
    const element = scrollerRef.current;
    if (!element || element.scrollWidth <= element.clientWidth + 4) return;
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) element.scrollLeft += event.deltaY;
  }

  return <div className="relative border-b border-[#E2E8F0]">
    <nav ref={scrollerRef} onScroll={updateScrollState} onWheel={handleWheel} aria-label="Categorías de servicios" className="no-scrollbar flex snap-x snap-proximity items-center gap-6 overflow-x-auto scroll-smooth px-4 pr-14 pt-3.5 lg:justify-between lg:gap-4 lg:px-0 lg:pr-12">
      <Link href={filterHref(search, null)} aria-current={!selected ? "page" : undefined} className={`flex shrink-0 snap-start flex-col items-center gap-1.5 border-b-2 px-1 pb-2 text-xs font-medium transition-colors ${!selected ? "border-[#15803D] text-[#15803D]" : "border-transparent text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"}`}><SlidersHorizontal size={21} strokeWidth={1.6} /><span className="whitespace-nowrap">Todos</span></Link>
      {categories.map((category) => {
        const Icon = icons[category.icon_name] ?? BriefcaseBusiness;
        const active = selected === category.slug;
        return <Link key={category.id} data-category-slug={category.slug} href={filterHref(search, active ? null : category.slug)} aria-current={active ? "page" : undefined} className={`flex shrink-0 snap-start flex-col items-center gap-1.5 border-b-2 px-1 pb-2 text-center text-xs font-medium transition-colors ${active ? "border-[#15803D] text-[#15803D]" : "border-transparent text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"}`}><Icon size={21} strokeWidth={1.6} /><span className="whitespace-nowrap">{category.name}</span></Link>;
      })}
    </nav>
    {hasOverflow && canScrollLeft && <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-white via-white/85 to-transparent lg:w-12" />}
    {hasOverflow && canScrollRight && <>
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-white via-white/85 to-transparent lg:w-20" />
      <button type="button" aria-label="Ver más categorías" onClick={() => scrollerRef.current?.scrollBy({ left: 260, behavior: "smooth" })} className="absolute right-1 top-1/2 z-20 flex size-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#E2E8F0] bg-white/95 text-[#475569] shadow-sm transition-colors hover:border-[#15803D] hover:text-[#15803D]"><ArrowRight size={16} strokeWidth={1.7} /></button>
    </>}
  </div>;
}
