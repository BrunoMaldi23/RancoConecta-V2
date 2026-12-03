"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent, type KeyboardEvent, type MouseEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, Check, ChevronDown, MapPin, Search, X } from "lucide-react";

export type SearchLocation = { name: string; slug: string };
export type SearchCategory = { name: string; slug: string };
export type SearchProvider = { business_name: string; slug: string; category_name: string; location_name: string; coverage_names: string[] };

type Props = {
  variant: "desktop" | "mobile";
  locations: SearchLocation[];
  categories: SearchCategory[];
  providers: SearchProvider[];
};

const frequentSearches = [
  "Electricista certificado",
  "Construcción y radieres",
  "Gasfitería urgente",
  "Cabañas y turismo",
  "Cámaras y redes",
  "Contabilidad pymes",
];

function searchHref(query: string, location: string, currentSearch = "", category?: string) {
  const params = new URLSearchParams(currentSearch);
  if (query.trim()) params.set("q", query.trim());
  else params.delete("q");
  if (location) params.set("location", location);
  else params.delete("location");
  if (category) params.set("category", category);
  params.delete("page");
  const value = params.toString();
  return value ? "/?" + value : "/";
}

export function NavbarSearch({ variant, locations, categories, providers }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const searchParams = useSearchParams();
  const currentSearchKey = searchParams.toString();
  const currentQuery = searchParams.get("q") ?? "";
  const currentLocation = searchParams.get("location") ?? "";
  const [draft, setDraft] = useState({ searchKey: currentSearchKey, query: currentQuery, location: currentLocation });
  const [searchOpen, setSearchOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [locationFilter, setLocationFilter] = useState("");
  const hasCurrentDraft = draft.searchKey === currentSearchKey;
  const query = hasCurrentDraft ? draft.query : currentQuery;
  const location = hasCurrentDraft ? draft.location : currentLocation;
  const selectedLocation = locations.find((item) => item.slug === location);
  const isDesktop = variant === "desktop";

  useEffect(() => {
    function closeOnOutside(event: PointerEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setSearchOpen(false);
        setLocationOpen(false);
      }
    }
    document.addEventListener("pointerdown", closeOnOutside);
    return () => document.removeEventListener("pointerdown", closeOnOutside);
  }, []);

  const matchingCategories = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("es");
    return categories.filter((category) => `${category.name} ${category.slug}`.toLocaleLowerCase("es").includes(normalized)).slice(0, 5);
  }, [categories, query]);
  const matchingProviders = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("es");
    return providers.filter((provider) => `${provider.business_name} ${provider.category_name} ${provider.location_name} ${provider.coverage_names.join(" ")}`.toLocaleLowerCase("es").includes(normalized)).slice(0, 5);
  }, [providers, query]);
  const matchingLocations = useMemo(() => {
    const normalized = locationFilter.trim().toLocaleLowerCase("es");
    return locations.filter((item) => item.name.toLocaleLowerCase("es").includes(normalized));
  }, [locationFilter, locations]);

  function handleKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      setSearchOpen(false);
      setLocationOpen(false);
      setLocationFilter("");
    }
  }

  function navigateSuggestion(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    setSearchOpen(false);
    const href = event.currentTarget.getAttribute("href");
    if (href) startTransition(() => router.push(href, { scroll: false }));
  }

  function navigateToSearch() {
    setSearchOpen(false);
    startTransition(() => router.push(searchHref(query, location, currentSearchKey), { scroll: false }));
  }

  function chooseLocation(value: string) {
    setDraft({ searchKey: currentSearchKey, query, location: value });
    setLocationOpen(false);
    setLocationFilter("");
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    navigateToSearch();
  }

  const input = <div className="flex min-w-0 flex-1 items-center gap-2">
    <Search size={17} className="shrink-0 text-[#475569]" aria-hidden="true" />
    <label className="min-w-0 flex-1">
      <span className="sr-only">Buscar servicios, categorías o proveedores</span>
      <input
        value={query}
      onChange={(event) => { setDraft({ searchKey: currentSearchKey, query: event.target.value, location }); setSearchOpen(true); }}
        onFocus={() => setSearchOpen(true)}
        type="search"
        placeholder={isDesktop ? "¿Qué servicio o proveedor buscas?" : "¿Qué servicio buscas?"}
        autoComplete="off"
        className="w-full min-w-0 border-0 bg-transparent p-0 text-sm text-[#0F172A] placeholder:text-[#475569] focus:outline-none focus:ring-0"
      />
    </label>
    {query && <button type="button" aria-label="Limpiar búsqueda" onClick={() => { setDraft({ searchKey: currentSearchKey, query: "", location }); setSearchOpen(true); }} className="rounded-full p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"><X size={15} /></button>}
  </div>;

  const locationPicker = <div className={`relative min-w-[172px] w-[172px] max-w-[210px] shrink-0 sm:min-w-[190px] sm:w-[190px] sm:max-w-[230px] ${isDesktop ? "border-l border-[#E2E8F0]" : "border-l border-[#E2E8F0] pl-2"}`}>
    <button type="button" aria-expanded={locationOpen} aria-haspopup="dialog" onClick={() => { setLocationOpen(!locationOpen); setSearchOpen(false); }} className={`flex w-full min-w-0 items-center gap-1.5 text-[#475569] hover:text-[#0F172A] ${isDesktop ? "px-3 text-xs" : "pl-2 text-xs"}`}>
      <MapPin size={15} className="shrink-0" />
      <span className="min-w-0 truncate whitespace-nowrap leading-snug">{selectedLocation?.name ?? "Toda la cuenca"}</span>
      <ChevronDown size={14} className={`shrink-0 transition-transform ${locationOpen ? "rotate-180" : ""}`} />
    </button>
    {locationOpen && <div role="dialog" aria-label="Elegir sector" className="absolute right-0 top-11 z-[70] w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl sm:w-80">
      {locations.length > 1 && <label className="mb-2 flex items-center gap-2 rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm"><Search size={15} className="shrink-0 text-[#64748B]" /><span className="sr-only">Filtrar localidades</span><input autoFocus value={locationFilter} onChange={(event) => setLocationFilter(event.target.value)} placeholder="Buscar sector" className="min-w-0 flex-1 rounded-md border border-transparent px-1 py-0.5 text-sm focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-600/20" /></label>}
      <div className="max-h-64 overflow-y-auto">
        <button type="button" onClick={() => chooseLocation("")} className={`flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-[#F8FAFC] ${!location ? "bg-[#F0FDF4] font-semibold text-[#15803D]" : "text-[#0F172A]"}`}><MapPin size={15} className="shrink-0" /><span className="min-w-0 flex-1 truncate whitespace-nowrap leading-snug">Toda la cuenca del Ranco</span>{!location && <Check size={16} className="shrink-0 text-[#15803D]" />}</button>
        {matchingLocations.map((item) => <button type="button" key={item.slug} onClick={() => chooseLocation(item.slug)} className={`flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-[#F8FAFC] ${location === item.slug ? "font-semibold text-[#15803D]" : "text-[#0F172A]"}`}><MapPin size={15} className="shrink-0" /><span className="min-w-0 flex-1 truncate whitespace-nowrap leading-snug">{item.name}</span>{location === item.slug && <Check size={16} className="shrink-0 text-[#15803D]" />}</button>)}
        {!matchingLocations.length && <p className="px-3 py-2 text-sm text-[#64748B]">No hay sectores coincidentes.</p>}
      </div>
    </div>}
  </div>;

  return <div ref={rootRef} onKeyDown={handleKeys} aria-busy={isPending} className={`relative ${isDesktop ? "hidden w-full max-w-[600px] md:block" : "w-full md:hidden"}`}>
    <form onSubmit={submitSearch} role="search" className={`flex items-center gap-2 bg-white ${isDesktop ? "h-[54px] rounded-full border border-[#E2E8F0] py-1.5 pl-5 pr-2 shadow-[0_2px_12px_rgba(15,23,42,0.06)]" : "border-t border-[#E2E8F0] px-4 py-2.5"}`}>
      <input type="hidden" name="location" value={location} />
      {input}
      {locationPicker}
      <button type="submit" disabled={isPending} aria-busy={isPending} aria-label={isPending ? "Buscando servicios" : "Buscar servicios"} className={`flex shrink-0 items-center justify-center rounded-full bg-[#15803D] text-white hover:bg-[#166534] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] focus-visible:ring-offset-2 ${isDesktop ? "size-10" : "size-8"}`}>{isPending ? <span className="size-4 animate-spin rounded-full border-2 border-white/45 border-t-white" aria-hidden="true" /> : <Search size={isDesktop ? 19 : 16} />}</button>
    </form>

    {searchOpen && <section aria-label="Sugerencias de búsqueda" className={`absolute left-0 right-0 top-full z-[65] mt-2 max-h-[min(70vh,520px)] overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-xl ${isDesktop ? "min-w-[420px]" : "mx-4"}`}>
      {!query.trim() ? <>
        <h2 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">Servicios frecuentes</h2>
        <div className="mt-2 grid gap-1 sm:grid-cols-2">{frequentSearches.map((term) => <Link key={term} href={searchHref(term, location, currentSearchKey)} onClick={navigateSuggestion} className="rounded-lg px-3 py-2 text-left text-sm text-[#0F172A] hover:bg-[#F8FAFC]">{term}</Link>)}</div>
        {categories.length > 0 && <><h2 className="mt-4 text-xs font-semibold uppercase tracking-wide text-[#64748B]">Categorías destacadas</h2><div className="mt-2 flex flex-wrap gap-2">{categories.slice(0, 6).map((item) => <Link key={item.slug} href={searchHref(query, location, currentSearchKey, item.slug)} onClick={() => setSearchOpen(false)} className="rounded-full border border-[#E2E8F0] px-3 py-1.5 text-xs font-medium text-[#334155] hover:border-[#15803D] hover:text-[#15803D]">{item.name}</Link>)}</div></>}
        <h2 className="mt-4 text-xs font-semibold uppercase tracking-wide text-[#64748B]">Accesos por sector</h2><div className="mt-2 flex flex-wrap gap-2">{locations.slice(0, 8).map((item) => <Link key={item.slug} href={searchHref(query, item.slug, currentSearchKey)} onClick={navigateSuggestion} className="inline-flex items-center gap-1.5 rounded-full bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#334155] hover:text-[#15803D]"><MapPin size={13} />{item.name}</Link>)}</div>
      </> : <>
        <Link href={searchHref(query, location, currentSearchKey)} onClick={navigateSuggestion} className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-semibold text-[#15803D] hover:bg-[#F0FDF4]">Buscar “{query.trim()}”<ArrowUpRight size={16} /></Link>
        {matchingCategories.length > 0 && <><h2 className="mt-3 px-3 text-xs font-semibold uppercase tracking-wide text-[#64748B]">Categorías</h2>{matchingCategories.map((item) => <Link key={item.slug} href={searchHref(query, location, currentSearchKey, item.slug)} onClick={navigateSuggestion} className="block rounded-lg px-3 py-2 text-sm text-[#0F172A] hover:bg-[#F8FAFC]">{item.name}</Link>)}</>}
        {matchingProviders.length > 0 && <><h2 className="mt-3 px-3 text-xs font-semibold uppercase tracking-wide text-[#64748B]">Proveedores</h2>{matchingProviders.map((item) => <Link key={item.slug} href={`/proveedor/${encodeURIComponent(item.slug)}`} onClick={() => setSearchOpen(false)} className="block rounded-lg px-3 py-2 hover:bg-[#F8FAFC]"><span className="block text-sm font-medium text-[#0F172A]">{item.business_name}</span><span className="mt-0.5 block text-xs text-[#64748B]">{[item.category_name, item.location_name, item.coverage_names.length ? `Cobertura: ${item.coverage_names.join(", ")}` : ""].filter(Boolean).join(" · ")}</span></Link>)}</>}
        {matchingCategories.length === 0 && matchingProviders.length === 0 && <p className="px-3 py-2 text-sm text-[#64748B]">Sin coincidencias directas. Puedes buscar “{query.trim()}”.</p>}
      </>}
    </section>}
  </div>;
}
