import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { Navbar } from "@/components/layout/Navbar";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient as createServerClient } from "@/lib/supabase/server";

export async function NavbarData() {
  let locations: { name: string; slug: string }[] = [];
  let initialUserName: string | null = null;
  let initialRole: string | null = null;
  let initialUnreadCount: number | null = 0;
  const config = getSupabasePublicEnv();
  if (config) {
    try {
      const supabase = createClient<Database>(config.url, config.key, { auth: { autoRefreshToken: false, persistSession: false } });
      const { data } = await supabase.from("locations").select("name, slug").eq("is_active", true).order("sort_order");
      locations = data ?? [];
    } catch {
      // Navigation stays usable if the public location catalog is unavailable.
    }
  }

  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const [{ data: profile }, notifications] = await Promise.all([
        supabase.from("profiles").select("full_name, role").eq("id", user.id).maybeSingle(),
        supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_read", false),
      ]);
      initialUserName = profile?.full_name?.trim() || user.email || "Mi cuenta";
      initialRole = profile?.role ?? null;
      initialUnreadCount = notifications.error ? null : notifications.count ?? 0;
    }
  } catch {
    // Public pages and the navigation remain available when session data cannot be read.
  }

  return <Navbar locations={locations} initialUserName={initialUserName} initialRole={initialRole} initialUnreadCount={initialUnreadCount} />;
}
