import Image from "next/image";
import { Suspense } from "react";
import Link from "next/link";
import { BriefcaseBusiness, Check, ChevronDown, Compass, Cpu, Droplets, FileText, Hammer, MapPin, Search, SlidersHorizontal, Star, Tractor, Truck, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { SaveProviderButton } from "@/components/providers/SaveProviderButton";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

type SearchValues = { [key: string]: string | string[] | undefined };
type Provider = Database["public"]["Tables"]["providers"]["Row"];
type Location = Database["public"]["Tables"]["locations"]["Row"];
type Category = Database["public"]["Tables"]["categories"]["Row"];
type Photo = Database["public"]["Tables"]["provider_photos"]["Row"];

const icons: Record<string, LucideIcon> = {
  Hammer, Zap, Droplets, Compass, Tractor, Cpu, Truck, Briefcase: BriefcaseBusiness,
};

function first(value: string | string[] | undefined) { return Array.isArray(value) ? value[0] : value; }
function filterHref(search: SearchValues, changes: Record<string, string | null>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    const item = first(value);
    if (item) params.set(key, item);
  }
  for (const [key, value] of Object.entries(changes)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  const query = params.toString();
  return query ? `/?${query}` : "/";
}

function CategoryBar({ categories, selected, search }: { categories: Category[]; selected: string; search: SearchValues }) {
  return <nav aria-label="Categorías de servicios" className="no-scrollbar flex items-center gap-7 overflow-x-auto border-b border-[#E2E8F0] px-4 py-3.5 md:justify-between md:px-0">
    <Link href={filterHref(search, { category: null })} aria-current={!selected ? "page" : undefined} className={`flex shrink-0 flex-col items-center gap-1.5 border-b-2 pb-2 text-xs font-medium transition-colors ${!selected ? "border-[#0F172A] text-[#0F172A]" : "border-transparent text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"}`}><SlidersHorizontal size={22} strokeWidth={1.7} /><span>Todos</span></Link>
    {categories.map((category) => {
      const Icon = icons[category.icon_name] ?? BriefcaseBusiness;
      const active = selected === category.slug;
      return <Link key={category.id} href={filterHref(search, { category: active ? null : category.slug })} aria-current={active ? "page" : undefined} className={`flex max-w-36 shrink-0 flex-col items-center gap-1.5 border-b-2 pb-2 text-center text-xs font-medium transition-colors ${active ? "border-[#15803D] text-[#15803D]" : "border-transparent text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"}`}><Icon size={22} strokeWidth={1.7} /><span className="line-clamp-1">{category.name}</span></Link>;
    })}
  </nav>;
}

function ProviderCard({ provider, location, category, photoUrl, initiallySaved, returnPath, eagerImage }: { provider: Provider; location?: Location; category?: Category; photoUrl?: string; initiallySaved: boolean; returnPath: string; eagerImage: boolean }) {
  return <article className="group min-w-0 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white transition-shadow hover:shadow-[0_8px_26px_rgba(15,23,42,0.09)]">
    <div className="relative"><Link prefetch={false} href={`/proveedor/${provider.slug}`} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#15803D]">
      <div className="relative aspect-[1.48] overflow-hidden bg-[#F1F5F9]">
        {photoUrl ? <Image src={photoUrl} alt={provider.business_name} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw" loading={eagerImage ? "eager" : "lazy"} unoptimized className="object-cover transition-transform duration-300 group-hover:scale-[1.025]" /> : <div className="flex size-full items-center justify-center bg-gradient-to-br from-[#F8FAFC] to-[#E2E8F0] text-[#15803D]"><BriefcaseBusiness size={36} strokeWidth={1.35} /></div>}
        {provider.is_verified && <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#14532D] shadow-sm"><Check size={13} strokeWidth={2.5} /> Verificado</span>}
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2"><h2 className="line-clamp-1 font-semibold text-[#0F172A]">{provider.business_name}</h2><span className="flex shrink-0 items-center gap-1 text-sm font-medium text-[#0F172A]"><Star size={15} fill="#D97706" stroke="#D97706" />{provider.rating_avg.toFixed(1)}</span></div>
        <p className="mt-1 line-clamp-1 text-sm text-[#475569]">{category?.name ?? "Servicio local"}</p>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-[#475569]"><MapPin size={14} />{location?.name ?? "Cuenca del Ranco"}{provider.emits_invoice && <><span aria-hidden="true">·</span><FileText size={13} /><span>Emite factura</span></>}</p>
        <p className="mt-3 line-clamp-2 min-h-10 text-sm leading-5 text-[#475569]">{provider.description || "Conoce los servicios y la experiencia de este proveedor local."}</p>
      </div>
    </Link><div className="absolute right-3 top-3"><SaveProviderButton providerId={provider.id} initiallySaved={initiallySaved} returnPath={returnPath} /></div></div>
  </article>;
}

function EmptyState({ filtered, showProviderRegistration }: { filtered: boolean; showProviderRegistration: boolean }) {
  return <section className="mx-auto flex max-w-xl flex-col items-center px-4 py-16 text-center md:py-24" aria-live="polite">
    <div className="flex size-16 items-center justify-center rounded-full bg-[#F8FAFC] text-[#15803D]"><Search size={28} strokeWidth={1.6} /></div>
    <h2 className="mt-5 text-2xl font-semibold tracking-tight text-[#0F172A]">{filtered ? "No encontramos resultados" : "Aún no hay proveedores registrados"}</h2>
    <p className="mt-2 max-w-md text-sm leading-6 text-[#475569]">{filtered ? "Prueba con otra búsqueda o ajusta los filtros para encontrar servicios en la cuenca." : showProviderRegistration ? "Estamos preparando el directorio local. Si ofreces un servicio, puedes crear la primera ficha." : "Estamos preparando el directorio local. Vuelve pronto para explorar los servicios de la cuenca."}</p>
    {filtered ? <div className="mt-6 flex flex-wrap justify-center gap-3"><Link href="/" className="rounded-full bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#166534]">Ver todos los servicios</Link>{showProviderRegistration && <Link href="/registro-proveedor" className="rounded-full border border-[#E2E8F0] px-5 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]">Registra tu negocio u oficio</Link>}</div> : showProviderRegistration && <Link href="/registro-proveedor" className="mt-6 rounded-full bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#166534]">Registra tu negocio u oficio</Link>}
  </section>;
}

async function CatalogContent({ searchParams }: { searchParams: Promise<SearchValues> }) {
  const search = await searchParams;
  const query = (first(search.q) ?? "").trim().toLocaleLowerCase("es");
  const categorySlug = first(search.category) ?? "";
  const locationSlug = first(search.location) ?? "";
  const verifiedOnly = first(search.verified) === "true";
  const invoiceOnly = first(search.invoice) === "true";
  const hasFilters = Boolean(query || categorySlug || locationSlug || verifiedOnly || invoiceOnly);
  let locations: Location[] = [];
  let categories: Category[] = [];
  let providers: Provider[] = [];
  let photos: Photo[] = [];
  let savedIds = new Set<string>();
  let showProviderRegistration = true;
  let dataError = false;

  const config = getSupabasePublicEnv();

  if (!config) {
    dataError = true;
  } else {
    try {
      // Public catalog reads are stateless; keep them independent from request cookies.
      const supabase = createSupabaseClient<Database>(config.url, config.key, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const [locationResult, categoryResult, providerResult] = await Promise.all([
        supabase.from("locations").select("*").eq("is_active", true).order("sort_order"),
        supabase.from("categories").select("*").eq("is_active", true).order("sort_order"),
        supabase.from("providers").select("*").eq("is_active", true).order("is_verified", { ascending: false }).order("rating_avg", { ascending: false }),
      ]);
      if (locationResult.error || categoryResult.error || providerResult.error) throw new Error("No se pudo leer el catálogo.");
      locations = locationResult.data ?? [];
      categories = categoryResult.data ?? [];
      providers = providerResult.data ?? [];
      if (providers.length) {
        const photoResult = await supabase.from("provider_photos").select("*").in("provider_id", providers.map((provider) => provider.id)).order("sort_order");
        if (photoResult.error) throw new Error("No se pudieron leer las fotos.");
        photos = photoResult.data ?? [];
      }
    } catch {
      dataError = true;
    }

    // Session cookies are optional for the public catalog and must not make it fail.
    try {
      const sessionClient = await createClient();
      const { data: { user } } = await sessionClient.auth.getUser();
      if (user) {
        const [{ data: profile }, { data: saved, error }] = await Promise.all([
          sessionClient.from("profiles").select("role").eq("id", user.id).maybeSingle(),
          sessionClient.from("saved_providers").select("provider_id").eq("user_id", user.id),
        ]);
        showProviderRegistration = profile?.role === "user" || profile?.role === "provider";
        if (!error) savedIds = new Set((saved ?? []).map((item) => item.provider_id));
      }
    } catch {
      // An unavailable or read-only session does not affect public catalog results.
    }
  }

  const locationById = new Map(locations.map((location) => [location.id, location]));
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const category = categories.find((item) => item.slug === categorySlug);
  const location = locations.find((item) => item.slug === locationSlug);
  const matched = providers.filter((provider) => {
    const providerCategory = categoryById.get(provider.category_id);
    const providerLocation = locationById.get(provider.main_location_id);
    const matchesText = !query || `${provider.business_name} ${provider.description} ${providerCategory?.name ?? ""} ${providerLocation?.name ?? ""}`.toLocaleLowerCase("es").includes(query);
    return matchesText && (!category || provider.category_id === category.id) && (!location || provider.main_location_id === location.id) && (!verifiedOnly || provider.is_verified) && (!invoiceOnly || provider.emits_invoice);
  });

  return <main className="mx-auto w-full max-w-[1360px] flex-1 px-0 pb-12 md:px-8 xl:px-10">
    <div className="px-4 md:px-0"><CategoryBar categories={categories} selected={categorySlug} search={search} /></div>
    <section className="flex flex-col gap-4 px-4 py-5 md:flex-row md:items-center md:justify-between md:px-0 md:py-6">
      <div><h1 className="text-2xl font-semibold tracking-tight text-[#0F172A] md:text-[28px]">Servicios y proveedores de la cuenca</h1><p className="mt-1 text-sm text-[#475569]">{category?.name ? `${category.name} · ` : ""}{location?.name ? `${location.name} · ` : ""}{dataError ? "Directorio local" : `${matched.length} ${matched.length === 1 ? "proveedor" : "proveedores"}`}</p></div>
      <div className="flex flex-wrap items-center gap-2">
        <Link href={filterHref(search, { verified: verifiedOnly ? null : "true" })} aria-pressed={verifiedOnly} className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${verifiedOnly ? "border-[#15803D] bg-[#DCFCE7] text-[#14532D]" : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#15803D]"}`}><Check size={16} /> Verificado</Link>
        <Link href={filterHref(search, { invoice: invoiceOnly ? null : "true" })} aria-pressed={invoiceOnly} className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${invoiceOnly ? "border-[#15803D] bg-[#DCFCE7] text-[#14532D]" : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#15803D]"}`}><FileText size={16} /> Emite factura</Link>
        <label className="sr-only" htmlFor="sort">Ordenar proveedores</label><div className="relative hidden sm:block"><select id="sort" defaultValue="relevance" className="appearance-none rounded-full border border-[#E2E8F0] bg-white py-2 pl-4 pr-9 text-sm text-[#0F172A] focus:ring-[#15803D]"><option value="relevance">Relevancia</option></select><ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#475569]" /></div>
      </div>
    </section>
    {dataError ? <section className="mx-4 my-8 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-5 py-8 text-center md:mx-0"><h2 className="font-semibold text-[#0F172A]">No pudimos cargar el directorio</h2><p className="mt-2 text-sm text-[#475569]">La conexión al catálogo no está disponible. Inténtalo de nuevo más tarde.</p></section> : matched.length === 0 ? <EmptyState filtered={hasFilters} showProviderRegistration={showProviderRegistration} /> : <section aria-label="Resultados de proveedores" className="grid grid-cols-1 items-stretch gap-x-6 gap-y-7 px-4 sm:grid-cols-2 md:px-0 lg:grid-cols-3 xl:grid-cols-4">
      {matched.map((provider, index) => {
        const cover = photos.find((photo) => photo.provider_id === provider.id && photo.is_cover) ?? photos.find((photo) => photo.provider_id === provider.id);
        const storageBucket = "portfolio";
        const storageUrl = cover && config?.url ? `${config.url}/storage/v1/object/public/${encodeURIComponent(storageBucket)}/${cover.storage_path.split("/").map(encodeURIComponent).join("/")}` : undefined;
        const currentParams = new URLSearchParams();
        for (const [key, value] of Object.entries(search)) { const item = first(value); if (item) currentParams.set(key, item); }
        const returnPath = currentParams.size ? `/?${currentParams.toString()}` : "/";
        return <ProviderCard key={provider.id} provider={provider} location={locationById.get(provider.main_location_id)} category={categoryById.get(provider.category_id)} photoUrl={storageUrl} initiallySaved={savedIds.has(provider.id)} returnPath={returnPath} eagerImage={index === 0} />;
      })}
    </section>}
  </main>;
}

function CatalogLoading() {
  return <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-8 md:px-8 xl:px-10" aria-label="Cargando directorio"><div className="h-12 animate-pulse rounded-lg bg-[#F8FAFC]" /><div className="mt-8 h-8 w-72 max-w-full animate-pulse rounded bg-[#F8FAFC]" /><div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((item) => <div key={item} className="overflow-hidden rounded-xl border border-[#E2E8F0]"><div className="aspect-[1.48] animate-pulse bg-[#F8FAFC]" /><div className="space-y-3 p-4"><div className="h-4 w-3/4 animate-pulse rounded bg-[#F8FAFC]" /><div className="h-3 w-1/2 animate-pulse rounded bg-[#F8FAFC]" /></div></div>)}</div></main>;
}

export default function CatalogPage(props: { searchParams: Promise<SearchValues> }) {
  return <Suspense fallback={<CatalogLoading />}><CatalogContent searchParams={props.searchParams} /></Suspense>;
}
