"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  provider_id: z.string().uuid(),
  plan_tier: z.enum(["free", "semiannual", "annual"]),
  expires_at: z.string().optional(),
});

export async function updateProviderMembershipAction(formData: FormData) {
  const session = await requireAdmin("/admin/membresias");
  const parsed = schema.safeParse({
    provider_id: formData.get("provider_id"),
    plan_tier: formData.get("plan_tier"),
    expires_at: formData.get("expires_at") || undefined,
  });
  if (!parsed.success || (parsed.data.plan_tier !== "free" && (!parsed.data.expires_at || Number.isNaN(Date.parse(parsed.data.expires_at)) || new Date(parsed.data.expires_at) <= new Date()))) {
    redirect("/admin/membresias?error=validation");
  }

  let admin: ReturnType<typeof createAdminClient>;
  try { admin = createAdminClient(); } catch { redirect("/admin/membresias?error=service"); }
  const { data: provider, error: providerError } = await admin.from("providers").select("id, owner_id, business_name, plan_tier").eq("id", parsed.data.provider_id).maybeSingle();
  if (providerError || !provider) redirect("/admin/membresias?error=provider");

  const isPaid = parsed.data.plan_tier !== "free";
  const expiresAt = isPaid ? new Date(`${parsed.data.expires_at}T23:59:59`).toISOString() : null;
  const { data: plan } = await admin.from("subscription_plans").select("price_clp").eq("code", parsed.data.plan_tier).maybeSingle();
  const { error: closeError } = await admin.from("subscriptions").update({ status: "expired" }).eq("provider_id", provider.id).eq("status", "active");
  if (closeError) redirect("/admin/membresias?error=save");
  if (isPaid) {
    const { error } = await admin.from("subscriptions").insert({
      provider_id: provider.id,
      plan_tier: parsed.data.plan_tier,
      amount_clp: plan?.price_clp ?? 0,
      payment_provider: "admin",
      external_tx_id: `admin-${crypto.randomUUID()}`,
      status: "active",
      starts_at: new Date().toISOString(),
      ends_at: expiresAt,
    });
    if (error) redirect("/admin/membresias?error=save");
  }
  const { error: updateError } = await admin.from("providers").update({
    plan_tier: parsed.data.plan_tier,
    plan_expires_at: expiresAt,
    subscription_status: isPaid ? "active" : "inactive",
    subscription_expires_at: expiresAt,
    updated_at: new Date().toISOString(),
  }).eq("id", provider.id);
  if (updateError) redirect("/admin/membresias?error=save");

  const { error: auditError } = await session.supabase.from("admin_audit_logs").insert({
    actor_id: session.user.id,
    action: "update",
    entity_type: "provider_membership",
    entity_id: provider.id,
    details: { from: provider.plan_tier, to: parsed.data.plan_tier, expires_at: expiresAt },
  });
  if (auditError) redirect("/admin/membresias?error=audit");
  revalidatePath("/admin/membresias");
  revalidatePath("/admin/auditoria");
  revalidatePath("/admin");
  revalidatePath("/panel");
  revalidatePath("/panel/planes");
  revalidatePath("/");
  redirect("/admin/membresias?actualizado=1");
}
