import { z } from "zod";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSiteOrigin } from "@/lib/site-origin";
import { cleanEnvValue } from "@/lib/supabase/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { paidPlanCodes, planFallbacks, type PaidPlanCode } from "@/lib/plans";

const schema = z.object({
  plan: z.enum(paidPlanCodes),
  billing_rut: z.string().trim().max(20).optional().default(""),
  billing_business_name: z.string().trim().max(160).optional().default(""),
  billing_giro: z.string().trim().max(160).optional().default(""),
  billing_address: z.string().trim().max(240).optional().default(""),
});

export async function POST(request: Request) {
  const token = cleanEnvValue(process.env.MERCADOPAGO_ACCESS_TOKEN);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Datos de pago inválidos." }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Inicia sesión para continuar." }, { status: 401 });
  const { data: provider } = await supabase.from("providers").select("id, business_name, owner_id, subscription_status, subscription_expires_at").eq("owner_id", user.id).maybeSingle();
  if (!provider) return NextResponse.json({ error: "Registra primero una ficha de proveedor." }, { status: 403 });
  const active = provider.subscription_status === "active" && Boolean(provider.subscription_expires_at && new Date(provider.subscription_expires_at) > new Date());
  if (active) return NextResponse.json({ error: "Tu membresía ya está activa y vigente." }, { status: 409 });
  let admin: ReturnType<typeof createAdminClient> | null = null;
  try { admin = createAdminClient(); } catch { /* El modo lanzamiento puede operar con RLS sin clave de servicio. */ }
  if (admin) {
    const staleBefore = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { error: expireError } = await admin.from("subscription_payments").update({ status: "expired" })
      .eq("provider_id", provider.id).in("status", ["pending", "in_process"]).lt("created_at", staleBefore);
    if (expireError) return NextResponse.json({ error: "No pudimos actualizar un checkout vencido. Inténtalo de nuevo." }, { status: 503 });
  }
  const { data: openRequest, error: openRequestError } = await supabase.from("subscription_payments").select("id, status, created_at").eq("provider_id", provider.id).in("status", ["pending_activation", "pending", "in_process"]).limit(1).maybeSingle();
  if (openRequestError) return NextResponse.json({ error: "No pudimos comprobar si tienes otra solicitud pendiente." }, { status: 503 });
  if (openRequest) return NextResponse.json({ error: openRequest.status === "pending_activation" ? "Ya tienes una solicitud de lanzamiento pendiente de aprobación." : "Ya tienes un pago pendiente de confirmación." }, { status: 409 });
  const planTier: PaidPlanCode = parsed.data.plan;
  const { data: configuredPlan, error: planReadError } = await supabase.from("subscription_plans").select("code, name, price_clp, billing_period_label, duration_days, is_active").eq("code", planTier).eq("is_active", true).maybeSingle();
  if (!planReadError && !configuredPlan) return NextResponse.json({ error: "Este plan no está activo o disponible." }, { status: 409 });
  const fallback = planFallbacks[planTier];
  const planName = configuredPlan?.name?.trim() || fallback.name;
  const periodLabel = configuredPlan?.billing_period_label?.trim() || fallback.billingPeriodLabel;
  const amount = planReadError ? fallback.priceClp : configuredPlan?.price_clp ?? fallback.priceClp;
  const durationDays = planReadError ? fallback.durationDays : configuredPlan?.duration_days ?? fallback.durationDays;
  if (!Number.isSafeInteger(amount) || amount < 0 || !Number.isSafeInteger(durationDays) || durationDays <= 0) {
    return NextResponse.json({ error: "Los valores vigentes de este plan no son válidos." }, { status: 503 });
  }
  if (!token || amount === 0) {
    const { error } = await supabase.from("subscription_payments").insert({
      provider_id: provider.id, user_id: user.id, mp_payment_id: null, preference_id: null,
      plan_type: planTier, amount_clp: 0, duration_days: durationDays, status: "pending_activation",
      billing_rut: parsed.data.billing_rut || null,
      billing_business_name: parsed.data.billing_business_name || null,
      billing_giro: parsed.data.billing_giro || null,
      billing_address: parsed.data.billing_address || null,
    });
    if (error) return NextResponse.json({ error: error.code === "23505" ? "Ya tienes una solicitud pendiente de aprobación." : "No pudimos registrar la solicitud de activación." }, { status: error.code === "23505" ? 409 : 503 });
    return NextResponse.json({ mode: "launch_free", message: "Modo lanzamiento activo: solicitud de plan registrada." });
  }
  const origin = getSiteOrigin();
  if (!admin) return NextResponse.json({ error: "Falta configurar el servicio de pagos." }, { status: 503 });
  const { data: paymentRequest, error: paymentInsertError } = await admin.from("subscription_payments").insert({
    provider_id: provider.id, user_id: user.id, plan_type: planTier, amount_clp: amount, duration_days: durationDays, status: "pending",
    billing_rut: parsed.data.billing_rut || null, billing_business_name: parsed.data.billing_business_name || null,
    billing_giro: parsed.data.billing_giro || null, billing_address: parsed.data.billing_address || null,
  }).select("id").single();
  if (paymentInsertError || !paymentRequest) {
    return NextResponse.json({ error: paymentInsertError?.code === "23505" ? "Ya tienes una solicitud o pago pendiente." : "No pudimos iniciar el registro del pago." }, { status: paymentInsertError?.code === "23505" ? 409 : 503 });
  }
  let response: Response;
  try { response = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      items: [{ title: `Membresía ${planName} RancoConecta`, description: `${planName} · ${periodLabel}`, quantity: 1, currency_id: "CLP", unit_price: amount }],
      external_reference: JSON.stringify({ provider_id: provider.id, user_id: user.id, plan_type: planTier }),
      notification_url: `${origin}/api/pagos/mercadopago/webhook`,
      back_urls: { success: `${origin}/panel/planes?pago=exitoso`, pending: `${origin}/panel/planes?pago=pendiente`, failure: `${origin}/panel/planes?pago=fallido` },
      auto_return: "approved", metadata: { provider_id: provider.id, user_id: user.id, plan_type: planTier, ...parsed.data },
    }),
  }); } catch {
    await admin.from("subscription_payments").update({ status: "creation_failed" }).eq("id", paymentRequest.id);
    return NextResponse.json({ error: "No pudimos conectar con Mercado Pago." }, { status: 502 });
  }
  const preference = await response.json().catch(() => null) as { id?: string; init_point?: string; message?: string } | null;
  if (!response.ok || !preference?.init_point || !preference.id) {
    await admin.from("subscription_payments").update({ status: "creation_failed" }).eq("id", paymentRequest.id);
    return NextResponse.json({ error: "Mercado Pago no pudo crear el checkout." }, { status: 502 });
  }
  const { error: preferenceUpdateError } = await admin.from("subscription_payments").update({ preference_id: preference.id }).eq("id", paymentRequest.id);
  if (preferenceUpdateError) {
    await admin.from("subscription_payments").update({ status: "creation_failed" }).eq("id", paymentRequest.id);
    return NextResponse.json({ error: "No pudimos guardar la referencia del checkout." }, { status: 502 });
  }
  return NextResponse.json({ mode: "mercadopago", init_point: preference.init_point });
}
