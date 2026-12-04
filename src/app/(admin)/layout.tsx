import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { AdminChrome } from "@/components/admin/AdminChrome";
import { requireAdmin } from "@/lib/auth/guards";

async function AdminContent({ children }: { children: ReactNode }) {
  await connection();
  const { profile } = await requireAdmin("/admin");
  return <AdminChrome userName={profile.full_name || profile.email || "Administración"}>{children}</AdminChrome>;
}

function AdminFallback() {
  return <main className="min-h-dvh bg-[#F8FAF9] p-6" aria-label="Cargando administración" aria-busy="true"><div className="h-14 animate-pulse rounded-xl bg-white" /><div className="mt-6 h-72 animate-pulse rounded-xl bg-white" /></main>;
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<AdminFallback />}><AdminContent>{children}</AdminContent></Suspense>;
}
