import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { CookieOptions } from "@supabase/ssr";
import type { Database } from "@/types/database";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export async function proxy(request: NextRequest) {
  const config = getSupabasePublicEnv();
  if (!config) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const refreshedCookies = new Map<string, { name: string; value: string; options: CookieOptions }>();
  const supabase = createServerClient<Database>(config.url, config.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        cookiesToSet.forEach((cookie) => {
          request.cookies.set(cookie.name, cookie.value);
          refreshedCookies.set(cookie.name, cookie);
        });
        response = NextResponse.next({ request });
        refreshedCookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  try {
    // Refresh cookie-backed sessions once per request. Authorization stays in server guards.
    await supabase.auth.getClaims();
  } catch {
    // A transient Auth network error must not prevent public pages from rendering.
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
