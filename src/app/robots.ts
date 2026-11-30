import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/site-origin";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/panel", "/cuenta", "/guardados", "/notificaciones", "/api"] }, sitemap: `${getSiteOrigin()}/sitemap.xml` };
}
