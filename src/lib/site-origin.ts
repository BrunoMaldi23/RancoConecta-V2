import { cleanEnvValue } from "@/lib/supabase/env";

/** Return the canonical origin for metadata, payment callbacks and production links. */
export function getSiteOrigin() {
  const configured = cleanEnvValue(process.env.NEXT_PUBLIC_SITE_URL);
  if (configured) {
    try {
      const url = new URL(configured);
      if (url.hostname.toLowerCase() === "rancoconecta.cl") url.hostname = "www.rancoconecta.cl";
      return url.origin;
    } catch {
      return configured.replace(/\/+$/, "");
    }
  }

  const vercelUrl = cleanEnvValue(process.env.VERCEL_URL);
  if (vercelUrl) return `https://${vercelUrl}`;

  return "http://localhost:3000";
}
