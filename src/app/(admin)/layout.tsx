import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { AdminChrome } from "@/components/admin/AdminChrome";
import { getAdminShellData } from "@/lib/admin/shell-data";

async function AdminContent({ children }: { children: ReactNode }) {
  await connection();
  const { profile, pendingReviewCount } = await getAdminShellData();
  return <AdminChrome userName={profile.full_name || profile.email || "Administración"} userRole={profile.role} pendingModerationCount={pendingReviewCount}>{children}</AdminChrome>;
}

function AdminFallback() {
  return <main className="min-h-dvh bg-[#F8FAF9] p-6" aria-label="Cargando administración" aria-busy="true"><div className="h-14 animate-pulse rounded-xl bg-white" /><div className="mt-6 h-72 animate-pulse rounded-xl bg-white" /></main>;
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<AdminFallback />}><AdminContent>{children}</AdminContent></Suspense>;
}
