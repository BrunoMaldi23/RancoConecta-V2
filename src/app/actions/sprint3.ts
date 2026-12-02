"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { formString, requireAdmin, requireUser, uniqueStrings } from "@/lib/auth/guards";
import { sendQuoteUpdate, sendReviewReply, sendVerificationNotice } from "@/lib/email/resend";

const uuid = z.string().uuid();

function isValidCompanyRut(value: string) {
  const normalized = value.replace(/[.\s]/g, "").toUpperCase();
  const match = normalized.match(/^(\d{7,8})-?([\dK])$/);
  if (!match) return false;
  const sum = match[1].split("").reverse().reduce((total, digit, index) => total + Number(digit) * (index % 6 + 2), 0);
  const remainder = 11 - sum % 11;
  return (remainder === 11 ? "0" : remainder === 10 ? "K" : String(remainder)) === match[2];
}
const profilePath = "/cuenta";
const providerPath = "/panel";

function slugify(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 70);
}

async function recordAdminAction(session: Awaited<ReturnType<typeof requireAdmin>>, action: string, entityType: string, entityId: string | null, details: Record<string, string | number | boolean | null> = {}) {
  const { error } = await session.supabase.from("admin_audit_logs").insert({
    actor_id: session.user.id, action, entity_type: entityType, entity_id: entityId, details,
  });
  return !error;
}

async function ownProvider() {
  const session = await requireUser("/panel");
  const { data: provider } = await session.supabase.from("providers").select("id, owner_id, business_name").eq("owner_id", session.user.id).maybeSingle();
  if (!provider) redirect("/registro-proveedor");
  return { ...session, provider };
}

export async function removeSavedProviderAction(formData: FormData) {
  const { supabase, user } = await requireUser("/guardados");
  const id = uuid.safeParse(formString(formData, "provider_id"));
  if (!id.success) redirect("/guardados?error=invalid");
  const { error } = await supabase.from("saved_providers").delete().eq("user_id", user.id).eq("provider_id", id.data);
  if (error) redirect("/guardados?error=save");
  revalidatePath("/guardados");
  revalidatePath("/");
  redirect("/guardados?actualizado=1");
}

export async function markNotificationReadAction(formData: FormData) {
  const { supabase, user } = await requireUser("/notificaciones");
  const id = uuid.safeParse(formString(formData, "notification_id"));
  if (!id.success) redirect("/notificaciones?error=invalid");
  const { error } = await supabase.from("notifications").update({ is_read: true }).eq("id", id.data).eq("user_id", user.id);
  if (error) redirect("/notificaciones?error=save");
  revalidatePath("/notificaciones");
  revalidatePath("/");
  redirect("/notificaciones?actualizado=1");
}

export async function markAllNotificationsReadAction() {
  const { supabase, user } = await requireUser("/notificaciones");
  const { error } = await supabase.from("notifications").update({ is_read: true }).eq("user_id", user.id).eq("is_read", false);
  if (error) redirect("/notificaciones?error=save");
  revalidatePath("/notificaciones");
  revalidatePath("/");
  redirect("/notificaciones?leidas=1");
}

export async function updateAccountAction(formData: FormData) {
  const { supabase, user } = await requireUser("/cuenta");
  const parsed = z.object({
    full_name: z.string().trim().min(2).max(120),
    phone_whatsapp: z.string().trim().max(24),
  }).safeParse({ full_name: formString(formData, "full_name"), phone_whatsapp: formString(formData, "phone_whatsapp") });
  if (!parsed.success) redirect(`${profilePath}?error=validation`);
  const update: { full_name: string; phone_whatsapp: string | null; notification_prefs?: { quotes: boolean; reviews: boolean; system: boolean } } = {
    full_name: parsed.data.full_name,
    phone_whatsapp: parsed.data.phone_whatsapp || null,
  };
  if (formData.get("save_preferences") === "on") update.notification_prefs = {
    quotes: formData.get("pref_quotes") === "on", reviews: formData.get("pref_reviews") === "on", system: formData.get("pref_system") === "on",
  };
  const { error } = await supabase.from("profiles").update(update).eq("id", user.id);
  if (error) redirect(`${profilePath}?error=save`);
  revalidatePath(profilePath);
  revalidatePath("/");
  redirect(`${profilePath}?actualizado=1`);
}

