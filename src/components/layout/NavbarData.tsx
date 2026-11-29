import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { Navbar } from "@/components/layout/Navbar";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export async function NavbarData() {
  let locations: { name: string; slug: string }[] = [];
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
  return <Navbar locations={locations} />;
}
