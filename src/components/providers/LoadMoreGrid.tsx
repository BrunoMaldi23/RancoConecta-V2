"use client";

import { useState, type ReactNode } from "react";

export function LoadMoreGrid({ items }: { items: ReactNode[] }) {
  const [visible, setVisible] = useState(12);
  return <>
    <section aria-label="Resultados de proveedores" className="grid min-w-0 grid-cols-1 items-stretch gap-6 px-4 sm:grid-cols-2 md:px-0 lg:grid-cols-4">
      {items.slice(0, visible)}
    </section>
    {visible < items.length && <div className="mt-8 text-center">
      <button type="button" onClick={() => setVisible((count) => count + 12)} className="rounded-full border border-[#E2E8F0] bg-white px-6 py-3 text-sm font-semibold text-[#0F172A] hover:border-[#15803D] hover:text-[#15803D]">Cargar más proveedores</button>
    </div>}
  </>;
}