export async function deleteAccountAction(formData: FormData) {
  const { supabase, user } = await requireUser("/cuenta");
  if (formString(formData, "confirmation") !== "ELIMINAR") redirect(`${profilePath}?error=confirmation`);

  const { data: providers, error: providerError } = await supabase.from("providers").select("id").eq("owner_id", user.id);
  if (providerError) redirect(`${profilePath}?error=delete`);
  const providerIds = (providers ?? []).map((provider) => provider.id);
  if (providerIds.length) {
    const { data: photos, error: photoError } = await supabase.from("provider_photos").select("storage_path").in("provider_id", providerIds);
    if (photoError) redirect(`${profilePath}?error=delete`);
    const paths = (photos ?? []).map((photo) => photo.storage_path);
    if (paths.length) {
      const { error: storageError } = await supabase.storage.from("portfolio").remove(paths);
      if (storageError) redirect(`${profilePath}?error=delete`);
    }
  }

  let admin: ReturnType<typeof createAdminClient>;
  try { admin = createAdminClient(); } catch { redirect(`${profilePath}?error=service`); }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) redirect(`${profilePath}?error=delete`);
  await supabase.auth.signOut();
  revalidatePath("/");
  redirect("/?cuenta-eliminada=1");
}

export async function updateProviderAction(formData: FormData) {
  const session = await ownProvider();
  const parsed = z.object({
    business_name: z.string().trim().min(2).max(120),
    category_id: uuid,
    main_location_id: uuid,
    description: z.string().trim().min(20).max(2000),
    years_experience: z.coerce.number().int().min(0).max(80),
    phone_whatsapp: z.string().trim().regex(/^\+?[0-9\s().-]{8,20}$/),
    rut_company: z.string().trim().max(20).refine((value) => !value || isValidCompanyRut(value), "Ingresa un RUT válido."),
    emits_invoice: z.boolean(),
    coverage_location_ids: z.array(uuid).max(20),
  }).safeParse({
    business_name: formString(formData, "business_name"), category_id: formString(formData, "category_id"),
    main_location_id: formString(formData, "main_location_id"), description: formString(formData, "description"),
    years_experience: formString(formData, "years_experience"), phone_whatsapp: formString(formData, "phone_whatsapp"),
    rut_company: formString(formData, "rut_company"), emits_invoice: formData.get("emits_invoice") === "on",
    coverage_location_ids: uniqueStrings(formData, "coverage_location_ids"),
  });
  if (!parsed.success) redirect(`${providerPath}?error=validation#ficha`);
  const [category, mainLocation] = await Promise.all([
    session.supabase.from("categories").select("id").eq("id", parsed.data.category_id).eq("is_active", true).maybeSingle(),
    session.supabase.from("locations").select("id").eq("id", parsed.data.main_location_id).eq("is_active", true).maybeSingle(),
  ]);
  if (!category.data || !mainLocation.data) redirect(`${providerPath}?error=validation#ficha`);
  if (parsed.data.coverage_location_ids.length) {
    const { data: coverage } = await session.supabase.from("locations").select("id").eq("is_active", true).in("id", parsed.data.coverage_location_ids);
    if (coverage?.length !== new Set(parsed.data.coverage_location_ids).size) redirect(`${providerPath}?error=validation#ficha`);
  }
  const coverage = [...new Set([parsed.data.main_location_id, ...parsed.data.coverage_location_ids])];
  const { error } = await session.supabase.from("providers").update({
    business_name: parsed.data.business_name, category_id: parsed.data.category_id,
    main_location_id: parsed.data.main_location_id, coverage_location_ids: coverage,
    description: parsed.data.description, years_experience: parsed.data.years_experience,
    phone_whatsapp: parsed.data.phone_whatsapp, rut_company: parsed.data.rut_company || null,
    emits_invoice: parsed.data.emits_invoice, updated_at: new Date().toISOString(),
  }).eq("id", session.provider.id).eq("owner_id", session.user.id);
  if (error) redirect(`${providerPath}?error=save#ficha`);
  revalidatePath(providerPath);
  revalidatePath(`/proveedor`);
  redirect(`${providerPath}?actualizado=ficha#ficha`);
}

