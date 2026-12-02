#!/usr/bin/env node
import { createHash } from "node:crypto";
import envPkg from "@next/env";
import { createClient } from "@supabase/supabase-js";

const { loadEnvConfig } = envPkg;
loadEnvConfig(process.cwd());
const flags = new Set(process.argv.slice(2));
if (flags.has("--apply") && flags.has("--cleanup")) throw new Error("Usa solo --apply o --cleanup.");

const clean = (value) => value?.trim().replace(/^['"]|['"]$/g, "");
const url = clean(process.env.NEXT_PUBLIC_SUPABASE_URL);
const publicKey = clean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) || clean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const serviceKey = clean(process.env.SUPABASE_SERVICE_ROLE_KEY);
if (!url || !publicKey || !serviceKey) throw new Error("Faltan variables de Supabase en .env.local/.env.");

const publicDb = createClient(url, publicKey, { auth: { autoRefreshToken: false, persistSession: false } });
const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
const marker = "[QA-SEED]";
const emailRx = /^qa-seed-[a-z0-9-]+-[1-5]@example\.invalid$/i;
const passwordFor = (email) => createHash("sha256").update("rancoconecta-qa-seed-v1:" + email).digest("base64url") + "RcoQA1!";

async function listUsers() {
  const all = [];
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    all.push(...data.users);
    if (data.users.length < 1000) return all;
  }
}

const users = await listUsers();
if (flags.has("--cleanup")) {
  const qaUsers = users.filter((user) => emailRx.test(user.email ?? ""));
  for (const user of qaUsers) {
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw error;
  }
  console.log("Eliminadas " + qaUsers.length + " cuentas QA; sus fichas, fotos y reseñas se borran por cascada.");
  process.exit(0);
}

const [categoryResult, locationResult] = await Promise.all([
  publicDb.from("categories").select("id,name,slug").eq("is_active", true).order("sort_order"),
  publicDb.from("locations").select("id,name,slug").eq("is_active", true).order("sort_order"),
]);
if (categoryResult.error || locationResult.error) throw new Error(categoryResult.error?.message || locationResult.error?.message);
const categories = categoryResult.data ?? [];
const locations = locationResult.data ?? [];
if (!categories.length || !locations.length) throw new Error("No hay categorías o localidades activas.");
console.log("Proyecto " + new URL(url).host + ": " + categories.length + " categorías, " + locations.length + " ubicaciones; " + categories.length * 5 + " fichas objetivo.");
console.log("Las fichas quedan marcadas internamente con " + marker + "; 4 aprobadas y 1 pendiente por categoría.");

if (!flags.has("--apply")) {
  console.log("Previsualización; ejecuta node seed-qa-providers.mjs --apply para actualizar o --cleanup para eliminar los datos QA.");
  process.exit(0);
}

const byEmail = new Map(users.map((user) => [user.email?.toLowerCase(), user]));
let providersSaved = 0;
let newUsers = 0;
let photosSaved = 0;
let reviewsAdded = 0;
const qaUsers = [];

