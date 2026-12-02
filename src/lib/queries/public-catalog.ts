import { cacheLife } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

type Provider = Database["public"]["Tables"]["providers"]["Row"];
type Location = Database["public"]["Tables"]["locations"]["Row"];
type Category = Database["public"]["Tables"]["categories"]["Row"];
type Photo = Database["public"]["Tables"]["provider_photos"]["Row"];

export type CatalogProvider = Pick<Provider,
  | "id" | "business_name" | "slug" | "description" | "category_id" | "main_location_id"
  | "coverage_location_ids" | "rating_avg" | "reviews_count" | "is_verified" | "emits_invoice"
  | "is_active" | "verification_status" | "plan_tier" | "subscription_status" | "subscription_expires_at"
>;
export type CatalogLocation = Pick<Location, "id" | "name" | "slug">;
export type CatalogCategory = Pick<Category, "id" | "name" | "slug" | "icon_name">;
export type CatalogPhoto = Pick<Photo, "provider_id" | "storage_path" | "is_cover" | "sort_order">;

export async function getPublicCatalogData(url: string, key: string) {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 300 });
  const supabase = createClient<Database>(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const [locationResult, categoryResult, providerResult] = await Promise.all([
    supabase.from("locations").select("id,name,slug").eq("is_active", true).order("sort_order").order("id"),
    supabase.from("categories").select("id,name,slug,icon_name").eq("is_active", true).order("sort_order").order("id"),
    supabase.from("providers")
      .select("id,business_name,slug,description,category_id,main_location_id,coverage_location_ids,rating_avg,reviews_count,is_verified,emits_invoice,is_active,verification_status,plan_tier,subscription_status,subscription_expires_at")
      .eq("is_active", true).eq("verification_status", "approved")
      .order("is_verified", { ascending: false }).order("rating_avg", { ascending: false }).order("id"),
  ]);
  if (locationResult.error || categoryResult.error || providerResult.error) throw new Error("No se pudo consultar el catálogo público.");
  return {
    locations: (locationResult.data ?? []) as CatalogLocation[],
    categories: (categoryResult.data ?? []) as CatalogCategory[],
    providers: (providerResult.data ?? []) as CatalogProvider[],
  };
}

export async function getCatalogPhotos(url: string, key: string, providerIds: string[]) {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 300 });
  if (providerIds.length === 0) return [] as CatalogPhoto[];
  const supabase = createClient<Database>(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await supabase.from("provider_photos")
    .select("provider_id,storage_path,is_cover,sort_order")
    .in("provider_id", providerIds)
    .order("provider_id").order("sort_order").order("id");
  if (error) throw new Error("No se pudieron consultar las imágenes del catálogo.");
  return (data ?? []) as CatalogPhoto[];
}
