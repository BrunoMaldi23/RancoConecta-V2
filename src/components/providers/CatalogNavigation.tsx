"use client";

import { createContext, useContext, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";

type NavigationContextValue = {
  isPending: boolean;
  navigate: (href: string, optimisticUpdate?: () => void) => void;
};

const CatalogNavigationContext = createContext<NavigationContextValue | null>(null);

export function CatalogNavigationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function navigate(href: string, optimisticUpdate?: () => void) {
    startTransition(() => {
      optimisticUpdate?.();
      router.push(href, { scroll: false });
    });
  }

  return <CatalogNavigationContext.Provider value={{ isPending, navigate }}>
    <div aria-busy={isPending} className={`transition-opacity duration-150 ${isPending ? "opacity-85" : "opacity-100"}`}>
      <span role="status" className="sr-only">{isPending ? "Actualizando el catálogo" : ""}</span>
      {children}
    </div>
  </CatalogNavigationContext.Provider>;
}

export function useCatalogNavigation() {
  const value = useContext(CatalogNavigationContext);
  if (!value) throw new Error("Los controles del catálogo deben estar dentro de CatalogNavigationProvider.");
  return value;
}
