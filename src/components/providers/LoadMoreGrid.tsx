"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

export function LoadMoreGrid({ items, totalCount, page }: { items: ReactNode[]; totalCount: number; page: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const visible = items.length;

  function showNextPage() {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(page + 1));
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }

  return <>
    <section aria-label="Resultados de proveedores" className="grid min-w-0 grid-cols-1 items-stretch gap-6 px-4 sm:grid-cols-2 md:px-0 lg:grid-cols-4">
      {items.slice(0, visible)}
    </section>
    <div className="mt-8 text-center" aria-live="polite">
      <p className="text-sm text-[#475569]">Mostrando {visible} de {totalCount} {totalCount === 1 ? "proveedor" : "proveedores"}</p>
      {visible < totalCount && <button type="button" onClick={showNextPage} className="mt-4 rounded-full border border-[#E2E8F0] bg-white px-6 py-3 text-sm font-semibold text-[#0F172A] hover:border-[#15803D] hover:text-[#15803D]">Mostrar más proveedores</button>}
    </div>
  </>;
}
