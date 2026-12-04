import type { Metadata } from "next";
import { SiteShell } from "@/components/layout/SiteShell";
import { NotFoundContent } from "@/components/layout/NotFoundContent";

export const metadata: Metadata = {
  title: "Página no disponible | RancoConecta",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return <SiteShell><NotFoundContent /></SiteShell>;
}