export async function uploadProviderPhotoAction(formData: FormData) {
  const session = await ownProvider();
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0 || file.size > 8 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) redirect(`${providerPath}?error=photo#portafolio`);
  const { count, error: countError } = await session.supabase.from("provider_photos").select("id", { count: "exact", head: true }).eq("provider_id", session.provider.id);
  if (countError) redirect(`${providerPath}?error=photo#portafolio`);
  if ((count ?? 0) >= 5) redirect(`${providerPath}?error=photo_limit#portafolio`);
  const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
  const path = `${session.user.id}/${session.provider.id}/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await session.supabase.storage.from("portfolio").upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) redirect(`${providerPath}?error=photo#portafolio`);
  const { data: current } = await session.supabase.from("provider_photos").select("id, sort_order").eq("provider_id", session.provider.id).order("sort_order", { ascending: false }).limit(1);
  const { error } = await session.supabase.from("provider_photos").insert({ provider_id: session.provider.id, storage_path: path, is_cover: !current?.length, sort_order: (current?.[0]?.sort_order ?? -1) + 1 });
  if (error) {
    await session.supabase.storage.from("portfolio").remove([path]);
    redirect(`${providerPath}?error=photo#portafolio`);
  }
  revalidatePath(providerPath);
  redirect(`${providerPath}?actualizado=foto#portafolio`);
}

export async function deleteProviderPhotoAction(formData: FormData) {
  const session = await ownProvider();
  const id = uuid.safeParse(formString(formData, "photo_id"));
  if (!id.success) redirect(`${providerPath}?error=photo#portafolio`);
  const { data: photo, error: readError } = await session.supabase.from("provider_photos").select("id, storage_path, is_cover").eq("id", id.data).eq("provider_id", session.provider.id).maybeSingle();
  if (readError || !photo) redirect(`${providerPath}?error=photo#portafolio`);
  let replacementCoverId: string | null = null;
  if (photo.is_cover) {
    const { data: replacement } = await session.supabase.from("provider_photos").select("id").eq("provider_id", session.provider.id).neq("id", photo.id).order("sort_order").limit(1).maybeSingle();
    replacementCoverId = replacement?.id ?? null;
    if (replacementCoverId) {
      const { error: coverError } = await session.supabase.from("provider_photos").update({ is_cover: true }).eq("id", replacementCoverId).eq("provider_id", session.provider.id);
      if (coverError) redirect(`${providerPath}?error=photo#portafolio`);
    }
  }
  const { error } = await session.supabase.from("provider_photos").delete().eq("id", photo.id).eq("provider_id", session.provider.id);
  if (error) {
    if (replacementCoverId) await session.supabase.from("provider_photos").update({ is_cover: false }).eq("id", replacementCoverId).eq("provider_id", session.provider.id);
    redirect(`${providerPath}?error=photo#portafolio`);
  }
  // Remove the object after its row is deleted: a storage failure can leave an orphan,
  // but never a database row pointing to a missing file.
  await session.supabase.storage.from("portfolio").remove([photo.storage_path]);
  revalidatePath(providerPath);
  redirect(`${providerPath}?actualizado=foto#portafolio`);
}

export async function setProviderPhotoCoverAction(formData: FormData) {
  const session = await ownProvider();
  const id = uuid.safeParse(formString(formData, "photo_id"));
  if (!id.success) redirect(`${providerPath}?error=photo#portafolio`);
  const { data: photo } = await session.supabase.from("provider_photos").select("id, is_cover").eq("id", id.data).eq("provider_id", session.provider.id).maybeSingle();
  if (!photo) redirect(`${providerPath}?error=photo#portafolio`);
  const { data: previousCover } = await session.supabase.from("provider_photos").select("id").eq("provider_id", session.provider.id).eq("is_cover", true).limit(1).maybeSingle();
  const { error: selectedError } = await session.supabase.from("provider_photos").update({ is_cover: true }).eq("id", photo.id).eq("provider_id", session.provider.id);
  if (selectedError) redirect(`${providerPath}?error=photo#portafolio`);
  const { error } = await session.supabase.from("provider_photos").update({ is_cover: false }).eq("provider_id", session.provider.id).neq("id", photo.id);
  if (error) {
    if (previousCover && previousCover.id !== photo.id) await session.supabase.from("provider_photos").update({ is_cover: false }).eq("id", photo.id).eq("provider_id", session.provider.id);
    redirect(`${providerPath}?error=photo#portafolio`);
  }
  revalidatePath(providerPath);
  redirect(`${providerPath}?actualizado=foto#portafolio`);
}