const photoIdsByCategory = {
  "construccion-obras": ["1504307651254-35680f356dfd", "1500382017468-9049fed747ef", "1501785888041-af3ef285b470"],
  "electricidad-climatizacion": ["1621905251918-48416bd8575a", "1504307651254-35680f356dfd", "1500530855697-b586d89ba3ee"],
  "gasfiteria-agua": ["1607472586893-edb57bdc0e39", "1621905251918-48416bd8575a", "1501785888041-af3ef285b470"],
  "turismo-gastronomia": ["1510798831971-661eb04b3739", "1500530855697-b586d89ba3ee", "1470770841072-f978cf4d019e"],
  "agro-forestal": ["1500382017468-9049fed747ef", "1500530855697-b586d89ba3ee", "1470770841072-f978cf4d019e"],
  "tecnologia-seguridad": ["1518770660439-4636190af475", "1454165804606-c3d57bc86b40", "1500530855697-b586d89ba3ee"],
  "transporte-logistica": ["1519003722824-194d4455a60c", "1500382017468-9049fed747ef", "1501785888041-af3ef285b470"],
  "servicios-profesionales": ["1454165804606-c3d57bc86b40", "1518770660439-4636190af475", "1500530855697-b586d89ba3ee"],
};
const businessNames = {
  "construccion-obras": ["Constructora Ranco Sur", "Obras y Maderas Futrono", "Maestranza de Llifén", "Construcciones Calcurrupe", "Terminaciones Lago Ranco"],
  "electricidad-climatizacion": ["Electricidad Futrono Pro", "Voltaje Sur Servicios", "Clima Ranco Instalaciones", "Energía y Redes del Lago", "Mantención Eléctrica Llifén"],
  "gasfiteria-agua": ["Agua Clara Ranco", "Gasfitería Futrono", "Servicios Sanitarios del Lago", "Soluciones de Agua Llifén", "Termas y Cañerías Ranco"],
  "turismo-gastronomia": ["Cabañas Mirador de Llifén", "Sabores del Lago Ranco", "Refugio Calcurrupe", "Hostería Bahía Coique", "Aventura Cuenca Sur"],
  "agro-forestal": ["Agroservicios Futrono", "Vivero Raíces del Ranco", "Maquinaria Rural Llifén", "Bosques y Praderas Sur", "Campo Vivo Lago Ranco"],
  "tecnologia-seguridad": ["Redes Ranco Conectado", "Soporte Digital Futrono", "Seguridad Lago Ranco", "Tecnología Sur Austral", "Cámaras y Redes Llifén"],
  "transporte-logistica": ["Transportes Cuenca Sur", "Fletes Futrono", "Logística Lago Ranco", "Traslados Bahía Coique", "Carga y Ruta Llifén"],
  "servicios-profesionales": ["Consultora Ranco B2B", "Contabilidad Futrono", "Gestión Empresarial del Lago", "Asesorías Cuenca Sur", "Prevención y Gestión Llifén"],
};
const descriptions = {
  "construccion-obras": "Construcción, ampliaciones y terminaciones con coordinación en terreno para hogares, cabañas y empresas de la cuenca.",
  "electricidad-climatizacion": "Instalaciones eléctricas, climatización y mantenciones con atención planificada en la zona del Lago Ranco.",
  "gasfiteria-agua": "Detección de filtraciones, instalaciones sanitarias y soluciones de agua para viviendas y negocios locales.",
  "turismo-gastronomia": "Una propuesta local para descansar, descubrir sabores y disfrutar los paisajes de la cuenca del Lago Ranco.",
  "agro-forestal": "Apoyo a predios, cultivos y bosques con servicios y maquinaria adaptados a las necesidades rurales de la zona.",
  "tecnologia-seguridad": "Instalación y soporte de redes, conectividad y sistemas de seguridad para hogares y empresas.",
  "transporte-logistica": "Traslados, fletes y coordinación de carga entre localidades y sectores de la cuenca.",
  "servicios-profesionales": "Asesoría profesional para ordenar procesos, cumplir obligaciones y acompañar el crecimiento de empresas locales.",
};
const imageUrl = (id, index) => "https://images.unsplash.com/photo-" + id + "?auto=format&fit=crop&w=" + (index === 0 ? "1400" : "1000") + "&q=82";
const reviewTexts = [
  "Coordinamos el trabajo con claridad y se cumplió lo acordado. Buena disposición para resolver los detalles.",
  "Nos atendieron a tiempo y explicaron las alternativas antes de comenzar. Volveríamos a contactarlos.",
  "Servicio amable y ordenado. La coordinación en nuestra localidad fue sencilla.",
  "Quedamos conformes con el resultado y la comunicación durante todo el proceso.",
];

