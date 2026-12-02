import Image from "next/image";
import Link from "next/link";
import { BookmarkX, MapPin } from "lucide-react";
import { removeSavedProviderAction } from "@/app/actions/sprint3";
import { DataUnavailable, EmptyState, Notice, WorkspaceFrame, WorkspaceHeader } from "@/components/workspace/WorkspaceUI";
import { requireUser } from "@/lib/auth/guards";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { isPublicProvider } from "@/lib/queries/provider-visibility";

type Search = { location?: string };

export default async function SavedProvidersPage({ searchParams }: { searchParams: Promise<Search> }) {
  const [{ supabase, user }, search] = await Promise.all([requireUser("/guardados"), searchParams]);
  const { data: savedRows, error: savedError } = await supabase.from("saved_providers").select("provider_id, created_at").eq("user_id", user.id).order("created_at", { ascending: false });
  const ids = (savedRows ?? []).map((item) => item.provider_id);
  const [providerResult, locationResult, categoryResult, photoResult] = ids.length ? await Promise.all([
    supabase.from("providers").select("*").in("id", ids),
    supabase.from("locations").select("*").eq("is_active", true).order("sort_order"),
    supabase.from("categories").select("*").eq("is_active", true).order("sort_order"),
    supabase.from("provider_photos").select("*").in("provider_id", ids).order("sort_order"),
  ]) : [{ data: [], error: null }, await supabase.from("locations").select("*").eq("is_active", true).order("sort_order"), { data: [], error: null }, { data: [], error: null }];
  const error = savedError || providerResult.error || locationResult.error || categoryResult.error || photoResult.error;
  const providers = (providerResult.data ?? []).filter((provider) => isPublicProvider(provider)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  const locationById = new Map((locationResult.data ?? []).map((item) => [item.id, item]));
  const categoryById = new Map((categoryResult.data ?? []).map((item) => [item.id, item]));
  const photos = photoResult.data ?? [];
  const selectedLocation = search.location ?? "";
  const selectedArea = (locationResult.data ?? []).find((candidate) => candidate.slug === selectedLocation);
  const filtered = providers.filter((item) => {
    if (!selectedLocation) return true;
    const location = (locationResult.data ?? []).find((candidate) => candidate.slug === selectedLocation);
    return Boolean(location && (item.main_location_id === location.id || item.coverage_location_ids.includes(location.id)));
  });
  const savedLocations = [...new Map(providers.flatMap((provider) => [provider.main_location_id, ...provider.coverage_location_ids]).map((id) => locationById.get(id)).filter((item) => item !== undefined).map((item) => [item.slug, item])).values()];
  const url = getSupabasePublicEnv()?.url;

  return <WorkspaceFrame width="max-w-[1360px]">
    <WorkspaceHeader title="Guardados" description="Tus comercios, oficios y servicios para volver a ellos cuando los necesites." />
    {search.location && <Notice>Mostrando proveedores de {savedLocations.find((item) => item.slug === selectedLocation)?.name ?? "la ubicación elegida"}, por localidad principal o zona de cobertura. <Link href="/guardados" className="font-semibold text-[#15803D] underline">Ver todos</Link></Notice>}
    <nav aria-label="Filtrar proveedores guardados" className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] pb-4">
      <Link href="/guardados" aria-current={!selectedLocation ? "page" : undefined} className={`rounded-full border px-4 py-2 text-sm font-medium ${!selectedLocation ? "border-[#15803D] bg-[#DCFCE7] text-[#14532D]" : "border-[#E2E8F0] text-[#475569] hover:border-[#0F172A]"}`}>Todos ({providers.length})</Link>
      {savedLocations.map((item) => <Link key={item.slug} href={`/guardados?location=${encodeURIComponent(item.slug)}`} aria-current={selectedLocation === item.slug ? "page" : undefined} className={`rounded-full border px-4 py-2 text-sm font-medium ${selectedLocation === item.slug ? "border-[#15803D] bg-[#DCFCE7] text-[#14532D]" : "border-[#E2E8F0] text-[#475569] hover:border-[#0F172A]"}`}>{item.name}</Link>)}
    </nav>
    {error ? <DataUnavailable /> : filtered.length === 0 ? <EmptyState title={providers.length ? "No hay guardados en esta comuna" : "Todavía no guardas proveedores"} href="/" linkLabel="Explorar servicios">{providers.length ? "Prueba con otra comuna o vuelve a ver todos tus guardados." : "Guarda un proveedor desde su ficha para tenerlo a mano en este espacio."}</EmptyState> : <section aria-label="Proveedores guardados" className="grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {filtered.map((provider) => {
        const cover = photos.find((photo) => photo.provider_id === provider.id && photo.is_cover) ?? photos.find((photo) => photo.provider_id === provider.id);
        const src = cover ? (/^https?:\/\//i.test(cover.storage_path) ? cover.storage_path : url ? `${url}/storage/v1/object/public/portfolio/${cover.storage_path.split("/").map(encodeURIComponent).join("/")}` : null) : null;
        const matchedByCoverage = selectedArea && provider.main_location_id !== selectedArea.id && provider.coverage_location_ids.includes(selectedArea.id);
        return <article key={provider.id} className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
          <div className="relative aspect-[1.55] bg-[#F8FAFC]">{src ? <Image src={src} alt={provider.business_name} fill unoptimized sizes="(max-width:640px) 100vw, (max-width:1024px) 50vw, 25vw" className="object-cover" /> : <div className="flex size-full items-center justify-center text-sm text-[#475569]">Sin fotografía</div>}</div>
          <div className="min-w-0 space-y-3 p-4"><p className="line-clamp-1 text-xs font-medium text-[#475569]">{categoryById.get(provider.category_id)?.name ?? "Servicio local"}</p><h2 className="line-clamp-1 break-words text-base font-semibold text-[#0F172A]">{provider.business_name}</h2><p className="flex min-w-0 items-center gap-1.5 text-sm text-[#475569]"><MapPin size={15} className="shrink-0" /><span className="line-clamp-1 min-w-0">{locationById.get(provider.main_location_id)?.name ?? "Cuenca del Ranco"}</span></p>{matchedByCoverage && <p className="line-clamp-1 text-[11px] font-medium text-[#15803D]">Atiende en {selectedArea.name} por zona de cobertura</p>}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3"><Link href={`/proveedor/${provider.slug}`} className="text-sm font-semibold text-[#15803D] hover:underline">Ver ficha</Link><form action={removeSavedProviderAction}><input type="hidden" name="provider_id" value={provider.id} /><button type="submit" className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"><BookmarkX size={16} /> Quitar</button></form></div>
          </div>
        </article>;
      })}
    </section>}
  </WorkspaceFrame>;
}