export async function addProviderServiceAction(formData: FormData) {
  const session = await ownProvider();
  const parsed = z.object({
    title: z.string().trim().min(2).max(120), description: z.string().trim().max(800),
    pricing_type: z.enum(["from_price", "on_site_quote", "monthly_plan"]),
    reference_price: z.preprocess((value) => value === null || value === "" ? null : Number(value), z.number().int().min(0).max(100_000_000).nullable()),
  }).safeParse({
    title: formString(formData, "title"), description: formString(formData, "description"),
    pricing_type: formString(formData, "pricing_type"),
    reference_price: formString(formData, "reference_price") ? Number(formString(formData, "reference_price")) : null,
  });
  if (!parsed.success) redirect(`${providerPath}?error=service#servicios`);
  const { error } = await session.supabase.from("provider_services").insert({
    provider_id: session.provider.id, title: parsed.data.title, description: parsed.data.description || null,
    pricing_type: parsed.data.pricing_type, reference_price: parsed.data.reference_price,
  });
  if (error) redirect(`${providerPath}?error=service#servicios`);
  revalidatePath(providerPath);
  redirect(`${providerPath}?actualizado=servicio#servicios`);
}

export async function deleteProviderServiceAction(formData: FormData) {
  const session = await ownProvider();
  const id = uuid.safeParse(formString(formData, "service_id"));
  if (!id.success) redirect(`${providerPath}?error=service#servicios`);
  const { error } = await session.supabase.from("provider_services").delete().eq("id", id.data).eq("provider_id", session.provider.id);
  if (error) redirect(`${providerPath}?error=service#servicios`);
  revalidatePath(providerPath);
  redirect(`${providerPath}?actualizado=servicio#servicios`);
}

export async function updateProviderServiceAction(formData: FormData) {
  const session = await ownProvider();
  const parsed = z.object({
    id: uuid, title: z.string().trim().min(2).max(120), description: z.string().trim().max(800),
    pricing_type: z.enum(["from_price", "on_site_quote", "monthly_plan"]),
    reference_price: z.preprocess((value) => value === null || value === "" ? null : Number(value), z.number().int().min(0).max(100_000_000).nullable()),
  }).safeParse({ id: formString(formData, "service_id"), title: formString(formData, "title"), description: formString(formData, "description"), pricing_type: formString(formData, "pricing_type"), reference_price: formString(formData, "reference_price") });
  if (!parsed.success) redirect(`${providerPath}?error=service#servicios`);
  const { error } = await session.supabase.from("provider_services").update({ title: parsed.data.title, description: parsed.data.description || null, pricing_type: parsed.data.pricing_type, reference_price: parsed.data.reference_price }).eq("id", parsed.data.id).eq("provider_id", session.provider.id);
  if (error) redirect(`${providerPath}?error=service#servicios`);
  revalidatePath(providerPath);
  redirect(`${providerPath}?actualizado=servicio#servicios`);
}

export async function updateQuoteStatusAction(formData: FormData) {
  const session = await ownProvider();
  const parsed = z.object({ id: uuid, status: z.enum(["new", "in_progress", "answered", "closed"]) }).safeParse({ id: formString(formData, "quote_id"), status: formString(formData, "status") });
  if (!parsed.success) redirect(`${providerPath}?error=quote#cotizaciones`);
  const { data: quote } = await session.supabase.from("b2b_quotes").select("requester_email").eq("id", parsed.data.id).eq("provider_id", session.provider.id).maybeSingle();
  const { error } = await session.supabase.from("b2b_quotes").update({ status: parsed.data.status, updated_at: new Date().toISOString() }).eq("id", parsed.data.id).eq("provider_id", session.provider.id);
  if (error) redirect(`${providerPath}?error=quote#cotizaciones`);
  if (quote?.requester_email) await sendQuoteUpdate(quote.requester_email, session.provider.business_name, parsed.data.status);
  revalidatePath(providerPath);
  redirect(`${providerPath}?actualizado=cotizacion#cotizaciones`);
}

