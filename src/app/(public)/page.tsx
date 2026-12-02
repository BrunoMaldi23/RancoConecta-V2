import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Check, FileText, MapPin, Search, Star } from "lucide-react";
import { CategoryCarousel } from "@/components/providers/CategoryCarousel";
import { SaveProviderButton } from "@/components/providers/SaveProviderButton";
import { LoadMoreGrid } from "@/components/providers/LoadMoreGrid";
import { CatalogNavigationProvider } from "@/components/providers/CatalogNavigation";
import { ProviderFilterToggle } from "@/components/providers/ProviderFilterToggle";
import { ProviderSortSelect } from "@/components/providers/ProviderSortSelect";
import { SafeProviderImage } from "@/components/providers/SafeProviderImage";
import { createClient } from "@/lib/supabase/server";
import { getCatalogPhotos, getPublicCatalogData, type CatalogCategory, type CatalogLocation, type CatalogPhoto, type CatalogProvider } from "@/lib/queries/public-catalog";
import { isPublicProvider } from "@/lib/queries/provider-visibility";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export const metadata = { alternates: { canonical: "/" } };

type SearchValues = { [key: string]: string | string[] | undefined };
type Provider = CatalogProvider;
type Location = CatalogLocation;
type Category = CatalogCategory;

function first(value: string | string[] | undefined) { return Array.isArray(value) ? value[0] : value; }
function ProviderCard({ provider, location, category, photoUrl, initiallySaved, returnPath, eagerImage, coverageLocation }: { provider: Provider; location?: Location; category?: Category; photoUrl?: string; initiallySaved: boolean; returnPath: string; eagerImage: boolean; coverageLocation?: Location }) {
  return <article className="group min-w-0 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white transition-shadow hover:shadow-[0_8px_26px_rgba(15,23,42,0.09)]">
    <div className="relative min-w-0"><Link prefetch={false} href={`/proveedor/${provider.slug}`} className="block min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#15803D]">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        <SafeProviderImage key={photoUrl ?? "no-photo"} src={photoUrl} alt={provider.business_name} categoryIcon={category?.icon_name} eager={eagerImage} />
        {provider.is_verified && <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#14532D] shadow-sm"><Check size={13} strokeWidth={2.5} /> Verificado</span>}
      </div>
        <div className="min-w-0 p-4">
        <div className="flex min-w-0 items-start justify-between gap-2"><h2 className="line-clamp-1 min-w-0 flex-1 font-semibold text-[#0F172A]">{provider.business_name}</h2><span className="flex shrink-0 items-center gap-1 text-sm font-medium text-[#0F172A]"><Star size={15} fill="#D97706" stroke="#D97706" />{provider.rating_avg.toFixed(1)}</span></div>
        <p className="mt-1 line-clamp-1 text-sm text-[#475569]">{category?.name ?? "Servicio local"}</p>
        <p className="mt-3 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-5 text-[#475569]"><MapPin size={15} className="shrink-0" /><span className="line-clamp-1 min-w-0 flex-1 truncate">{location?.name ?? "Cuenca del Ranco"}</span>{provider.emits_invoice && <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-50 px-2 py-1 text-[13px] font-medium leading-4 text-slate-700"><FileText size={14} className="shrink-0 text-slate-500" />Emite factura</span>}</p>
        {coverageLocation && <p className="mt-1 line-clamp-1 text-[11px] font-medium text-[#15803D]">Atiende en {coverageLocation.name} por zona de cobertura</p>}
        <p className="mt-3 line-clamp-2 min-h-12 break-words text-sm leading-6 text-[#475569]">{provider.description || "Conoce los servicios y la experiencia de este proveedor local."}</p>
      </div>
    </Link><div className="absolute right-3 top-3"><SaveProviderButton providerId={provider.id} initiallySaved={initiallySaved} returnPath={returnPath} /></div></div>
  </article>;
}

function EmptyState({ filtered, showProviderRegistration }: { filtered: boolean; showProviderRegistration: boolean }) {
  return <section className="mx-auto flex max-w-xl flex-col items-center px-4 py-16 text-center md:py-24" aria-live="polite">
    <div className="flex size-16 items-center justify-center rounded-full bg-[#F8FAFC] text-[#15803D]"><Search size={28} strokeWidth={1.6} /></div>
    <h2 className="mt-5 text-2xl font-semibold tracking-tight text-[#0F172A]">{filtered ? "No encontramos resultados" : "Aún no hay proveedores registrados"}</h2>
    <p className="mt-2 max-w-md text-sm leading-6 text-[#475569]">{filtered ? "Prueba con otra búsqueda o ajusta los filtros para encontrar servicios en la cuenca." : showProviderRegistration ? "Estamos preparando el directorio local. Si ofreces un servicio, puedes crear la primera ficha." : "Estamos preparando el directorio local. Vuelve pronto para explorar los servicios de la cuenca."}</p>
    {filtered ? <div className="mt-6 flex flex-wrap justify-center gap-3"><Link href="/" className="rounded-full bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#166534]">Limpiar filtros</Link>{showProviderRegistration && <Link href="/registro-proveedor" className="rounded-full border border-[#E2E8F0] px-5 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]">Registra tu negocio u oficio</Link>}</div> : showProviderRegistration && <Link href="/registro-proveedor" className="mt-6 rounded-full bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#166534]">Registra tu negocio u oficio</Link>}
  </section>;
}

async function CatalogContent({ searchParams }: { searchParams: Promise<SearchValues> }) {
  const search = await searchParams;
  if (first(search.code)) {
    const callbackParams = new URLSearchParams();
    for (const [key, value] of Object.entries(search)) {
      const item = first(value);
      if (item !== undefined) callbackParams.set(key, item);
    }
    redirect(`/auth/callback?${callbackParams.toString()}`);
  }
  const query = (first(search.q) ?? "").trim().toLocaleLowerCase("es");
  const categorySlug = first(search.category) ?? "";
  const locationSlug = first(search.location) ?? "";
  const verifiedOnly = first(search.verified) === "true";
  const invoiceOnly = first(search.invoice) === "true";
  const sort = first(search.sort) ?? "relevance";
  const rawPage = Number(first(search.page) ?? "1");
  const pageNumber = Number.isInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 1000) : 1;
  const hasFilters = Boolean(query || categorySlug || locationSlug || verifiedOnly || invoiceOnly);
  const config = getSupabasePublicEnv();
  const catalogPromise = config
    ? getPublicCatalogData(config.url, config.key).catch(() => null)
    : Promise.resolve(null);
  const sessionPromise = (async () => {
    const result = { savedIds: new Set<string>(), showProviderRegistration: true };
    try {
      const sessionClient = await createClient();
      const { data: { user } } = await sessionClient.auth.getUser();
      if (!user) return result;
      const [{ data: profile }, { data: saved, error }] = await Promise.all([
        sessionClient.from("profiles").select("role").eq("id", user.id).maybeSingle(),
        sessionClient.from("saved_providers").select("provider_id").eq("user_id", user.id),
      ]);
      result.showProviderRegistration = profile?.role === "user" || profile?.role === "provider";
      if (!error) result.savedIds = new Set((saved ?? []).map((item) => item.provider_id));
    } catch {
      // An unavailable session does not affect public catalog results.
    }
    return result;
  })();

  const [catalog, session] = await Promise.all([catalogPromise, sessionPromise]);
  const locations: Location[] = catalog?.locations ?? [];
  const categories: Category[] = catalog?.categories ?? [];
  const providers = (catalog?.providers ?? []).filter((provider) => isPublicProvider(provider));
  const savedIds = session.savedIds;
  const showProviderRegistration = session.showProviderRegistration;
  const dataError = !catalog;

  const locationById = new Map(locations.map((location) => [location.id, location]));
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const category = categories.find((item) => item.slug === categorySlug);
  const location = locations.find((item) => item.slug === locationSlug);
  const matched = providers.filter((provider) => {
    const providerCategory = categoryById.get(provider.category_id);
    const providerLocation = locationById.get(provider.main_location_id);
    const coverageNames = provider.coverage_location_ids.map((id) => locationById.get(id)?.name ?? "").join(" ");
    const matchesText = !query || `${provider.business_name} ${provider.description} ${providerCategory?.name ?? ""} ${providerLocation?.name ?? ""} ${coverageNames}`.toLocaleLowerCase("es").includes(query);
    const matchesLocation = !location || provider.main_location_id === location.id || provider.coverage_location_ids.includes(location.id);
    return matchesText && (!category || provider.category_id === category.id) && matchesLocation && (!verifiedOnly || provider.is_verified) && (!invoiceOnly || provider.emits_invoice);
  });

  const sortedMatched = [...matched];
  if (sort === "rating") sortedMatched.sort((a, b) => b.rating_avg - a.rating_avg || b.reviews_count - a.reviews_count);
  else if (sort === "reviews") sortedMatched.sort((a, b) => b.reviews_count - a.reviews_count || b.rating_avg - a.rating_avg);
  else if (sort === "name") sortedMatched.sort((a, b) => a.business_name.localeCompare(b.business_name, "es"));

  const visibleProviders = sortedMatched.slice(0, pageNumber * 20);
  let photos: CatalogPhoto[] = [];
  if (config && visibleProviders.length) {
    try {
      photos = await getCatalogPhotos(config.url, config.key, visibleProviders.map((provider) => provider.id));
    } catch {
      // Missing gallery data falls back to the category placeholder without blocking the directory.
    }
  }
  const coverByProvider = new Map<string, CatalogPhoto>();
  for (const photo of photos) {
    if (!coverByProvider.has(photo.provider_id) || photo.is_cover) coverByProvider.set(photo.provider_id, photo);
  }

  return <main className="mx-auto w-full max-w-[1360px] flex-1 px-0 pb-12 md:px-8 xl:px-10">
    <CatalogNavigationProvider>
    <CategoryCarousel categories={categories} selected={categorySlug} search={search} />
    <section className="flex flex-col gap-4 px-4 py-5 md:flex-row md:items-center md:justify-between md:px-0 md:py-6">
      <div><h1 className="text-2xl font-semibold tracking-tight text-[#0F172A] md:text-[28px]">Servicios y proveedores de la cuenca</h1><p className="mt-1 text-sm text-[#475569] md:text-base">{category?.name ? `${category.name} · ` : ""}{location?.name ? `${location.name} · ` : ""}{dataError ? "Directorio local" : `${matched.length} ${matched.length === 1 ? "proveedor" : "proveedores"}`}</p></div>
      <div className="flex flex-wrap items-center gap-2">
        <ProviderFilterToggle filter="verified" active={verifiedOnly} label="Verificado" />
        <ProviderFilterToggle filter="invoice" active={invoiceOnly} label="Emite factura" />
        <ProviderSortSelect selected={sort} />
      </div>
    </section>
    {dataError ? <section className="mx-4 my-8 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-5 py-8 text-center md:mx-0"><h2 className="font-semibold text-[#0F172A]">No pudimos cargar el directorio</h2><p className="mt-2 text-sm text-[#475569]">La conexión al catálogo no está disponible. Inténtalo de nuevo más tarde.</p></section> : sortedMatched.length === 0 ? <EmptyState filtered={hasFilters} showProviderRegistration={showProviderRegistration} /> : <LoadMoreGrid items={visibleProviders.map((provider, index) => {
        const cover = coverByProvider.get(provider.id);
        const storageBucket = "portfolio";
        const storageUrl = cover ? (/^https?:\/\//i.test(cover.storage_path) ? cover.storage_path : config?.url ? `${config.url}/storage/v1/object/public/${encodeURIComponent(storageBucket)}/${cover.storage_path.split("/").map(encodeURIComponent).join("/")}` : undefined) : undefined;
        const currentParams = new URLSearchParams();
        for (const [key, value] of Object.entries(search)) { const item = first(value); if (item) currentParams.set(key, item); }
        const returnPath = currentParams.size ? `/?${currentParams.toString()}` : "/";
        const matchedByCoverage = location && provider.main_location_id !== location.id && provider.coverage_location_ids.includes(location.id) ? location : undefined;
        return <ProviderCard key={provider.id} provider={provider} location={locationById.get(provider.main_location_id)} category={categoryById.get(provider.category_id)} photoUrl={storageUrl} initiallySaved={savedIds.has(provider.id)} returnPath={returnPath} eagerImage={index === 0} coverageLocation={matchedByCoverage} />;
      })} totalCount={sortedMatched.length} page={pageNumber} />}
    </CatalogNavigationProvider>
  </main>;
}

function CatalogLoading() {
  return <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-8 md:px-8 xl:px-10" aria-label="Cargando directorio"><div className="h-12 animate-pulse rounded-lg bg-[#F8FAFC]" /><div className="mt-8 h-8 w-72 max-w-full animate-pulse rounded bg-[#F8FAFC]" /><div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((item) => <div key={item} className="overflow-hidden rounded-xl border border-[#E2E8F0]"><div className="aspect-[4/3] animate-pulse bg-[#F8FAFC]" /><div className="space-y-3 p-4"><div className="h-4 w-3/4 animate-pulse rounded bg-[#F8FAFC]" /><div className="h-3 w-1/2 animate-pulse rounded bg-[#F8FAFC]" /></div></div>)}</div></main>;
}

export default function CatalogPage(props: { searchParams: Promise<SearchValues> }) {
  return <Suspense fallback={<CatalogLoading />}><CatalogContent searchParams={props.searchParams} /></Suspense>;
}
