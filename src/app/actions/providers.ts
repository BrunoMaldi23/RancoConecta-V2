"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import { cleanEnvValue, getSupabasePublicEnv } from "@/lib/supabase/env";

export type FormActionState = { error?: string; message?: string };

const imageFile = z.custom<File>((value) => typeof value === "object" && value !== null && "arrayBuffer" in value && "type" in value);
function isValidRut(value: string) {
  const normalized = value.replace(/[.\s]/g, "").toUpperCase();
  const match = normalized.match(/^(\d{7,8})-?([\dK])$/);
  if (!match) return false;
  const digits = match[1].split("").reverse();
  const sum = digits.reduce((total, digit, index) => total + Number(digit) * (index % 6 + 2), 0);
  const remainder = 11 - sum % 11;
  const verifier = remainder === 11 ? "0" : remainder === 10 ? "K" : String(remainder);
  return verifier === match[2];
}
const providerSchema = z.object({
  business_name: z.string().trim().min(2, "Ingresa el nombre comercial.").max(120),
  category_id: z.string().uuid("Elige una categoría."),
  main_location_id: z.string().uuid("Elige una ubicación principal."),
  coverage_location_ids: z.array(z.string().uuid()).max(20),
  phone_whatsapp: z.string().trim().regex(/^\+?[0-9\s().-]{8,20}$/, "Ingresa un teléfono WhatsApp válido."),
  description: z.string().trim().min(20, "Cuéntanos al menos 20 caracteres sobre tu negocio.").max(2000),
  years_experience: z.coerce.number().int().min(0).max(80),
  rut_company: z.string().trim().max(20).optional().refine((value) => !value || isValidRut(value), "Ingresa un RUT válido."),
  emits_invoice: z.boolean(),
  photos: z.array(imageFile).max(5, "Puedes subir hasta 5 fotos."),
}).superRefine((data, context) => {
  for (const [index, file] of data.photos.entries()) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) context.addIssue({ code: "custom", path: ["photos", index], message: "Usa imágenes JPG, PNG o WebP." });
    if (file.size > 8 * 1024 * 1024) context.addIssue({ code: "custom", path: ["photos", index], message: "Cada foto debe pesar hasta 8 MB." });
  }
});

function slugify(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 70) || "proveedor";
}

async function rollbackRegistration(supabase: Awaited<ReturnType<typeof createClient>>, providerId: string, ownerId: string, paths: string[]) {
  if (paths.length) await supabase.storage.from("portfolio").remove(paths);
  const config = getSupabasePublicEnv();
  const serviceKey = cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (config && serviceKey) {
    const admin = createSupabaseClient<Database>(config.url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    await admin.from("providers").delete().eq("id", providerId).eq("owner_id", ownerId);
  } else {
    await supabase.from("providers").delete().eq("id", providerId).eq("owner_id", ownerId);
  }
}

export async function registerProviderAction(_previous: FormActionState, formData: FormData): Promise<FormActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Inicia sesión para registrar tu negocio." };
  const { data: existingProvider, error: existingProviderError } = await supabase.from("providers").select("id").eq("owner_id", user.id).limit(1).maybeSingle();
  if (existingProviderError) return { error: "No pudimos comprobar si ya tienes una ficha. Inténtalo de nuevo." };
  if (existingProvider) return { error: "Ya tienes una ficha de proveedor. Adminístrala desde Mi panel." };

  const rawPhotos = formData.getAll("photos").filter((item): item is File => item instanceof File && item.size > 0);
  const parsed = providerSchema.safeParse({
    business_name: formData.get("business_name"), category_id: formData.get("category_id"),
    main_location_id: formData.get("main_location_id"), coverage_location_ids: formData.getAll("coverage_location_ids").map(String),
    phone_whatsapp: formData.get("phone_whatsapp"), description: formData.get("description"),
    years_experience: formData.get("years_experience"), rut_company: String(formData.get("rut_company") ?? "").trim() || undefined,
    emits_invoice: formData.get("emits_invoice") === "on", photos: rawPhotos,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisa los datos del formulario." };

  const [categoryResult, locationResult] = await Promise.all([
    supabase.from("categories").select("id").eq("id", parsed.data.category_id).eq("is_active", true).maybeSingle(),
    supabase.from("locations").select("id").eq("id", parsed.data.main_location_id).eq("is_active", true).maybeSingle(),
  ]);
  if (!categoryResult.data || !locationResult.data) return { error: "La categoría o ubicación ya no está disponible." };
  if (parsed.data.coverage_location_ids.length) {
    const { data: coverage } = await supabase.from("locations").select("id").eq("is_active", true).in("id", parsed.data.coverage_location_ids);
    if (coverage?.length !== new Set(parsed.data.coverage_location_ids).size) return { error: "Revisa las zonas de cobertura seleccionadas." };
  }

  const providerId = crypto.randomUUID();
  const slug = `${slugify(parsed.data.business_name)}-${providerId.slice(0, 8)}`;
  const coverageIds = [...new Set([parsed.data.main_location_id, ...parsed.data.coverage_location_ids])];
  const { data: provider, error: providerError } = await supabase.from("providers").insert({
    id: providerId, owner_id: user.id, business_name: parsed.data.business_name, slug,
    category_id: parsed.data.category_id, main_location_id: parsed.data.main_location_id,
    coverage_location_ids: coverageIds, description: parsed.data.description,
    years_experience: parsed.data.years_experience, phone_whatsapp: parsed.data.phone_whatsapp,
    rut_company: parsed.data.rut_company || null, emits_invoice: parsed.data.emits_invoice,
  }).select("id, slug").single();
  if (providerError || !provider) {
    if (providerError?.code === "23505" && providerError.message.includes("providers_owner_id_uidx")) return { error: "Ya tienes una ficha de proveedor. Adminístrala desde Mi panel." };
    return { error: "No pudimos crear la ficha. Comprueba los datos e inténtalo de nuevo." };
  }

  const uploadedPaths: string[] = [];
  const photoRows: { provider_id: string; storage_path: string; is_cover: boolean; sort_order: number }[] = [];
  for (const [index, file] of parsed.data.photos.entries()) {
    const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
    const path = `${user.id}/${provider.id}/${crypto.randomUUID()}.${extension}`;
    const { error } = await supabase.storage.from("portfolio").upload(path, file, { contentType: file.type, upsert: false });
    if (error) {
      await rollbackRegistration(supabase, provider.id, user.id, uploadedPaths);
      return { error: "No pudimos subir las fotos. Revisa el formato y vuelve a intentar." };
    }
    uploadedPaths.push(path);
    photoRows.push({ provider_id: provider.id, storage_path: path, is_cover: index === 0, sort_order: index });
  }

  if (photoRows.length) {
    const { error } = await supabase.from("provider_photos").insert(photoRows);
    if (error) {
      await rollbackRegistration(supabase, provider.id, user.id, uploadedPaths);
      return { error: "No pudimos guardar la galería. Vuelve a intentar." };
    }
  }

  const { error: profileError } = await supabase.rpc("mark_profile_as_provider");
  if (profileError) {
    await rollbackRegistration(supabase, provider.id, user.id, uploadedPaths);
    return { error: "No pudimos actualizar tu perfil. Inténtalo de nuevo." };
  }

  // Newly created listings start as pending and are not publicly visible yet.
  // Send the owner to their workspace instead of a public URL that correctly returns 404.
  redirect("/panel?registro=creada");
}