export async function replyToReviewAction(formData: FormData) {
  const session = await ownProvider();
  const parsed = z.object({ id: uuid, provider_reply: z.string().trim().min(2).max(1200) }).safeParse({ id: formString(formData, "review_id"), provider_reply: formString(formData, "provider_reply") });
  if (!parsed.success) redirect(`${providerPath}?error=review#resenas`);
  const { data: review } = await session.supabase.from("reviews").select("author_id").eq("id", parsed.data.id).eq("provider_id", session.provider.id).maybeSingle();
  const { error } = await session.supabase.from("reviews").update({ provider_reply: parsed.data.provider_reply }).eq("id", parsed.data.id).eq("provider_id", session.provider.id);
  if (error) redirect(`${providerPath}?error=review#resenas`);
  if (review) { try { const admin = createAdminClient(); const { data: author } = await admin.from("profiles").select("email").eq("id", review.author_id).maybeSingle(); if (author?.email) await sendReviewReply(author.email, session.provider.business_name); } catch { /* correo opcional */ } }
  revalidatePath(providerPath);
  redirect(`${providerPath}?actualizado=resena#resenas`);
}

export async function moderateProviderAction(formData: FormData) {
  const session = await requireAdmin("/admin/moderacion");
  const parsed = z.object({ id: uuid, decision: z.enum(["approve", "reject", "suspend"]), admin_notes: z.string().trim().max(1000) }).safeParse({ id: formString(formData, "provider_id"), decision: formString(formData, "decision"), admin_notes: formString(formData, "admin_notes") });
  if (!parsed.success) redirect("/admin/moderacion?error=validation");
  const values = parsed.data.decision === "approve"
    ? { is_verified: true, verification_status: "approved", is_active: true }
    : parsed.data.decision === "suspend"
      ? { is_verified: false, verification_status: "suspended", is_active: false }
      : { is_verified: false, verification_status: "rejected", is_active: false };
  let adminClient: ReturnType<typeof createAdminClient>;
  try { adminClient = createAdminClient(); } catch { redirect("/admin/moderacion?error=service"); }
  const { error } = await adminClient.from("providers").update({ ...values, admin_notes: parsed.data.admin_notes || null, updated_at: new Date().toISOString() }).eq("id", parsed.data.id);
  if (error) redirect("/admin/moderacion?error=save");
  const { data: provider } = await adminClient.from("providers").select("business_name, owner_id").eq("id", parsed.data.id).maybeSingle();
  if (provider && parsed.data.decision !== "suspend") {
    const { data: owner } = await adminClient.from("profiles").select("email").eq("id", provider.owner_id).maybeSingle();
    if (owner?.email) await sendVerificationNotice(owner.email, provider.business_name, parsed.data.decision === "approve");
  }
  if (!await recordAdminAction(session, parsed.data.decision, "provider", parsed.data.id)) redirect("/admin/moderacion?error=audit");
  revalidatePath("/admin"); revalidatePath("/admin/moderacion"); revalidatePath("/");
  redirect("/admin/moderacion?actualizado=1");
}

export async function moderateReviewAction(formData: FormData) {
  const session = await requireAdmin("/admin/moderacion");
  const parsed = z.object({ id: uuid, visible: z.enum(["true", "false"]) }).safeParse({ id: formString(formData, "review_id"), visible: formString(formData, "visible") });
  if (!parsed.success) redirect("/admin/moderacion?error=validation");
  const visible = parsed.data.visible === "true";
  let adminClient: ReturnType<typeof createAdminClient>;
  try { adminClient = createAdminClient(); } catch { redirect("/admin/moderacion?error=service"); }
  const { error } = await adminClient.from("reviews").update({ is_visible: visible }).eq("id", parsed.data.id);
  if (error) redirect("/admin/moderacion?error=save");
  if (!await recordAdminAction(session, visible ? "show" : "hide", "review", parsed.data.id)) redirect("/admin/moderacion?error=audit");
  revalidatePath("/admin/moderacion"); revalidatePath("/");
  redirect("/admin/moderacion?actualizado=1");
}

