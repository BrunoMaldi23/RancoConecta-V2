"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** Records aggregate public page views without storing a path, user or visitor identifier. */
export function PublicPageViewTracker() {
  const pathname = usePathname();
  const lastTrackedPath = useRef<string | null>(null);

  useEffect(() => {
    if (pathname !== "/" && pathname !== "/empresas") {
      lastTrackedPath.current = null;
      return;
    }
    if (lastTrackedPath.current === pathname) return;
    lastTrackedPath.current = pathname;

    // Keep the request alive across navigation; the endpoint accepts only the
    // two public routes and stores no path, user or visitor identifier.
    void fetch("/api/analytics/page-view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pathname }),
      keepalive: true,
      cache: "no-store",
    }).catch(() => {
      // Analytics must never prevent public navigation.
    });
  }, [pathname]);

  return null;
}
