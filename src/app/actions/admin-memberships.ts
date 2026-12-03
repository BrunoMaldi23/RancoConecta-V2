"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";

const schema = z.object({
  provider_id: z.string().uuid(),
  plan_tier: z.string().regex(/^[a-z][a-z0-9_]{1,49}$/),
  expires_at: z.string().optional(),
  q: z.string().max(100).optional(),
  estado: z.enum(["todos", "vigente", "por_vencer", "vencida", "base"]).optional(),
  plan: z.string().regex(/^(todos|[a-z][a-z0-9_]{1,49})$/).optional(),
  pagina: z.string().regex(/^\d{1,6}$/).optional(),
});

export async function updateProviderMembershipAction(formData: FormData) {
  const session = await requireAdmin("/admin/membresias");
  const parsed = schema.safeParse({
    provider_id: formData.get("provider_id"),
    plan_tier: formData.get("plan_tier"),
    expires_at: formData.get("expires_at") || undefined,
    q: formData.get("q") || undefined,
    estado: formData.get("estado") || undefined,
    plan: formData.get("plan") || undefined,
    pagina: formData.get("pagina") || undefined,
  });
  if (!parsed.success || (parsed.data.plan_tier !== "free" && (!parsed.data.expires_at || !/^\d{4}-\d{2}-\d{2}$/.test(parsed.data.expires_at) || Number.isNaN(Date.parse(parsed.data.expires_at)) || new Date(`${parsed.data.expires_at}T23:59:59-03:00`) <= new Date()))) {
    redirect("/admin/membresias?error=validation");
  }

  const { data: updated, error } = await session.supabase.rpc("admin_update_provider_membership", {
    p_provider_id: parsed.data.provider_id,
    p_plan_tier: parsed.data.plan_tier,
    p_expires_on: parsed.data.plan_tier === "free" ? null : parsed.data.expires_at!,
  });
  if (error) redirect(`/admin/membresias?error=${error.message.includes("Plan unavailable") ? "plan" : "save"}`);
  if (!updated) redirect("/admin/membresias?error=provider");

  revalidatePath("/admin/membresias");
  revalidatePath("/admin/auditoria");
  revalidatePath("/admin");
  revalidatePath("/panel");
  revalidatePath("/panel/planes");
  revalidatePath("/");
  const params = new URLSearchParams();
  if (parsed.data.q) params.set("q", parsed.data.q);
  if (parsed.data.estado) params.set("estado", parsed.data.estado);
  if (parsed.data.plan) params.set("plan", parsed.data.plan);
  if (parsed.data.pagina) params.set("pagina", parsed.data.pagina);
  params.set("actualizado", "1");
  redirect(`/admin/membresias?${params.toString()}`);
}
