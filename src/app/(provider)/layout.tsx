import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ProviderChrome } from "@/components/providers/ProviderChrome";
import { requireUser } from "@/lib/auth/guards";
import { isPublicProvider } from "@/lib/queries/provider-visibility";

export const instant = false;

async function ProviderWorkspace({ children }: { children: ReactNode }) {
  await connection();
  const { supabase, user, profile } = await requireUser("/panel");
  if (profile.role === "admin") redirect("/admin");

  const [{ data: provider, error: providerError }, { data: plans }] = await Promise.all([
    supabase.from("providers").select("id, owner_id, business_name, slug, avatar_url, plan_tier, subscription_status, subscription_expires_at, verification_status, is_active").eq("owner_id", user.id).maybeSingle(),
    supabase.from("subscription_plans").select("code, name").eq("is_active", true).order("sort_order"),
  ]);

  const currentPlanName = provider
    ? plans?.find((plan) => plan.code === provider.plan_tier)?.name ?? (provider.plan_tier === "free" ? "Plan Base" : "Membresía")
    : "Sin ficha";
  const statusLabel = provider?.verification_status === "pending" ? "En revisión" : provider?.verification_status === "rejected" ? "No aprobada" : provider?.verification_status === "suspended" ? "Suspendida" : provider?.verification_status === "approved" ? "Publicada" : "Sin estado";
  const business = provider ? {
    name: provider.business_name,
    slug: provider.slug,
    planName: currentPlanName,
    avatarUrl: provider.avatar_url,
    statusLabel,
    isPublic: isPublicProvider(provider),
  } : null;

  return <ProviderChrome userName={profile.full_name || user.email || "Mi cuenta"} userRole={profile.role} business={business} businessLookupError={Boolean(providerError)}>{children}</ProviderChrome>;
}

function ProviderFallback() {
  return <main className="flex min-h-dvh min-w-0 flex-1 items-center justify-center bg-[#F8FAF9] p-6" aria-label="Cargando tu panel"><div className="w-full max-w-3xl space-y-4"><div className="h-8 w-56 animate-pulse rounded bg-white" /><div className="h-48 animate-pulse rounded-xl border border-slate-200/80 bg-white" /></div></main>;
}

export default function ProviderLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<ProviderFallback />}><ProviderWorkspace>{children}</ProviderWorkspace></Suspense>;
}
