"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";

export function ShareProviderButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      try { await navigator.share({ title, url }); return; } catch { /* cierre del diálogo nativo */ }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch { setCopied(false); }
  }
  return <div className="relative"><button type="button" onClick={share} className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] px-4 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"><Share2 size={16} />Compartir</button>{copied && <span role="status" className="absolute right-0 top-full z-10 mt-2 whitespace-nowrap rounded-lg bg-[#0F172A] px-3 py-2 text-xs font-medium text-white">Enlace copiado</span>}</div>;
}
