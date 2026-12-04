import "server-only";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";

export async function getProviderWorkspace(nextPath: string) {
  const session = await requireUser(nextPath);
  if (session.profile.role === "admin") redirect("/admin");
  const providerResult = await session.supabase.from("providers").select("*").eq("owner_id", session.user.id).maybeSingle();
  return { ...session, provider: providerResult.data, providerError: providerResult.error };
}
