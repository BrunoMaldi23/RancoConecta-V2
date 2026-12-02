"use client";

import { useOptimistic } from "react";
import { ChevronDown } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCatalogNavigation } from "@/components/providers/CatalogNavigation";

export function ProviderSortSelect({ selected }: { selected: string }) {
  const searchParams = useSearchParams();
  const { navigate, isPending } = useCatalogNavigation();
  const [optimisticSort, setOptimisticSort] = useOptimistic(selected, (_current, next: string) => next);

  function updateSort(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "relevance") params.delete("sort");
    else params.set("sort", value);
    params.delete("page");
    const query = params.toString();
    navigate(query ? `/?${query}` : "/", () => setOptimisticSort(value));
  }

  return <div className="relative">
    <label className="sr-only" htmlFor="sort">Ordenar proveedores</label>
    <select id="sort" value={optimisticSort} aria-busy={isPending} onChange={(event) => updateSort(event.target.value)} className="appearance-none rounded-full border border-[#E2E8F0] bg-white py-2 pl-4 pr-9 text-sm text-[#0F172A] focus:ring-[#15803D]">
      <option value="relevance">Relevancia</option>
      <option value="rating">Mejor valorados</option>
      <option value="reviews">Más reseñas</option>
      <option value="name">Nombre A–Z</option>
    </select>
    <ChevronDown size={15} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#475569]" />
  </div>;
}