for (const [categoryIndex, category] of categories.entries()) {
  for (let i = 0; i < 5; i++) {
    const n = i + 1;
    const location = locations[(categoryIndex * 3 + i) % locations.length];
    const email = ("qa-seed-" + category.slug + "-" + n + "@example.invalid").toLowerCase();
    let user = byEmail.get(email);
    if (!user) {
      const { data, error } = await admin.auth.admin.createUser({
        email, password: passwordFor(email), email_confirm: true,
        user_metadata: { full_name: "Proveedor de pruebas " + n + " " + location.name },
      });
      if (error) throw new Error("Crear cuenta QA: " + error.message);
      user = data.user;
      byEmail.set(email, user);
      newUsers++;
    }
    qaUsers.push(user);

    const { error: signInError } = await publicDb.auth.signInWithPassword({ email, password: passwordFor(email) });
    if (signInError) throw new Error("Iniciar cuenta QA: " + signInError.message);
    const approved = i < 4;
    const row = {
      owner_id: user.id,
      business_name: businessNames[category.slug]?.[i] ?? ("Servicios " + category.name + " " + location.name),
      slug: "qa-seed-" + category.slug + "-" + location.slug + "-" + n,
      category_id: category.id,
      main_location_id: location.id,
      coverage_location_ids: locations.filter((item) => item.id !== location.id).slice(0, 3).map((item) => item.id),
      description: descriptions[category.slug] ?? ("Servicios de " + category.name + " en " + location.name + " y sectores cercanos."),
      years_experience: n + 2,
      phone_whatsapp: "+569" + String(90000000 + categoryIndex * 100 + n).slice(-8),
      emits_invoice: n % 2 === 0,
      is_verified: approved,
      verification_status: approved ? "approved" : "pending",
      admin_notes: marker + " · ficha sintética para evaluación visual",
      plan_tier: "free",
      is_active: approved,
      profile_completion: 100,
    };
    const { data: existing, error: lookupError } = await publicDb.from("providers").select("id").eq("owner_id", user.id).maybeSingle();
    if (lookupError) throw lookupError;
    let providerId;
    if (existing) {
      const { error } = await publicDb.from("providers").update(row).eq("id", existing.id);
      if (error) throw new Error("Actualizar ficha QA: " + error.message + ". Si el permiso UPDATE está restringido en este proyecto, ejecuta supabase/seed_qa_visual.sql desde Supabase SQL Editor y vuelve a usar --apply cuando los permisos estén habilitados.");
      providerId = existing.id;
    } else {
      const { data, error } = await publicDb.from("providers").insert(row).select("id").single();
      if (error) throw new Error("Crear ficha QA: " + error.message);
      providerId = data.id;
    }
    providersSaved++;

    const { error: deletePhotoError } = await publicDb.from("provider_photos").delete().eq("provider_id", providerId);
    if (deletePhotoError) throw new Error("Reemplazar galería QA: " + deletePhotoError.message + ". Para actualizar registros existentes usa supabase/seed_qa_visual.sql desde Supabase SQL Editor.");
    const photoIds = photoIdsByCategory[category.slug] ?? photoIdsByCategory["turismo-gastronomia"];
    const photoRows = photoIds.map((photoId, photoIndex) => ({
      provider_id: providerId,
      storage_path: imageUrl(photoId, photoIndex),
      caption: photoIndex === 0 ? "Imagen de portada · " + row.business_name : ["Trabajo y atención en terreno", "Servicios en la cuenca del Ranco"][photoIndex - 1],
      is_cover: photoIndex === 0,
      sort_order: photoIndex,
    }));
    const { error: photoError } = await publicDb.from("provider_photos").insert(photoRows);
    if (photoError) throw new Error("Guardar galería QA: " + photoError.message);
    photosSaved += photoRows.length;
  }
}