export async function approveLaunchActivationAction(formData: FormData) {
  const session = await requireAdmin("/admin");
  const requestId = uuid.safeParse(formString(formData, "request_id"));
  if (!requestId.success) redirect("/admin?launch_payment=invalid");
  let adminClient: ReturnType<typeof createAdminClient>;
  try { adminClient = createAdminClient(); } catch { redirect("/admin?launch_payment=service"); }
  const { data: activated, error } = await adminClient.rpc("approve_launch_activation", { p_request_id: requestId.data });
  if (error || !activated) redirect("/admin?launch_payment=error");
  if (!await recordAdminAction(session, "approve", "subscription_payment", requestId.data)) redirect("/admin?launch_payment=audit");
  revalidatePath("/admin"); revalidatePath("/panel"); revalidatePath("/panel/planes");
  redirect("/admin?launch_payment=approved");
}

const locationSchema = z.object({ id: z.string().uuid().optional(), name: z.string().trim().min(2).max(100), zone: z.string().trim().min(2).max(100), sort_order: z.coerce.number().int().min(0).max(10000), is_active: z.boolean() });
const categorySchema = z.object({ id: z.string().uuid().optional(), name: z.string().trim().min(2).max(100), description: z.string().trim().max(500), icon_name: z.string().trim().min(1).max(40), subcategories: z.string().max(1000), sort_order: z.coerce.number().int().min(0).max(10000), is_active: z.boolean() });

export async function saveLocationAction(formData: FormData) {
  const session = await requireAdmin("/admin/ubicaciones");
  const idText = formString(formData, "id");
  const parsed = locationSchema.safeParse({ id: idText || undefined, name: formString(formData, "name"), zone: formString(formData, "zone"), sort_order: formString(formData, "sort_order"), is_active: formData.get("is_active") === "on" });
  if (!parsed.success) redirect("/admin/ubicaciones?error=validation");
  const values = { name: parsed.data.name, slug: slugify(parsed.data.name), zone: parsed.data.zone, sort_order: parsed.data.sort_order, is_active: parsed.data.is_active };
  const result = parsed.data.id
    ? await session.supabase.from("locations").update(values).eq("id", parsed.data.id)
    : await session.supabase.from("locations").insert(values);
  if (result.error) redirect("/admin/ubicaciones?error=save");
  const entityId = parsed.data.id ?? parsed.data.name;
  if (!await recordAdminAction(session, parsed.data.id ? "update" : "create", "location", entityId, { name: parsed.data.name })) redirect("/admin/ubicaciones?error=audit");
  revalidatePath("/admin/ubicaciones"); revalidatePath("/");
  redirect("/admin/ubicaciones?actualizado=1");
}

export async function saveCategoryAction(formData: FormData) {
  const session = await requireAdmin("/admin/categorias");
  const idText = formString(formData, "id");
  const parsed = categorySchema.safeParse({ id: idText || undefined, name: formString(formData, "name"), description: formString(formData, "description"), icon_name: formString(formData, "icon_name") || "Briefcase", subcategories: formString(formData, "subcategories"), sort_order: formString(formData, "sort_order"), is_active: formData.get("is_active") === "on" });
  if (!parsed.success) redirect("/admin/categorias?error=validation");
  const values = { name: parsed.data.name, slug: slugify(parsed.data.name), description: parsed.data.description || null, icon_name: parsed.data.icon_name, subcategories: parsed.data.subcategories.split(/\r?\n/).map((item) => item.trim()).filter(Boolean), sort_order: parsed.data.sort_order, is_active: parsed.data.is_active };
  const result = parsed.data.id
    ? await session.supabase.from("categories").update(values).eq("id", parsed.data.id)
    : await session.supabase.from("categories").insert(values);
  if (result.error) redirect("/admin/categorias?error=save");
  if (!await recordAdminAction(session, parsed.data.id ? "update" : "create", "category", parsed.data.id ?? parsed.data.name, { name: parsed.data.name })) redirect("/admin/categorias?error=audit");
  revalidatePath("/admin/categorias"); revalidatePath("/");
  redirect("/admin/categorias?actualizado=1");
}
