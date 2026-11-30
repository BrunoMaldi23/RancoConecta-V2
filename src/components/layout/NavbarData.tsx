import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { Navbar } from "@/components/layout/Navbar";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient as createServerClient } from "@/lib/supabase/server";

export async function NavbarData() {
  let locations: { name: string; slug: string }[] = [];
  let categories: { name: string; slug: string }[] = [];
  let providers: { business_name: string; slug: string; category_name: string; location_name: string }[] = [];
  let initialUserName: string | null = null;
  let initialAvatarUrl: string | null = null;
  let initialRole: string | null = null;
  let initialIsAuthenticated = false;
  let initialUnreadCount: number | null = 0;
  const config = getSupabasePublicEnv();
  if (config) {
    try {
      const supabase = createClient<Database>(config.url, config.key, { auth: { autoRefreshToken: false, persistSession: false } });
      const [locationResult, categoryResult, providerResult] = await Promise.all([
        supabase.from("locations").select("id, name, slug").eq("is_active", true).order("sort_order"),
        supabase.from("categories").select("id, name, slug").eq("is_active", true).order("sort_order"),
        supabase.from("providers").select("business_name, slug, category_id, main_location_id").eq("is_active", true).order("business_name").limit(1000),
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
      const [{ data: profile }, notifications] = await Promise.all([
        supabase.from("profiles").select("full_name, role, avatar_url").eq("id", user.id).maybeSingle(),
        supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_read", false),
      ]);
      initialUserName = profile?.full_name?.trim() || user.email || "Mi cuenta";
      initialRole = profile?.role ?? null;
      initialAvatarUrl = profile?.avatar_url ?? null;
      initialUnreadCount = notifications.error ? null : notifications.count ?? 0;
    }
  } catch {
    // Public pages and the navigation remain available when session data cannot be read.
  }

  return <Navbar locations={locations} categories={categories} providers={providers} initialUserName={initialUserName} initialAvatarUrl={initialAvatarUrl} initialRole={initialRole} initialIsAuthenticated={initialIsAuthenticated} initialUnreadCount={initialUnreadCount} />;
}
