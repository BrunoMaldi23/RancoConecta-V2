"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/** Records aggregate public page views without storing a path, user or visitor identifier. */
export function PublicPageViewTracker() {
  const pathname = usePathname();
  const lastTrackedPath = useRef<string | null>(null);

  useEffect(() => {
    if ((pathname !== "/" && pathname !== "/empresas") || lastTrackedPath.current === pathname) return;
    lastTrackedPath.current = pathname;

    try {
      const supabase = createClient();
      void supabase.from("analytics_events").insert({ event_type: "page_view" });
    } catch {
      // Analytics must never prevent public navigation when Supabase is unconfigured.
    }
  }, [pathname]);

  return null;
}
