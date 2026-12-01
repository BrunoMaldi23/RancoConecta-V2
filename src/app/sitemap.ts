import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";
import { getSiteOrigin } from "@/lib/site-origin";
import { publicPlanVisibilityFilter } from "@/lib/queries/provider-visibility";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteOrigin();
  const paths = ["/", "/empresas", "/registro-proveedor", "/terminos", "/privacidad"];
  const supabase = await createClient();
  const { data } = await supabase.from("providers").select("slug, updated_at").eq("is_active", true).eq("verification_status", "approved").or(publicPlanVisibilityFilter());
  return [...paths.map((path) => ({ url: `${base}${path}`, changeFrequency: "weekly" as const })), ...(data ?? []).map((provider) => ({ url: `${base}/proveedor/${provider.slug}`, lastModified: new Date(provider.updated_at), changeFrequency: "weekly" as const }))];
}
