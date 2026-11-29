import { cleanEnvValue } from "@/lib/supabase/env";

/** Return the correct origin for auth emails in local, preview and production. */
export function getSiteOrigin() {
  const configured = cleanEnvValue(process.env.NEXT_PUBLIC_SITE_URL);
  if (configured) return configured.replace(/\/+$/, "");

  const vercelUrl = cleanEnvValue(process.env.VERCEL_URL);
  if (vercelUrl) return `https://${vercelUrl}`;

  return "http://localhost:3000";
}
