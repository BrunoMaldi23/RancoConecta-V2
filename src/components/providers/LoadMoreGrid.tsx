"use client";

import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useCatalogNavigation } from "@/components/providers/CatalogNavigation";

export function LoadMoreGrid({ items, totalCount, page }: { items: ReactNode[]; totalCount: number; page: number }) {
  const searchParams = useSearchParams();
  const { navigate, isPending } = useCatalogNavigation();
  const visible = items.length;

  function showNextPage() {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(page + 1));
    navigate(`/?${params.toString()}`);
  }

  return <>
    <section aria-label="Resultados de proveedores" aria-busy={isPending} className="grid min-w-0 grid-cols-1 items-stretch gap-6 px-4 sm:grid-cols-2 md:px-0 lg:grid-cols-4">
      {items.slice(0, visible)}
    </section>
    <div className="mt-8 text-center" aria-live="polite">
      <p className="text-sm text-[#475569]">Mostrando {visible} de {totalCount} {totalCount === 1 ? "proveedor" : "proveedores"}</p>
      {visible < totalCount && <button type="button" disabled={isPending} aria-busy={isPending} onClick={showNextPage} className="mt-4 rounded-full border border-[#E2E8F0] bg-white px-6 py-3 text-sm font-semibold text-[#0F172A] transition-colors hover:border-[#15803D] hover:text-[#15803D] disabled:cursor-wait disabled:opacity-70">{isPending ? "Cargando proveedores…" : "Mostrar más proveedores"}</button>}
    </div>
  </>;
}
