import { z } from "zod";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSiteOrigin } from "@/lib/site-origin";
import { cleanEnvValue } from "@/lib/supabase/env";

const schema = z.object({
  plan: z.enum(["semestral", "anual"]),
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
  const { data: provider } = await supabase.from("providers").select("id, business_name, owner_id").eq("owner_id", user.id).maybeSingle();
  if (!provider) return NextResponse.json({ error: "Registra primero una ficha de proveedor." }, { status: 403 });
  const planTier = parsed.data.plan === "anual" ? "annual" : "semiannual";
  const amount = planTier === "annual" ? 39000 : 24000;
  if (!token) {
    const { error } = await supabase.from("subscription_payments").insert({
      provider_id: provider.id, user_id: user.id, mp_payment_id: null, preference_id: null,
      plan_type: planTier, amount_clp: 0, status: "pending_activation",
      billing_rut: parsed.data.billing_rut || null,
      billing_business_name: parsed.data.billing_business_name || null,
      billing_giro: parsed.data.billing_giro || null,
      billing_address: parsed.data.billing_address || null,
    });
    if (error) return NextResponse.json({ error: "No pudimos registrar la solicitud de activación." }, { status: 503 });
    return NextResponse.json({ mode: "launch_free", message: "Modo lanzamiento activo: solicitud de plan registrada." });
  }
  const origin = getSiteOrigin();
  const response = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      items: [{ title: `Membresía ${parsed.data.plan} RancoConecta`, quantity: 1, currency_id: "CLP", unit_price: amount }],
      external_reference: JSON.stringify({ provider_id: provider.id, user_id: user.id, plan_type: planTier }),
      notification_url: `${origin}/api/pagos/mercadopago/webhook`,
      back_urls: { success: `${origin}/panel/planes?pago=exitoso`, pending: `${origin}/panel/planes?pago=pendiente`, failure: `${origin}/panel/planes?pago=fallido` },
      auto_return: "approved", metadata: { provider_id: provider.id, user_id: user.id, plan_type: planTier, ...parsed.data },
    }),
  });
  const preference = await response.json().catch(() => null) as { init_point?: string; message?: string } | null;
  if (!response.ok || !preference?.init_point) return NextResponse.json({ error: "Mercado Pago no pudo crear el checkout." }, { status: 502 });
  return NextResponse.json({ mode: "mercadopago", init_point: preference.init_point });
}
