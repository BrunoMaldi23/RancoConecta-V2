import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function requireUser(nextPath?: string) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, email, phone_whatsapp, avatar_url, role, notification_prefs")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile) redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login");
  return { supabase, user, profile };
}

export async function requireAdmin(nextPath = "/admin") {
  const session = await requireUser(nextPath);
  if (session.profile.role !== "admin") redirect("/");
  return session;
}

export function formString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export function uniqueStrings(formData: FormData, key: string) {
  return [...new Set(formData.getAll(key).filter((value): value is string => typeof value === "string"))];
}
