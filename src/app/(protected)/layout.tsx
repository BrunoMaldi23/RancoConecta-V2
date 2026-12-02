import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { SiteShell } from "@/components/layout/SiteShell";

export const instant = false;

async function ProtectedContent({ children }: { children: ReactNode }) {
  // Supabase Auth validates token expiry with Date.now(). Keep that check
  // outside prerendering and inside this Suspense boundary.
  await connection();
  // Each page applies its own guard so unauthenticated visitors retain the exact destination.
  return children;
}

function ProtectedFallback() {
  return <main className="mx-auto min-h-[50vh] w-full max-w-[1120px] flex-1 px-4 py-12 md:px-8" aria-label="Cargando tu espacio"><div className="h-8 w-64 animate-pulse rounded bg-[#F8FAFC]" /><div className="mt-6 h-48 rounded-xl border border-[#E2E8F0] bg-white" /></main>;
}

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return <SiteShell><Suspense fallback={<ProtectedFallback />}><ProtectedContent>{children}</ProtectedContent></Suspense></SiteShell>;
}
