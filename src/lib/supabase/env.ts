/** Normalize values pasted into .env.local, including surrounding quotes/spaces. */
export function cleanEnvValue(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  const unquoted = trimmed.match(/^(["'])([\s\S]*)\1$/)?.[2]?.trim() ?? trimmed;
  return unquoted || undefined;
}

/** Public Supabase config shared by browser, Server Components, Actions and proxy. */
export function getSupabasePublicEnv(): { url: string; key: string } | null {
  const url = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL)?.replace(/\/+$/, "");
  const key = cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
    ?? cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return url && key ? { url, key } : null;
}
