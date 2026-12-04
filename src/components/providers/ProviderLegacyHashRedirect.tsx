"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const targets: Record<string, string> = {
  "#resumen": "/panel",
  "#ficha": "/panel/ficha",
  "#identidad": "/panel/ficha#identidad",
  "#portafolio": "/panel/ficha#portafolio",
  "#servicios": "/panel/servicios",
  "#cotizaciones": "/panel/cotizaciones",
  "#resenas": "/panel/resenas",
  "#planes": "/panel/planes",
};

export function ProviderLegacyHashRedirect() {
  const router = useRouter();
  useEffect(() => {
    function redirectLegacyHash() {
      const target = targets[window.location.hash];
      if (target) router.replace(target);
    }
    redirectLegacyHash();
    window.addEventListener("hashchange", redirectLegacyHash);
    return () => window.removeEventListener("hashchange", redirectLegacyHash);
  }, [router]);
  return null;
}
