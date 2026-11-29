import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Inicia sesión para exportar tus datos." }, { status: 401, headers: { "Cache-Control": "no-store" } });

  const results = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("providers").select("*").eq("owner_id", user.id),
    supabase.from("saved_providers").select("*").eq("user_id", user.id),
    supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
    supabase.from("b2b_quotes").select("*").eq("requester_id", user.id),
    supabase.from("reviews").select("*").eq("author_id", user.id),
  ]);
  if (results.some((result) => result.error)) return NextResponse.json({ error: "No pudimos preparar la exportación." }, { status: 503, headers: { "Cache-Control": "no-store" } });

  const providers = results[1].data ?? [];
  const providerIds = providers.map((provider) => provider.id);
  const related = providerIds.length ? await Promise.all([
    supabase.from("provider_services").select("*").in("provider_id", providerIds),
    supabase.from("provider_photos").select("*").in("provider_id", providerIds),
    supabase.from("subscriptions").select("*").in("provider_id", providerIds),
    supabase.from("b2b_quotes").select("*").in("provider_id", providerIds),
    supabase.from("reviews").select("*").in("provider_id", providerIds),
    supabase.from("analytics_events").select("*").in("provider_id", providerIds),
  ]) : null;
  if (related?.some((result) => result.error)) return NextResponse.json({ error: "No pudimos preparar la exportación." }, { status: 503, headers: { "Cache-Control": "no-store" } });

  const exportData = {
    exported_at: new Date().toISOString(),
    account: { id: user.id, email: user.email, created_at: user.created_at, last_sign_in_at: user.last_sign_in_at },
    profile: results[0].data,
    providers,
    provider_services: related?.[0].data ?? [],
    provider_photos: related?.[1].data ?? [],
    subscriptions: related?.[2].data ?? [],
    received_quotes: related?.[3].data ?? [],
    received_reviews: related?.[4].data ?? [],
    analytics_events: related?.[5].data ?? [],
    saved_providers: results[2].data ?? [],
    notifications: results[3].data ?? [],
    sent_quotes: results[4].data ?? [],
    written_reviews: results[5].data ?? [],
  };

  return new NextResponse(JSON.stringify(exportData, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": "attachment; filename=\"rancoconecta-datos-personales.json\"",
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
