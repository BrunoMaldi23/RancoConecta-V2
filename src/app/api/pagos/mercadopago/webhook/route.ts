import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPaymentReceipt } from "@/lib/email/resend";
import { cleanEnvValue } from "@/lib/supabase/env";
import { paidPlanCodes, planFallbacks, type PaidPlanCode } from "@/lib/plans";
import { z } from "zod";

function validSignature(url: URL, signature: string | null, requestId: string | null, secret: string) {
  if (!signature || !requestId) return false;
  const parts = Object.fromEntries(signature.split(",").map((part) => part.split("=").map((value) => value.trim())));
  const paymentId = url.searchParams.get("data.id") ?? "";
  if (!parts.ts || !parts.v1 || !paymentId) return false;
  const manifest = `id:${paymentId};request-id:${requestId};ts:${parts.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  const a = Buffer.from(expected); const b = Buffer.from(parts.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const secret = cleanEnvValue(process.env.MERCADOPAGO_WEBHOOK_SECRET);
  if (secret && !validSignature(url, request.headers.get("x-signature"), request.headers.get("x-request-id"), secret)) return NextResponse.json({ error: "Firma inválida." }, { status: 401 });
  const body = await request.json().catch(() => ({})) as { data?: { id?: string }; id?: string; type?: string; action?: string };
  const id = url.searchParams.get("data.id") ?? body.data?.id ?? body.id;
  if (!id || (body.type && body.type !== "payment" && !body.action?.startsWith("payment."))) return NextResponse.json({ received: true });
  const token = cleanEnvValue(process.env.MERCADOPAGO_ACCESS_TOKEN);
  if (!token) return NextResponse.json({ error: "Pasarela no configurada." }, { status: 503 });
  const paymentResponse = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (!paymentResponse.ok) return NextResponse.json({ error: "No se pudo verificar el pago." }, { status: 502 });
  const payment = await paymentResponse.json() as { id: number; status: string; external_reference?: string; preference_id?: string; transaction_amount?: number; currency_id?: string; date_approved?: string; metadata?: Record<string, string> };
  let reference: unknown;
  try { reference = JSON.parse(payment.external_reference ?? ""); } catch { reference = null; }
  const parsedReference = z.object({ provider_id: z.string().uuid(), user_id: z.string().uuid(), plan_type: z.enum(paidPlanCodes) }).safeParse(reference);
  if (!parsedReference.success) return NextResponse.json({ error: "Referencia de pago inválida." }, { status: 400 });
  const { provider_id: providerId, user_id: userId, plan_type: planTier } = parsedReference.data;
  let admin: ReturnType<typeof createAdminClient>;
  try { admin = createAdminClient(); } catch { return NextResponse.json({ error: "Supabase no está configurado." }, { status: 503 }); }
  if (payment.status !== "approved") {
    if (payment.preference_id) {
      const statusUpdate: { status: string; mp_payment_id?: string } = { status: payment.status };
      if (["rejected", "cancelled"].includes(payment.status)) statusUpdate.mp_payment_id = String(payment.id);
      const { error: statusError } = await admin.from("subscription_payments").update(statusUpdate).eq("preference_id", payment.preference_id).eq("provider_id", providerId).eq("user_id", userId).in("status", ["pending", "in_process"]);
      if (statusError) return NextResponse.json({ error: "No se pudo actualizar el estado del pago." }, { status: 500 });
    }
    return NextResponse.json({ received: true });
  }
  if (payment.currency_id !== "CLP" || !payment.preference_id) return NextResponse.json({ error: "La moneda o referencia del pago no es válida." }, { status: 400 });
  const [{ data: paymentRequest, error: paymentRequestError }, { data: configuredPlan, error: planReadError }] = await Promise.all([
    admin.from("subscription_payments").select("amount_clp, duration_days").eq("preference_id", payment.preference_id).eq("provider_id", providerId).eq("user_id", userId).maybeSingle(),
    admin.from("subscription_plans").select("name, price_clp, duration_days").eq("code", planTier).maybeSingle(),
  ]);
  if (paymentRequestError) return NextResponse.json({ error: "No se pudo validar la solicitud asociada al pago." }, { status: 503 });
  const fallback = planFallbacks[planTier as PaidPlanCode];
  const expectedAmount = paymentRequest?.amount_clp ?? (planReadError ? fallback.priceClp : configuredPlan?.price_clp ?? fallback.priceClp);
  if (payment.transaction_amount !== expectedAmount) return NextResponse.json({ error: "El monto no coincide con la solicitud de pago." }, { status: 400 });
  const metadata = payment.metadata ?? {};
  const { data: activated, error } = await admin.rpc("activate_marketplace_payment", {
    p_payment_id: String(payment.id), p_provider_id: providerId, p_user_id: userId,
    p_plan_type: planTier, p_amount_clp: expectedAmount,
    p_preference_id: payment.preference_id ?? null, p_paid_at: payment.date_approved ?? new Date().toISOString(),
    p_billing_rut: metadata.billing_rut ?? null, p_billing_business_name: metadata.billing_business_name ?? null,
    p_billing_giro: metadata.billing_giro ?? null, p_billing_address: metadata.billing_address ?? null,
  });
  if (error) return NextResponse.json({ error: "No se pudo registrar la activación." }, { status: 500 });
  if (activated) {
    const [{ data: provider }, { data: profile }] = await Promise.all([
      admin.from("providers").select("business_name").eq("id", providerId).maybeSingle(),
      admin.from("profiles").select("email, full_name").eq("id", userId).maybeSingle(),
    ]);
    if (provider && profile) await sendPaymentReceipt({ to: profile.email, name: profile.full_name, business: provider.business_name, amount: expectedAmount, plan: configuredPlan?.name ?? fallback.name, paymentId: String(payment.id), paidAt: payment.date_approved ?? new Date().toISOString() });
  }
  return NextResponse.json({ received: true });
}
