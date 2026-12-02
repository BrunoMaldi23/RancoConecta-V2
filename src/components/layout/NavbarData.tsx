import { createClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import type { Database } from "@/types/database";
import { Navbar } from "@/components/layout/Navbar";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { publicPlanVisibilityFilter } from "@/lib/queries/provider-visibility";
import { createClient as createServerClient } from "@/lib/supabase/server";

export async function NavbarData() {
  await connection();
  let locations: { name: string; slug: string }[] = [];
  let categories: { name: string; slug: string }[] = [];
  let providers: { business_name: string; slug: string; category_name: string; location_name: string; coverage_names: string[] }[] = [];
  let initialUserName: string | null = null;
  let initialAvatarUrl: string | null = null;
  let initialRole: string | null = null;
  let initialHasProvider = false;
  let initialIsAuthenticated = false;
  let initialUnreadCount: number | null = 0;
  const config = getSupabasePublicEnv();
  if (config) {
    try {
      const supabase = createClient<Database>(config.url, config.key, { auth: { autoRefreshToken: false, persistSession: false } });
      const [locationResult, categoryResult, providerResult] = await Promise.all([
        supabase.from("locations").select("id, name, slug").eq("is_active", true).order("sort_order"),
        supabase.from("categories").select("id, name, slug").eq("is_active", true).order("sort_order"),
        supabase.from("providers").select("business_name, slug, category_id, main_location_id, coverage_location_ids").eq("is_active", true).eq("verification_status", "approved").or(publicPlanVisibilityFilter()).order("business_name").limit(1000),
      ]);
      locations = (locationResult.data ?? []).map(({ name, slug }) => ({ name, slug }));
      categories = (categoryResult.data ?? []).map(({ name, slug }) => ({ name, slug }));
      const categoryNames = new Map((categoryResult.data ?? []).map((item) => [item.id, item.name]));
      const locationNames = new Map((locationResult.data ?? []).map((item) => [item.id, item.name]));
      providers = (providerResult.data ?? []).map((item) => ({
        business_name: item.business_name,
        slug: item.slug,
        category_name: categoryNames.get(item.category_id) ?? "",
        location_name: locationNames.get(item.main_location_id) ?? "",
        coverage_names: item.coverage_location_ids.map((id) => locationNames.get(id)).filter((name): name is string => Boolean(name)),
      }));
    } catch {
      // Navigation stays usable if the public location catalog is unavailable.
    }
  }

  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      initialIsAuthenticated = true;
      const [{ data: profile }, notifications, { data: provider, error: providerError }] = await Promise.all([
        supabase.from("profiles").select("full_name, role, avatar_url").eq("id", user.id).maybeSingle(),
        supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_read", false),
        supabase.from("providers").select("id").eq("owner_id", user.id).limit(1).maybeSingle(),
      ]);
      initialUserName = profile?.full_name?.trim() || user.email || "Mi cuenta";
      initialRole = profile?.role ?? null;
      // Check ownership directly, regardless of publication or subscription state.
      // The provider role remains a safe fallback if the owner-scoped read is unavailable.
      initialHasProvider = Boolean(provider) || (Boolean(providerError) && profile?.role === "provider");
      initialAvatarUrl = profile?.avatar_url ?? null;
      initialUnreadCount = notifications.error ? null : notifications.count ?? 0;
    }
  } catch {
    // Public pages and the navigation remain available when session data cannot be read.
  }

  return <Navbar locations={locations} categories={categories} providers={providers} initialUserName={initialUserName} initialAvatarUrl={initialAvatarUrl} initialRole={initialRole} initialHasProvider={initialHasProvider} initialIsAuthenticated={initialIsAuthenticated} initialUnreadCount={initialUnreadCount} />;
}
