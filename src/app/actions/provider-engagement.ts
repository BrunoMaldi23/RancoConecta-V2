"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { FormActionState } from "@/app/actions/providers";
import { sendNewQuote } from "@/lib/email/resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { publicPlanVisibilityFilter } from "@/lib/queries/provider-visibility";

const quoteSchema = z.object({
  provider_id: z.string().uuid(),
  client_type: z.enum(["company_b2b", "individual"]),
  company_or_name: z.string().trim().min(2).max(160),
  requester_email: z.string().trim().email().max(254),
  requester_phone: z.string().trim().min(8).max(24),
  location_id: z.union([z.string().uuid(), z.literal("")]),
  urgency: z.enum(["urgent", "this_week", "flexible"]),
  requires_invoice: z.boolean(),
  details: z.string().trim().min(20).max(3000),
});

export async function requestQuoteAction(_previous: FormActionState, formData: FormData): Promise<FormActionState> {
  const parsed = quoteSchema.safeParse({
    provider_id: formData.get("provider_id"), client_type: formData.get("client_type"),
    company_or_name: formData.get("company_or_name"), requester_email: formData.get("requester_email"),
    requester_phone: formData.get("requester_phone"), location_id: formData.get("location_id") ?? "",
    urgency: formData.get("urgency"), requires_invoice: formData.get("requires_invoice") === "on",
    details: formData.get("details"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisa los datos de la solicitud." };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: provider } = await supabase.from("providers").select("id, owner_id").eq("id", parsed.data.provider_id).eq("is_active", true).eq("verification_status", "approved").or(publicPlanVisibilityFilter()).maybeSingle();
  if (!provider) return { error: "Este proveedor ya no está disponible." };
  if (user && provider.owner_id === user.id) return { error: "No puedes enviar una solicitud de cotización a tu propio negocio." };
  const { error } = await supabase.from("b2b_quotes").insert({
    provider_id: provider.id, requester_id: user?.id ?? null,
    client_type: parsed.data.client_type, company_or_name: parsed.data.company_or_name,
    requester_email: parsed.data.requester_email, requester_phone: parsed.data.requester_phone,
    location_id: parsed.data.location_id || null, urgency: parsed.data.urgency,
    requires_invoice: parsed.data.requires_invoice, details: parsed.data.details,
  });
  if (error) return { error: "No pudimos enviar la solicitud. Inténtalo de nuevo." };
  await supabase.from("analytics_events").insert({ provider_id: provider.id, event_type: "quote_sent" });
  const { data: owner } = await supabase.from("providers").select("owner_id, business_name").eq("id", provider.id).maybeSingle();
  if (owner) {
    try {
      const admin = createAdminClient();
      const { data: target } = await admin.from("profiles").select("email").eq("id", owner.owner_id).maybeSingle();
      if (target?.email) await sendNewQuote(target.email, owner.business_name);
    } catch { /* email transaccional opcional hasta configurar Resend y service role */ }
  }
  return { message: "Solicitud enviada. El proveedor podrá contactarte con una respuesta." };
}

const reviewSchema = z.object({
  provider_id: z.string().uuid(),
  rating_overall: z.coerce.number().int().min(1).max(5),
  rating_quality: z.coerce.number().int().min(1).max(5),
  rating_punctuality: z.coerce.number().int().min(1).max(5),
  rating_communication: z.coerce.number().int().min(1).max(5),
  rating_value: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(10).max(2000),
  is_b2b_company: z.boolean(),
  service_hired: z.string().trim().max(120),
});

export async function leaveReviewAction(_previous: FormActionState, formData: FormData): Promise<FormActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Inicia sesión para dejar una reseña." };
  const parsed = reviewSchema.safeParse({
    provider_id: formData.get("provider_id"), rating_overall: formData.get("rating_overall"),
    rating_quality: formData.get("rating_quality"), rating_punctuality: formData.get("rating_punctuality"),
    rating_communication: formData.get("rating_communication"), rating_value: formData.get("rating_value"),
    comment: formData.get("comment"), is_b2b_company: formData.get("is_b2b_company") === "on",
    service_hired: String(formData.get("service_hired") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisa los datos de tu reseña." };
  const { data: provider } = await supabase.from("providers").select("id, owner_id").eq("id", parsed.data.provider_id).eq("is_active", true).eq("verification_status", "approved").or(publicPlanVisibilityFilter()).maybeSingle();
  if (!provider) return { error: "Este proveedor ya no está disponible." };
  if (provider.owner_id === user.id) return { error: "No puedes reseñar tu propio negocio." };
  const { error } = await supabase.from("reviews").insert({
    provider_id: provider.id, author_id: user.id, rating_overall: parsed.data.rating_overall,
    rating_quality: parsed.data.rating_quality, rating_punctuality: parsed.data.rating_punctuality,
    rating_communication: parsed.data.rating_communication, rating_value: parsed.data.rating_value,
    comment: parsed.data.comment, is_b2b_company: parsed.data.is_b2b_company,
    service_hired: parsed.data.service_hired || null,
  });
  return error ? { error: "No pudimos publicar la reseña. Inténtalo de nuevo." } : { message: "Gracias. Tu reseña ya está publicada." };
}
