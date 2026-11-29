import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { cleanEnvValue, getSupabasePublicEnv } from "@/lib/supabase/env";

export function createAdminClient() {
  const config = getSupabasePublicEnv();
  const key = cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!config || !key) throw new Error("La administración de Auth requiere configuración de Supabase y SUPABASE_SERVICE_ROLE_KEY en el servidor.");
  return createClient<Database>(config.url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}
