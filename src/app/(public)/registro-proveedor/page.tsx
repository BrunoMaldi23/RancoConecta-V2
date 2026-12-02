import { Suspense } from "react";
import { connection } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { ProviderRegistrationForm } from "@/components/providers/ProviderRegistrationForm";
import { requireUser } from "@/lib/auth/guards";
import type { Database } from "@/types/database";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export const metadata = { robots: { index: false, follow: false } };

type Category = Database["public"]["Tables"]["categories"]["Row"];
type Location = Database["public"]["Tables"]["locations"]["Row"];

async function RegistrationContent() {
  await connection();
  await requireUser("/registro-proveedor");
  const config = getSupabasePublicEnv();
  if (!config) {
    return <main className="flex flex-1 items-center justify-center px-4 py-14"><section className="max-w-lg rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center"><h1 className="text-xl font-semibold text-[#0F172A]">Registro no disponible</h1><p className="mt-2 text-sm leading-6 text-[#475569]">La conexión con el catálogo no está configurada. Inténtalo de nuevo más tarde.</p></section></main>;
  }
  const supabase = createSupabaseClient<Database>(config.url, config.key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const [categoryResult, locationResult] = await Promise.all([
    supabase.from("categories").select("*").eq("is_active", true).order("sort_order"),
    supabase.from("locations").select("*").eq("is_active", true).order("sort_order"),
  ]);
  return <ProviderRegistrationForm categories={(categoryResult.data ?? []) as Category[]} locations={(locationResult.data ?? []) as Location[]} />;
}

export default function RegisterProviderPage() {
  return <Suspense fallback={<main className="flex-1 px-4 py-10"><div className="mx-auto h-[840px] max-w-[760px] animate-pulse rounded-xl bg-[#F8FAFC]" /></main>}><RegistrationContent /></Suspense>;
}
