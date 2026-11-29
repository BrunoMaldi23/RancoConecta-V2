import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export async function createClient() {
  const config = getSupabasePublicEnv();
  if (!config) {
    throw new Error("Falta configurar NEXT_PUBLIC_SUPABASE_URL y una clave pública de Supabase.");
  }

  const cookieStore = await cookies();

  return createServerClient<Database>(config.url, config.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components can read cookies but cannot write response headers.
          // Server Actions and Route Handlers can write them through this adapter.
        }
      },
    },
  });
}
