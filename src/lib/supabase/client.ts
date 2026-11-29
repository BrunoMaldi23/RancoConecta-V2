import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export function createClient() {
  const config = getSupabasePublicEnv();
  if (!config) {
    throw new Error("Falta configurar NEXT_PUBLIC_SUPABASE_URL y una clave pública de Supabase.");
  }

  return createBrowserClient<Database>(config.url, config.key);
}
