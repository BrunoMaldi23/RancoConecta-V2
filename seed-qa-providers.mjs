#!/usr/bin/env node
import { createHash } from "node:crypto";
import envPkg from "@next/env";
import { createClient } from "@supabase/supabase-js";
const { loadEnvConfig } = envPkg;
loadEnvConfig(process.cwd());
const flags = new Set(process.argv.slice(2));
if (flags.has("--apply") && flags.has("--cleanup")) throw new Error("Usa solo --apply o --cleanup.");
const clean = (v) => v?.trim().replace(/^['"]|['"]$/g, "");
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
  const qa = users.filter((user) => emailRx.test(user.email ?? ""));
  for (const user of qa) {
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw error;
  }
  console.log("Eliminadas " + qa.length + " cuentas QA; sus fichas se borran por cascada.");
  process.exit(0);
}
const [catResult, locResult] = await Promise.all([
  publicDb.from("categories").select("id,name,slug").eq("is_active", true).order("sort_order"),
  publicDb.from("locations").select("id,name,slug").eq("is_active", true).order("sort_order"),
]);
if (catResult.error || locResult.error) throw new Error(catResult.error?.message || locResult.error?.message);
const categories = catResult.data ?? [];
const locations = locResult.data ?? [];
if (!categories.length || !locations.length) throw new Error("No hay categorías o localidades activas.");
console.log("Proyecto " + new URL(url).host + ": " + categories.length + " categorías, " + locations.length + " ubicaciones; " + (categories.length * 5) + " fichas objetivo.");
console.log("Se crearán 4 aprobadas/verificadas y 1 pendiente por categoría, todas marcadas " + marker + ".");
if (!flags.has("--apply")) {
  console.log("Previsualización; usa node seed-qa-providers.mjs --apply para insertar o --cleanup para limpiar.");
  process.exit(0);
}
const byEmail = new Map(users.map((user) => [user.email?.toLowerCase(), user]));
let count = 0, newUsers = 0;
const now = new Date().toISOString();
for (const [categoryIndex, category] of categories.entries()) {
  for (let i = 0; i < 5; i++) {
    const n = i + 1;
    const location = locations[(categoryIndex * 3 + i) % locations.length];
    const email = ("qa-seed-" + category.slug + "-" + n + "@example.invalid").toLowerCase();
    let user = byEmail.get(email);
    if (!user) {
      const { data, error } = await admin.auth.admin.createUser({
        email, password: passwordFor(email), email_confirm: true,
        user_metadata: { full_name: marker + " Proveedor " + n + " " + location.name },
      });
      if (error) throw new Error("Crear cuenta QA: " + error.message);
      user = data.user; byEmail.set(email, user); newUsers++;
    }
    const { error: signInError } = await publicDb.auth.signInWithPassword({ email, password: passwordFor(email) });
    if (signInError) throw new Error("Iniciar cuenta QA: " + signInError.message);
    const approved = i < 4;
    const row = {
      owner_id: user.id,
      business_name: marker + " " + category.name + " " + location.name + " " + n,
      slug: "qa-seed-" + category.slug + "-" + location.slug + "-" + n,
      category_id: category.id, main_location_id: location.id,
      coverage_location_ids: locations.filter((x) => x.id !== location.id).slice(0, 2).map((x) => x.id),
      description: "Ficha de prueba de " + category.name + " en " + location.name + " para validar búsqueda, filtros, tarjetas y paginación.",
      years_experience: n + 2,
      phone_whatsapp: "+569" + String(90000000 + categoryIndex * 100 + n).slice(-8),
      emits_invoice: n % 2 === 0, is_verified: approved,
      verification_status: approved ? "approved" : "pending",
      admin_notes: marker, plan_tier: "free", is_active: approved, profile_completion: 100,
    };
    const { data: existing, error: lookupError } = await publicDb.from("providers").select("id").eq("owner_id", user.id).maybeSingle();
    if (lookupError) throw lookupError;
    const result = existing
      ? await publicDb.from("providers").update(row).eq("id", existing.id)
      : await publicDb.from("providers").insert(row);
    if (result.error) throw new Error("Guardar ficha QA: " + result.error.message);
    count++;
  }
}
console.log("Seed listo: " + count + " fichas; " + newUsers + " cuentas nuevas.");
console.log("Limpieza reproducible: node seed-qa-providers.mjs --cleanup");
