import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { publicPlanVisibilityFilter } from "@/lib/queries/provider-visibility";

export async function GET(_request: NextRequest, context: RouteContext<"/api/providers/[id]/whatsapp">) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: provider } = await supabase.from("providers").select("phone_whatsapp").eq("id", id).eq("is_active", true).eq("verification_status", "approved").or(publicPlanVisibilityFilter()).maybeSingle();
  if (!provider) return NextResponse.json({ error: "Proveedor no encontrado." }, { status: 404 });
  await supabase.from("analytics_events").insert({ provider_id: id, event_type: "whatsapp_click" });
  let phone = provider.phone_whatsapp.replace(/\D/g, "");
  if (!phone.startsWith("56")) phone = phone.startsWith("9") ? `56${phone}` : phone;
  const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent("Hola, encontré tu ficha en RancoConecta y quisiera consultar por tus servicios.")}`;
  return NextResponse.redirect(whatsappUrl, 302);
}