const qaIds = new Set(qaUsers.map((user) => user.id));
const providerRows = [];
for (const owner of qaUsers) {
  const { error: ownerSessionError } = await publicDb.auth.signInWithPassword({ email: owner.email, password: passwordFor(owner.email) });
  if (ownerSessionError) throw new Error("Iniciar dueño QA: " + ownerSessionError.message);
  const { data, error } = await publicDb.from("providers").select("id,owner_id,slug").eq("owner_id", owner.id).maybeSingle();
  if (error) throw error;
  if (data?.slug.startsWith("qa-seed-")) providerRows.push(data);
}
const providerResult = { data: providerRows };
const providerIds = providerRows.map((provider) => provider.id);
const existingReviewsResult = providerIds.length
  ? await publicDb.from("reviews").select("provider_id,author_id").in("provider_id", providerIds).eq("is_visible", true)
  : { data: [], error: null };
if (existingReviewsResult.error) throw existingReviewsResult.error;
const existingQaReviewAuthors = new Map();
for (const review of existingReviewsResult.data ?? []) {
  if (!qaIds.has(review.author_id)) continue;
  const authors = existingQaReviewAuthors.get(review.provider_id) ?? new Set();
  authors.add(review.author_id);
  existingQaReviewAuthors.set(review.provider_id, authors);
}

let reviewProviderIndex = 0;
for (const provider of providerResult.data ?? []) {
  const owner = qaUsers.find((user) => user.id === provider.owner_id);
  if (!owner) continue;
  const ordinal = reviewProviderIndex++;
  const targetCount = 1 + (ordinal % 4);
  const existingAuthors = existingQaReviewAuthors.get(provider.id) ?? new Set();
  const candidates = qaUsers.filter((user) => user.id !== provider.owner_id && !existingAuthors.has(user.id));
  const remaining = targetCount - existingAuthors.size;
  if (remaining <= 0) continue;
  if (candidates.length < remaining) throw new Error("No hay cuentas QA suficientes para las reseñas.");
  const count = targetCount;
  const ratingSets = count === 1 ? [5] : count === 2 ? [5, 4] : count === 3 ? [5, 4, 4] : ordinal % 2 ? [5, 4, 4, 4] : [5, 5, 4, 4];
  const authors = candidates.slice(0, remaining);

  for (let index = 0; index < authors.length; index++) {
    const reviewer = authors[index];
    const { error: authError } = await publicDb.auth.signInWithPassword({
      email: reviewer.email,
      password: passwordFor(reviewer.email),
    });
    if (authError) throw new Error("Iniciar cliente QA: " + authError.message);
    const overall = ratingSets[existingAuthors.size + index] ?? 5;
    const rating = {
      provider_id: provider.id,
      author_id: reviewer.id,
      is_b2b_company: (ordinal + index) % 2 === 0,
      service_hired: ["Instalación y mantención", "Alojamiento y atención", "Asesoría local", "Trabajo en terreno"][(ordinal + index) % 4],
      rating_overall: overall,
      rating_quality: Math.min(5, overall + (index % 2)),
      rating_punctuality: overall,
      rating_communication: Math.min(5, overall + ((ordinal + index) % 2)),
      rating_value: Math.max(1, overall - (index % 2)),
      comment: reviewTexts[(ordinal + index) % reviewTexts.length],
      is_visible: true,
      created_at: new Date(Date.now() - (ordinal * 2 + index + 3) * 86400000).toISOString(),
    };
    const { error } = await publicDb.from("reviews").insert(rating);
    if (error) throw new Error("Crear reseña QA: " + error.message);
    reviewsAdded++;
  }
}

console.log("Seed visual actualizado: " + providersSaved + " fichas, " + photosSaved + " fotos y " + reviewsAdded + " reseñas nuevas.");
console.log("La galería se reemplaza en cada ejecución y las reseñas existentes se detectan para evitar duplicados.");
console.log("Limpieza: node seed-qa-providers.mjs --cleanup");
