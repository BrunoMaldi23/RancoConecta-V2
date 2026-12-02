import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Check, FileText, MapPin, Search, Star } from "lucide-react";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { CategoryCarousel } from "@/components/providers/CategoryCarousel";
import { SaveProviderButton } from "@/components/providers/SaveProviderButton";
import { LoadMoreGrid } from "@/components/providers/LoadMoreGrid";
import { ProviderSortSelect } from "@/components/providers/ProviderSortSelect";
import { SafeProviderImage } from "@/components/providers/SafeProviderImage";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { publicPlanVisibilityFilter } from "@/lib/queries/provider-visibility";

export const metadata = { alternates: { canonical: "/" } };

type SearchValues = { [key: string]: string | string[] | undefined };
type Provider = Database["public"]["Tables"]["providers"]["Row"];
type Location = Database["public"]["Tables"]["locations"]["Row"];
type Category = Database["public"]["Tables"]["categories"]["Row"];
type Photo = Database["public"]["Tables"]["provider_photos"]["Row"];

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
  params.delete("page");
  const query = params.toString();
  return query ? `/?${query}` : "/";
}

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
        <p className="mt-3 flex min-w-0 items-center gap-1.5 text-xs text-[#475569]"><MapPin size={14} className="shrink-0" /><span className="line-clamp-1 min-w-0 flex-1 truncate">{location?.name ?? "Cuenca del Ranco"}</span>{provider.emits_invoice && <><span aria-hidden="true" className="shrink-0">·</span><FileText size={13} className="shrink-0" /><span className="shrink-0">Emite factura</span></>}</p>
        {coverageLocation && <p className="mt-1 line-clamp-1 text-[11px] font-medium text-[#15803D]">Atiende en {coverageLocation.name} por zona de cobertura</p>}
        <p className="mt-3 line-clamp-2 min-h-10 break-words text-sm leading-5 text-[#475569]">{provider.description || "Conoce los servicios y la experiencia de este proveedor local."}</p>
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
        supabase.from("providers").select("*").eq("is_active", true).eq("verification_status", "approved").or(publicPlanVisibilityFilter()).order("is_verified", { ascending: false }).order("rating_avg", { ascending: false }),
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

  }

  // Resolve the current role independently from the public catalog configuration.
  // For authenticated users, only show the provider CTA after confirming an eligible role.
  try {
    const sessionClient = await createClient();
    const { data: { user } } = await sessionClient.auth.getUser();
    if (user) {
      showProviderRegistration = false;
      const [{ data: profile }, { data: saved, error }] = await Promise.all([
        sessionClient.from("profiles").select("role").eq("id", user.id).maybeSingle(),
        sessionClient.from("saved_providers").select("provider_id").eq("user_id", user.id),
      ]);
      showProviderRegistration = profile?.role === "user" || profile?.role === "provider";
      if (!error) savedIds = new Set((saved ?? []).map((item) => item.provider_id));
    }
  } catch {
    // An unavailable session does not affect public catalog results or expose the CTA to authenticated users.
  }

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

  return <main className="mx-auto w-full max-w-[1360px] flex-1 px-0 pb-12 md:px-8 xl:px-10">
    <CategoryCarousel categories={categories} selected={categorySlug} search={search} />
    <section className="flex flex-col gap-4 px-4 py-5 md:flex-row md:items-center md:justify-between md:px-0 md:py-6">
      <div><h1 className="text-2xl font-semibold tracking-tight text-[#0F172A] md:text-[28px]">Servicios y proveedores de la cuenca</h1><p className="mt-1 text-sm text-[#475569]">{category?.name ? `${category.name} · ` : ""}{location?.name ? `${location.name} · ` : ""}{dataError ? "Directorio local" : `${matched.length} ${matched.length === 1 ? "proveedor" : "proveedores"}`}</p></div>
      <div className="flex flex-wrap items-center gap-2">
        <Link href={filterHref(search, { verified: verifiedOnly ? null : "true" })} aria-pressed={verifiedOnly} className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${verifiedOnly ? "border-[#15803D] bg-[#DCFCE7] text-[#14532D]" : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#15803D]"}`}><Check size={16} /> Verificado</Link>
        <Link href={filterHref(search, { invoice: invoiceOnly ? null : "true" })} aria-pressed={invoiceOnly} className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${invoiceOnly ? "border-[#15803D] bg-[#DCFCE7] text-[#14532D]" : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#15803D]"}`}><FileText size={16} /> Emite factura</Link>
        <ProviderSortSelect selected={sort} />
      </div>
    </section>
    {dataError ? <section className="mx-4 my-8 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-5 py-8 text-center md:mx-0"><h2 className="font-semibold text-[#0F172A]">No pudimos cargar el directorio</h2><p className="mt-2 text-sm text-[#475569]">La conexión al catálogo no está disponible. Inténtalo de nuevo más tarde.</p></section> : sortedMatched.length === 0 ? <EmptyState filtered={hasFilters} showProviderRegistration={showProviderRegistration} /> : <LoadMoreGrid items={sortedMatched.slice(0, pageNumber * 20).map((provider, index) => {
        const cover = photos.find((photo) => photo.provider_id === provider.id && photo.is_cover) ?? photos.find((photo) => photo.provider_id === provider.id);
        const storageBucket = "portfolio";
        const storageUrl = cover ? (/^https?:\/\//i.test(cover.storage_path) ? cover.storage_path : config?.url ? `${config.url}/storage/v1/object/public/${encodeURIComponent(storageBucket)}/${cover.storage_path.split("/").map(encodeURIComponent).join("/")}` : undefined) : undefined;
        const currentParams = new URLSearchParams();
        for (const [key, value] of Object.entries(search)) { const item = first(value); if (item) currentParams.set(key, item); }
        const returnPath = currentParams.size ? `/?${currentParams.toString()}` : "/";
        const matchedByCoverage = location && provider.main_location_id !== location.id && provider.coverage_location_ids.includes(location.id) ? location : undefined;
        return <ProviderCard key={provider.id} provider={provider} location={locationById.get(provider.main_location_id)} category={categoryById.get(provider.category_id)} photoUrl={storageUrl} initiallySaved={savedIds.has(provider.id)} returnPath={returnPath} eagerImage={index === 0} coverageLocation={matchedByCoverage} />;
      })} totalCount={sortedMatched.length} page={pageNumber} />}
  </main>;
}

function CatalogLoading() {
  return <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-8 md:px-8 xl:px-10" aria-label="Cargando directorio"><div className="h-12 animate-pulse rounded-lg bg-[#F8FAFC]" /><div className="mt-8 h-8 w-72 max-w-full animate-pulse rounded bg-[#F8FAFC]" /><div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((item) => <div key={item} className="overflow-hidden rounded-xl border border-[#E2E8F0]"><div className="aspect-[4/3] animate-pulse bg-[#F8FAFC]" /><div className="space-y-3 p-4"><div className="h-4 w-3/4 animate-pulse rounded bg-[#F8FAFC]" /><div className="h-3 w-1/2 animate-pulse rounded bg-[#F8FAFC]" /></div></div>)}</div></main>;
}

export default function CatalogPage(props: { searchParams: Promise<SearchValues> }) {
  return <Suspense fallback={<CatalogLoading />}><CatalogContent searchParams={props.searchParams} /></Suspense>;
}
