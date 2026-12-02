import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = request.nextUrl.searchParams.get("next") ?? "/";
  const destination = next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : "/";
  const config = getSupabasePublicEnv();
  const refreshedCookies = new Map<string, { name: string; value: string; options: CookieOptions }>();

  if (code && config) {
    const supabase = createServerClient<Database>(config.url, config.key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet) {
          cookiesToSet.forEach((cookie) => {
            request.cookies.set(cookie.name, cookie.value);
            refreshedCookies.set(cookie.name, cookie);
          });
        },
      },
    });

    const { error } = await supabase.auth.exchangeCodeForSession(code);
    const target = error ? new URL("/login?error=confirmation", request.url) : new URL(destination, request.url);
    if (error && destination !== "/") target.searchParams.set("next", destination);
    const response = NextResponse.redirect(target);
    refreshedCookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
    return response;
  }

  const failed = new URL("/login", request.url);
  failed.searchParams.set("error", "confirmation");
  if (destination !== "/") failed.searchParams.set("next", destination);
  return NextResponse.redirect(failed);
}
