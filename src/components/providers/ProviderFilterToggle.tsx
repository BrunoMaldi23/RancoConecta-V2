"use client";

import { useOptimistic } from "react";
import { useSearchParams } from "next/navigation";
import { Check, FileText } from "lucide-react";
import { useCatalogNavigation } from "@/components/providers/CatalogNavigation";

type FilterKey = "verified" | "invoice";

export function ProviderFilterToggle({ filter, active, label }: { filter: FilterKey; active: boolean; label: string }) {
  const searchParams = useSearchParams();
  const { navigate, isPending } = useCatalogNavigation();
  const [optimisticActive, setOptimisticActive] = useOptimistic(active, (_current, next: boolean) => next);
  const Icon = filter === "verified" ? Check : FileText;

  function toggle() {
    const next = !optimisticActive;
    const params = new URLSearchParams(searchParams.toString());
    if (next) params.set(filter, "true");
    else params.delete(filter);
    params.delete("page");
    const query = params.toString();
    navigate(query ? `/?${query}` : "/", () => setOptimisticActive(next));
  }

  return <button type="button" onClick={toggle} aria-pressed={optimisticActive} aria-busy={isPending} className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${optimisticActive ? "border-[#15803D] bg-[#DCFCE7] text-[#14532D]" : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#15803D]"}`}>
    <Icon size={16} />{label}
  </button>;
}
