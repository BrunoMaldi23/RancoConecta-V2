import { cache } from "react";
import { requireAdmin } from "@/lib/auth/guards";

/** Shared for the current RSC request so the sidebar badge and dashboard KPI use one count. */
export const getAdminShellData = cache(async () => {
  const { profile, supabase } = await requireAdmin("/admin");
  const { count, error } = await supabase
    .from("providers")
    .select("id", { count: "exact", head: true })
    .eq("verification_status", "pending");

  return {
    profile,
    supabase,
    pendingReviewCount: error ? null : count ?? 0,
  };
});
