"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";

const schema = z.object({
  plan_id: z.preprocess((value) => value === "" || value === null ? null : value, z.string().uuid().nullable()),
  plan_code: z.string().trim().regex(/^[a-z][a-z0-9_]{1,49}$/),
  segment: z.enum(["all", "oficios", "empresas"]),
  name: z.string().trim().min(2, "Ingresa un nombre de plan.").max(100),
  price_clp: z.coerce.number().int("El precio debe ser un número entero.").min(0).max(100_000_000),
  billing_period_label: z.string().trim().min(2, "Ingresa el período de cobro.").max(80),
  duration_days: z.coerce.number().int().min(0).max(3650),
  tagline: z.string().trim().min(2, "Ingresa una descripción breve.").max(240),
  badge_text: z.string().trim().max(60),
  is_featured: z.boolean(),
  is_active: z.boolean(),
  sort_order: z.coerce.number().int().min(0).max(999),
  features_text: z.string().max(6000),
});

export async function updateSubscriptionPlanAction(formData: FormData) {
  const { supabase } = await requireAdmin("/admin/planes");
  const rawFeatures = String(formData.get("features_text") ?? "").split(/\r?\n/).map((feature) => feature.trim()).filter(Boolean);
  const parsed = schema.safeParse({
    plan_id: formData.get("plan_id"),
    plan_code: formData.get("plan_code"),
    segment: formData.get("segment"),
    name: formData.get("name"),
    price_clp: formData.get("price_clp"),
    billing_period_label: formData.get("billing_period_label"),
    duration_days: formData.get("duration_days"),
    tagline: formData.get("tagline"),
    badge_text: formData.get("badge_text") ?? "",
    is_featured: formData.get("is_featured") === "on",
    is_active: formData.get("is_active") === "on",
    sort_order: formData.get("sort_order"),
    features_text: typeof formData.get("features_text") === "string" ? String(formData.get("features_text")) : "",
  });
  if (!parsed.success || (parsed.data.plan_code === "free" && (parsed.data.price_clp !== 0 || parsed.data.duration_days !== 0 || parsed.data.segment !== "all")) || (parsed.data.plan_code !== "free" && (parsed.data.price_clp <= 0 || parsed.data.duration_days === 0)) || rawFeatures.length > 20 || rawFeatures.some((feature) => feature.length > 180)) {
    redirect("/admin/planes?error=validation");
  }

  const { data: updated, error } = await supabase.rpc("admin_save_subscription_plan", {
    p_plan_id: parsed.data.plan_id,
    p_code: parsed.data.plan_code,
    p_segment: parsed.data.segment,
    p_name: parsed.data.name,
    p_price_clp: parsed.data.price_clp,
    p_billing_period_label: parsed.data.billing_period_label,
    p_duration_days: parsed.data.duration_days,
    p_tagline: parsed.data.tagline,
    p_features: rawFeatures,
    p_badge_text: parsed.data.badge_text,
    p_is_featured: parsed.data.is_featured,
    p_is_active: parsed.data.is_active,
    p_sort_order: parsed.data.sort_order,
  });
  if (error || !updated) redirect(`/admin/planes?error=${error?.code === "23505" ? "duplicate" : "save"}`);

  revalidatePath("/empresas");
  revalidatePath("/panel/planes");
  revalidatePath("/admin/planes");
  redirect(`/admin/planes?plan=${encodeURIComponent(parsed.data.plan_code)}&actualizado=1`);
}
