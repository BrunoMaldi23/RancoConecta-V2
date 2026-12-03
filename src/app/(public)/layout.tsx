import { Suspense, type ReactNode } from "react";
import { SiteShell } from "@/components/layout/SiteShell";
import { PublicPageViewTracker } from "@/components/analytics/PublicPageViewTracker";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return <SiteShell><Suspense fallback={null}><PublicPageViewTracker /></Suspense>{children}</SiteShell>;
}
