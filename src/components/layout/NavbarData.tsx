import { connection } from "next/server";
import { Navbar } from "@/components/layout/Navbar";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { isPublicProvider } from "@/lib/queries/provider-visibility";
import { getPublicCatalogData } from "@/lib/queries/public-catalog";
import { createClient as createServerClient } from "@/lib/supabase/server";

export async function NavbarData() {
  const config = getSupabasePublicEnv();
  const catalogPromise = config
    ? getPublicCatalogData(config.url, config.key).catch(() => null)
    : Promise.resolve(null);

  await connection();

  const sessionPromise = (async () => {
    const result = {
      initialUserName: null as string | null,
      initialAvatarUrl: null as string | null,
      initialRole: null as string | null,
      initialHasProvider: false,
      initialIsAuthenticated: false,
      initialUnreadCount: 0 as number | null,
    };
    try {
      const supabase = await createServerClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return result;
      result.initialIsAuthenticated = true;
      const [{ data: profile }, notifications, { data: provider, error: providerError }] = await Promise.all([
        supabase.from("profiles").select("full_name, role, avatar_url").eq("id", user.id).maybeSingle(),
        supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_read", false),
        supabase.from("providers").select("id").eq("owner_id", user.id).limit(1).maybeSingle(),
      ]);
      result.initialUserName = profile?.full_name?.trim() || user.email || "Mi cuenta";
      result.initialRole = profile?.role ?? null;
      result.initialHasProvider = Boolean(provider) || (Boolean(providerError) && profile?.role === "provider");
      result.initialAvatarUrl = profile?.avatar_url ?? null;
      result.initialUnreadCount = notifications.error ? null : notifications.count ?? 0;
    } catch {
      // Public pages and navigation remain available if session data is unavailable.
    }
    return result;
  })();

  const [catalog, session] = await Promise.all([catalogPromise, sessionPromise]);
  const locations = (catalog?.locations ?? []).map(({ name, slug }) => ({ name, slug }));
  const categories = (catalog?.categories ?? []).map(({ name, slug }) => ({ name, slug }));
  const categoryNames = new Map((catalog?.categories ?? []).map((item) => [item.id, item.name]));
  const locationNames = new Map((catalog?.locations ?? []).map((item) => [item.id, item.name]));
  const providers = (catalog?.providers ?? []).filter((item) => isPublicProvider(item)).map((item) => ({
    business_name: item.business_name,
    slug: item.slug,
    category_name: categoryNames.get(item.category_id) ?? "",
    location_name: locationNames.get(item.main_location_id) ?? "",
    coverage_names: item.coverage_location_ids.map((id) => locationNames.get(id)).filter((name): name is string => Boolean(name)),
  }));

  return <Navbar
    locations={locations}
    categories={categories}
    providers={providers}
    initialUserName={session.initialUserName}
    initialAvatarUrl={session.initialAvatarUrl}
    initialRole={session.initialRole}
    initialHasProvider={session.initialHasProvider}
    initialIsAuthenticated={session.initialIsAuthenticated}
    initialUnreadCount={session.initialUnreadCount}
  />;
}
