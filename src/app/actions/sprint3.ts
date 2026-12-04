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
const providerPath = "/panel/ficha";
const providerServicesPath = "/panel/servicios";
const providerQuotesPath = "/panel/cotizaciones";
const providerReviewsPath = "/panel/resenas";

function slugify(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 70);
}

async function ownProvider(nextPath = providerPath) {
  const session = await requireUser(nextPath);
  const { data: provider } = await session.supabase.from("providers").select("id, owner_id, business_name, slug").eq("owner_id", session.user.id).maybeSingle();
  if (!provider) redirect("/registro-proveedor");
  return { ...session, provider };
}

function portfolioPathFromPublicUrl(url: string | null) {
  if (!url) return null;
  const marker = "/storage/v1/object/public/portfolio/";
  const markerIndex = url.indexOf(marker);
  if (markerIndex < 0) return null;
  try { return decodeURIComponent(url.slice(markerIndex + marker.length).split("?")[0]); } catch { return null; }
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

  const { data: providers, error: providerError } = await supabase.from("providers").select("*").eq("owner_id", user.id);
  if (providerError) redirect(`${profilePath}?error=delete`);
  const providerIds = (providers ?? []).map((provider) => provider.id);
  if (providerIds.length) {
    const { data: photos, error: photoError } = await supabase.from("provider_photos").select("storage_path").in("provider_id", providerIds);
    if (photoError) redirect(`${profilePath}?error=delete`);
    const paths = [
      ...(photos ?? []).map((photo) => photo.storage_path),
      ...providers.map((provider) => portfolioPathFromPublicUrl(provider.avatar_url ?? null)).filter((path): path is string => Boolean(path)),
    ];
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
  revalidatePath("/panel");
  revalidatePath(`/proveedor/${session.provider.slug}`);
  redirect(`${providerPath}?actualizado=ficha#ficha`);
}

export async function uploadProviderAvatarAction(formData: FormData) {
  const session = await ownProvider();
  const { data: currentProvider, error: providerError } = await session.supabase.from("providers").select("*").eq("id", session.provider.id).eq("owner_id", session.user.id).maybeSingle();
  if (providerError || !currentProvider) redirect(`${providerPath}?error=avatar#identidad`);
  const file = formData.get("avatar");
  if (!(file instanceof File) || file.size <= 0 || file.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    redirect(`${providerPath}?error=avatar#identidad`);
  }

  const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
  const objectPath = `${session.user.id}/${session.provider.id}/avatar-${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await session.supabase.storage.from("portfolio").upload(objectPath, file, { contentType: file.type, upsert: false });
  if (uploadError) redirect(`${providerPath}?error=avatar#identidad`);

  const { data: publicData } = session.supabase.storage.from("portfolio").getPublicUrl(objectPath);
  const { error: updateError } = await session.supabase.from("providers").update({ avatar_url: publicData.publicUrl, updated_at: new Date().toISOString() }).eq("id", session.provider.id).eq("owner_id", session.user.id);
  if (updateError) {
    await session.supabase.storage.from("portfolio").remove([objectPath]);
    redirect(`${providerPath}?error=avatar#identidad`);
  }

  const previousPath = portfolioPathFromPublicUrl(currentProvider.avatar_url ?? null);
  if (previousPath && previousPath !== objectPath) await session.supabase.storage.from("portfolio").remove([previousPath]);
  revalidatePath(providerPath);
  revalidatePath(`/proveedor/${session.provider.slug}`);
  redirect(`${providerPath}?actualizado=avatar#identidad`);
}

export async function removeProviderAvatarAction() {
  const session = await ownProvider();
  const { data: currentProvider, error: providerError } = await session.supabase.from("providers").select("*").eq("id", session.provider.id).eq("owner_id", session.user.id).maybeSingle();
  if (providerError || !currentProvider) redirect(`${providerPath}?error=avatar#identidad`);
  const { error } = await session.supabase.from("providers").update({ avatar_url: null, updated_at: new Date().toISOString() }).eq("id", session.provider.id).eq("owner_id", session.user.id);
  if (error) redirect(`${providerPath}?error=avatar#identidad`);

  const objectPath = portfolioPathFromPublicUrl(currentProvider.avatar_url ?? null);
  if (objectPath) await session.supabase.storage.from("portfolio").remove([objectPath]);
  revalidatePath(providerPath);
  revalidatePath(`/proveedor/${session.provider.slug}`);
  redirect(`${providerPath}?actualizado=avatar_quitado#identidad`);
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
  revalidatePath("/panel");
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
  revalidatePath("/panel");
  revalidatePath(`/proveedor/${session.provider.slug}`);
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
  revalidatePath("/panel");
  revalidatePath(`/proveedor/${session.provider.slug}`);
  redirect(`${providerPath}?actualizado=foto#portafolio`);
}

export async function addProviderServiceAction(formData: FormData) {
  const session = await ownProvider(providerServicesPath);
  const parsed = z.object({
    title: z.string().trim().min(2).max(120), description: z.string().trim().max(800),
    pricing_type: z.enum(["from_price", "on_site_quote", "monthly_plan"]),
    reference_price: z.preprocess((value) => value === null || value === "" ? null : Number(value), z.number().int().min(0).max(100_000_000).nullable()),
  }).safeParse({
    title: formString(formData, "title"), description: formString(formData, "description"),
    pricing_type: formString(formData, "pricing_type"),
    reference_price: formString(formData, "reference_price") ? Number(formString(formData, "reference_price")) : null,
  });
  if (!parsed.success) redirect(`${providerServicesPath}?error=service`);
  const { error } = await session.supabase.from("provider_services").insert({
    provider_id: session.provider.id, title: parsed.data.title, description: parsed.data.description || null,
    pricing_type: parsed.data.pricing_type, reference_price: parsed.data.reference_price,
  });
  if (error) redirect(`${providerServicesPath}?error=service`);
  revalidatePath(providerServicesPath);
  revalidatePath("/panel");
  revalidatePath(`/proveedor/${session.provider.slug}`);
  redirect(`${providerServicesPath}?actualizado=servicio`);
}

export async function deleteProviderServiceAction(formData: FormData) {
  const session = await ownProvider(providerServicesPath);
  const id = uuid.safeParse(formString(formData, "service_id"));
  if (!id.success) redirect(`${providerServicesPath}?error=service`);
  const { error } = await session.supabase.from("provider_services").delete().eq("id", id.data).eq("provider_id", session.provider.id);
  if (error) redirect(`${providerServicesPath}?error=service`);
  revalidatePath(providerServicesPath);
  revalidatePath("/panel");
  revalidatePath(`/proveedor/${session.provider.slug}`);
  redirect(`${providerServicesPath}?actualizado=servicio`);
}

export async function updateProviderServiceAction(formData: FormData) {
  const session = await ownProvider(providerServicesPath);
  const parsed = z.object({
    id: uuid, title: z.string().trim().min(2).max(120), description: z.string().trim().max(800),
    pricing_type: z.enum(["from_price", "on_site_quote", "monthly_plan"]),
    reference_price: z.preprocess((value) => value === null || value === "" ? null : Number(value), z.number().int().min(0).max(100_000_000).nullable()),
  }).safeParse({ id: formString(formData, "service_id"), title: formString(formData, "title"), description: formString(formData, "description"), pricing_type: formString(formData, "pricing_type"), reference_price: formString(formData, "reference_price") });
  if (!parsed.success) redirect(`${providerServicesPath}?error=service`);
  const { error } = await session.supabase.from("provider_services").update({ title: parsed.data.title, description: parsed.data.description || null, pricing_type: parsed.data.pricing_type, reference_price: parsed.data.reference_price }).eq("id", parsed.data.id).eq("provider_id", session.provider.id);
  if (error) redirect(`${providerServicesPath}?error=service`);
  revalidatePath(providerServicesPath);
  revalidatePath("/panel");
  revalidatePath(`/proveedor/${session.provider.slug}`);
  redirect(`${providerServicesPath}?actualizado=servicio`);
}

export async function updateQuoteStatusAction(formData: FormData) {
  const session = await ownProvider(providerQuotesPath);
  const parsed = z.object({ id: uuid, status: z.enum(["new", "in_progress", "answered", "closed"]), q: z.string().max(100).optional(), estado: z.enum(["", "new", "in_progress", "answered", "closed"]).optional(), pagina: z.string().regex(/^\d{1,6}$/).optional(), limite: z.enum(["10", "25", "50"]).optional() }).safeParse({ id: formString(formData, "quote_id"), status: formString(formData, "status"), q: formString(formData, "q") || undefined, estado: formString(formData, "estado"), pagina: formString(formData, "pagina") || undefined, limite: formString(formData, "limite") || undefined });
  if (!parsed.success) redirect(`${providerQuotesPath}?error=quote`);
  const { data: quote } = await session.supabase.from("b2b_quotes").select("requester_email").eq("id", parsed.data.id).eq("provider_id", session.provider.id).maybeSingle();
  const { error } = await session.supabase.from("b2b_quotes").update({ status: parsed.data.status, updated_at: new Date().toISOString() }).eq("id", parsed.data.id).eq("provider_id", session.provider.id);
  if (error) redirect(`${providerQuotesPath}?error=quote`);
  if (quote?.requester_email) await sendQuoteUpdate(quote.requester_email, session.provider.business_name, parsed.data.status);
  revalidatePath(providerQuotesPath);
  revalidatePath("/panel");
  const params = new URLSearchParams({ actualizado: "cotizacion" });
  if (parsed.data.q) params.set("q", parsed.data.q);
  if (parsed.data.estado) params.set("estado", parsed.data.estado);
  if (parsed.data.pagina) params.set("pagina", parsed.data.pagina);
  if (parsed.data.limite) params.set("limite", parsed.data.limite);
  redirect(`${providerQuotesPath}?${params.toString()}`);
}

export async function replyToReviewAction(formData: FormData) {
  const session = await ownProvider(providerReviewsPath);
  const parsed = z.object({ id: uuid, provider_reply: z.string().trim().min(2).max(1200), q: z.string().max(100).optional(), rating: z.enum(["", "1", "2", "3", "4", "5"]).optional(), orden: z.enum(["recientes", "antiguas"]).optional(), pagina: z.string().regex(/^\d{1,6}$/).optional(), limite: z.enum(["10", "25", "50"]).optional() }).safeParse({ id: formString(formData, "review_id"), provider_reply: formString(formData, "provider_reply"), q: formString(formData, "q") || undefined, rating: formString(formData, "rating"), orden: formString(formData, "orden") || undefined, pagina: formString(formData, "pagina") || undefined, limite: formString(formData, "limite") || undefined });
  if (!parsed.success) redirect(`${providerReviewsPath}?error=review`);
  const { data: review } = await session.supabase.from("reviews").select("author_id").eq("id", parsed.data.id).eq("provider_id", session.provider.id).maybeSingle();
  const { error } = await session.supabase.from("reviews").update({ provider_reply: parsed.data.provider_reply }).eq("id", parsed.data.id).eq("provider_id", session.provider.id);
  if (error) redirect(`${providerReviewsPath}?error=review`);
  if (review) { try { const admin = createAdminClient(); const { data: author } = await admin.from("profiles").select("email").eq("id", review.author_id).maybeSingle(); if (author?.email) await sendReviewReply(author.email, session.provider.business_name); } catch { /* correo opcional */ } }
  revalidatePath(providerReviewsPath);
  revalidatePath(`/proveedor/${session.provider.slug}`);
  const params = new URLSearchParams({ actualizado: "resena" });
  if (parsed.data.q) params.set("q", parsed.data.q);
  if (parsed.data.rating) params.set("rating", parsed.data.rating);
  if (parsed.data.orden) params.set("orden", parsed.data.orden);
  if (parsed.data.pagina) params.set("pagina", parsed.data.pagina);
  if (parsed.data.limite) params.set("limite", parsed.data.limite);
  redirect(`${providerReviewsPath}?${params.toString()}`);
}

export async function moderateProviderAction(formData: FormData) {
  const session = await requireAdmin("/admin/moderacion");
  const parsed = z.object({ id: uuid, decision: z.enum(["approve", "reject", "suspend"]), admin_notes: z.string().trim().max(1000), estado: z.enum(["pending", "approved", "rejected", "suspended"]).optional(), q: z.string().max(100).optional(), pagina: z.string().regex(/^\d{1,6}$/).optional(), categoria: uuid.optional(), ubicacion: uuid.optional(), orden: z.enum(["antiguas", "recientes"]).optional(), qa: z.enum(["incluir", "excluir"]).optional(), limite: z.enum(["10", "25", "50"]).optional() }).safeParse({ id: formString(formData, "provider_id"), decision: formString(formData, "decision"), admin_notes: formString(formData, "admin_notes"), estado: formString(formData, "estado") || undefined, q: formString(formData, "q") || undefined, pagina: formString(formData, "pagina") || undefined, categoria: formString(formData, "categoria") || undefined, ubicacion: formString(formData, "ubicacion") || undefined, orden: formString(formData, "orden") || undefined, qa: formString(formData, "qa") || undefined, limite: formString(formData, "limite") || undefined });
  if (!parsed.success) redirect("/admin/moderacion?error=validation");
  const { data: applied, error } = await session.supabase.rpc("admin_moderate_provider", { p_provider_id: parsed.data.id, p_decision: parsed.data.decision, p_admin_notes: parsed.data.admin_notes });
  if (error) redirect("/admin/moderacion?error=save");
  if (!applied) redirect("/admin/moderacion?error=provider");
  let adminClient: ReturnType<typeof createAdminClient> | null = null;
  try { adminClient = createAdminClient(); } catch { /* Email is optional; the decision and audit are already atomic. */ }
  const { data: provider } = adminClient ? await adminClient.from("providers").select("business_name, owner_id").eq("id", parsed.data.id).maybeSingle() : { data: null };
  if (provider && parsed.data.decision !== "suspend") {
    const { data: owner } = await adminClient!.from("profiles").select("email").eq("id", provider.owner_id).maybeSingle();
    if (owner?.email) {
      try { await sendVerificationNotice(owner.email, provider.business_name, parsed.data.decision === "approve"); }
      catch { /* Email delivery cannot roll back a completed moderation decision. */ }
    }
  }
  revalidatePath("/admin"); revalidatePath("/admin/moderacion"); revalidatePath("/");
  const params = new URLSearchParams();
  if (["pending", "approved", "rejected", "suspended"].includes(parsed.data.estado ?? "")) params.set("estado", parsed.data.estado!);
  if (parsed.data.q) params.set("q", parsed.data.q.slice(0, 100));
  if (parsed.data.pagina && /^\d+$/.test(parsed.data.pagina)) params.set("pagina", parsed.data.pagina);
  if (parsed.data.categoria) params.set("categoria", parsed.data.categoria);
  if (parsed.data.ubicacion) params.set("ubicacion", parsed.data.ubicacion);
  if (parsed.data.orden) params.set("orden", parsed.data.orden);
  if (parsed.data.qa) params.set("qa", parsed.data.qa);
  if (parsed.data.limite) params.set("limite", parsed.data.limite);
  params.set("actualizado", "1");
  redirect(`/admin/moderacion?${params.toString()}`);
}

export async function moderateReviewAction(formData: FormData) {
  const session = await requireAdmin("/admin/moderacion");
  const returnCandidate = formString(formData, "return_to");
  const returnTo = returnCandidate === "/admin/resenas" ? "/admin/resenas" : "/admin/moderacion";
  const parsed = z.object({ id: uuid, visible: z.enum(["true", "false"]), return_to: z.enum(["/admin/resenas", "/admin/moderacion"]).optional(), resena_q: z.string().max(120).optional(), resena_proveedor_q: z.string().max(100).optional(), resena_estado: z.enum(["", "visible", "hidden"]).optional(), resena_pagina: z.string().regex(/^\d{1,6}$/).optional(), resena_limite: z.enum(["10", "25", "50"]).optional(), resena_rating: z.enum(["", "1", "2", "3", "4", "5"]).optional(), resena_orden: z.enum(["recientes", "antiguas", "mayor_calificacion", "menor_calificacion"]).optional(), resena_proveedor: uuid.optional(), resena_qa: z.enum(["incluir", "excluir"]).optional(), estado: z.string().max(20).optional(), pagina: z.string().regex(/^\d{1,6}$/).optional(), q: z.string().max(100).optional() }).safeParse({ id: formString(formData, "review_id"), visible: formString(formData, "visible"), return_to: returnTo, resena_q: formString(formData, "resena_q") || undefined, resena_proveedor_q: formString(formData, "resena_proveedor_q") || undefined, resena_estado: formString(formData, "resena_estado"), resena_pagina: formString(formData, "resena_pagina") || undefined, resena_limite: formString(formData, "resena_limite") || undefined, resena_rating: formString(formData, "resena_rating"), resena_orden: formString(formData, "resena_orden") || undefined, resena_proveedor: formString(formData, "resena_proveedor") || undefined, resena_qa: formString(formData, "resena_qa") || undefined, estado: formString(formData, "estado") || undefined, pagina: formString(formData, "pagina") || undefined, q: formString(formData, "q") || undefined });
  if (!parsed.success) redirect(`${returnTo}?error=validation`);
  const visible = parsed.data.visible === "true";
  const { data: applied, error } = await session.supabase.rpc("admin_moderate_review", { p_review_id: parsed.data.id, p_visible: visible });
  if (error) redirect("/admin/moderacion?error=save");
  if (!applied) redirect("/admin/moderacion?error=review");
  revalidatePath("/admin/moderacion"); revalidatePath("/admin/resenas"); revalidatePath("/");
  const params = new URLSearchParams();
  if (returnTo === "/admin/resenas") {
    for (const [key, value] of Object.entries({ resena_q: parsed.data.resena_q, resena_proveedor_q: parsed.data.resena_proveedor_q, resena_estado: parsed.data.resena_estado || undefined, resena_pagina: parsed.data.resena_pagina, resena_limite: parsed.data.resena_limite, resena_rating: parsed.data.resena_rating || undefined, resena_orden: parsed.data.resena_orden, resena_proveedor: parsed.data.resena_proveedor, resena_qa: parsed.data.resena_qa })) if (value) params.set(key, value.slice(0, 120));
  } else {
    for (const [key, value] of Object.entries({ estado: parsed.data.estado, q: parsed.data.q, pagina: parsed.data.pagina, resena_q: parsed.data.resena_q, resena_estado: parsed.data.resena_estado, resena_pagina: parsed.data.resena_pagina })) {
      if (value && (key !== "pagina" && key !== "resena_pagina" || /^\d+$/.test(value))) params.set(key, value.slice(0, 100));
    }
  }
  params.set("actualizado", "1");
  redirect(`${returnTo}?${params.toString()}`);
}

export async function approveLaunchActivationAction(formData: FormData) {
  const session = await requireAdmin("/admin/membresias");
  const parsed = z.object({ request_id: uuid, pagina: z.string().regex(/^\d{1,6}$/).optional(), q: z.string().max(100).optional() }).safeParse({ request_id: formString(formData, "request_id"), pagina: formString(formData, "pagina") || undefined, q: formString(formData, "q") || undefined });
  if (!parsed.success) redirect("/admin/membresias?vista=solicitudes&error=validation");
  const { data: activated, error } = await session.supabase.rpc("admin_approve_launch_activation", { p_request_id: parsed.data.request_id });
  if (error || !activated) redirect("/admin/membresias?vista=solicitudes&error=provider");
  revalidatePath("/admin"); revalidatePath("/admin/membresias"); revalidatePath("/panel"); revalidatePath("/panel/planes");
  const params = new URLSearchParams({ vista: "solicitudes", actualizado: "1" });
  if (parsed.data.q) params.set("q", parsed.data.q);
  if (parsed.data.pagina) params.set("pagina", parsed.data.pagina);
  redirect(`/admin/membresias?${params.toString()}`);
}

const catalogContext = { q: z.string().max(100).optional(), estado: z.enum(["todos", "activas", "inactivas"]).optional(), pagina: z.string().regex(/^\d{1,6}$/).optional() };
const locationSchema = z.object({ ...catalogContext, id: z.string().uuid().optional(), name: z.string().trim().min(2).max(100), zone: z.string().trim().min(2).max(100), sort_order: z.coerce.number().int().min(0).max(10000), is_active: z.boolean() });
const categorySchema = z.object({ ...catalogContext, id: z.string().uuid().optional(), name: z.string().trim().min(2).max(100), description: z.string().trim().max(500), icon_name: z.string().trim().min(1).max(40), subcategories: z.string().max(1000), sort_order: z.coerce.number().int().min(0).max(10000), is_active: z.boolean() });

function catalogResultPath(path: string, values: { q?: string; estado?: string; pagina?: string }) {
  const params = new URLSearchParams();
  if (values.q) params.set("q", values.q);
  if (values.estado && values.estado !== "todos") params.set("estado", values.estado);
  if (values.pagina) params.set("pagina", values.pagina);
  params.set("actualizado", "1");
  return `${path}?${params.toString()}`;
}

export async function saveLocationAction(formData: FormData) {
  const session = await requireAdmin("/admin/ubicaciones");
  const idText = formString(formData, "id");
  const parsed = locationSchema.safeParse({ id: idText || undefined, name: formString(formData, "name"), zone: formString(formData, "zone"), sort_order: formString(formData, "sort_order"), is_active: formData.get("is_active") === "on", q: formString(formData, "q"), estado: formString(formData, "estado") || undefined, pagina: formString(formData, "pagina") || undefined });
  if (!parsed.success) redirect("/admin/ubicaciones?error=validation");
  const { data: saved, error } = await session.supabase.rpc("admin_save_location", { p_id: parsed.data.id ?? null, p_name: parsed.data.name, p_slug: slugify(parsed.data.name), p_zone: parsed.data.zone, p_sort_order: parsed.data.sort_order, p_is_active: parsed.data.is_active });
  if (error || !saved) redirect("/admin/ubicaciones?error=save");
  revalidatePath("/admin/ubicaciones"); revalidatePath("/");
  revalidatePath("/admin/auditoria");
  redirect(catalogResultPath("/admin/ubicaciones", parsed.data.id ? parsed.data : { estado: "todos", pagina: "1" }));
}

export async function saveCategoryAction(formData: FormData) {
  const session = await requireAdmin("/admin/categorias");
  const idText = formString(formData, "id");
  const parsed = categorySchema.safeParse({ id: idText || undefined, name: formString(formData, "name"), description: formString(formData, "description"), icon_name: formString(formData, "icon_name") || "Briefcase", subcategories: formString(formData, "subcategories"), sort_order: formString(formData, "sort_order"), is_active: formData.get("is_active") === "on", q: formString(formData, "q"), estado: formString(formData, "estado") || undefined, pagina: formString(formData, "pagina") || undefined });
  if (!parsed.success) redirect("/admin/categorias?error=validation");
  const { data: saved, error } = await session.supabase.rpc("admin_save_category", { p_id: parsed.data.id ?? null, p_name: parsed.data.name, p_slug: slugify(parsed.data.name), p_description: parsed.data.description, p_icon_name: parsed.data.icon_name, p_subcategories: parsed.data.subcategories.split(/\r?\n/).map((item) => item.trim()).filter(Boolean), p_sort_order: parsed.data.sort_order, p_is_active: parsed.data.is_active });
  if (error || !saved) redirect("/admin/categorias?error=save");
  revalidatePath("/admin/categorias"); revalidatePath("/");
  revalidatePath("/admin/auditoria");
  redirect(catalogResultPath("/admin/categorias", parsed.data.id ? parsed.data : { estado: "todos", pagina: "1" }));
}
