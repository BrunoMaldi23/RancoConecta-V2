import { Suspense, type ReactNode } from "react";
import { requireUser } from "@/lib/auth/guards";

export const instant = false;

async function ProtectedContent({ children }: { children: ReactNode }) {
  await requireUser();
  return children;
}

function ProtectedFallback() {
  return <main className="mx-auto min-h-[50vh] w-full max-w-[1120px] px-4 py-12 md:px-8" aria-label="Cargando tu espacio"><div className="h-8 w-64 animate-pulse rounded bg-[#F8FAFC]" /><div className="mt-6 h-48 rounded-xl border border-[#E2E8F0] bg-white" /></main>;
}

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<ProtectedFallback />}><ProtectedContent>{children}</ProtectedContent></Suspense>;
}
