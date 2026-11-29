"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function SaveProviderButton({ providerId, returnPath, initiallySaved = false }: { providerId: string; returnPath: string; initiallySaved?: boolean }) {
  const [saved, setSaved] = useState(initiallySaved);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const router = useRouter();

  async function toggle() {
    if (pending) return;
    setPending(true);
    setError(false);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push(`/login?next=${encodeURIComponent(returnPath)}`);
        return;
      }
      const result = saved
        ? await supabase.from("saved_providers").delete().eq("user_id", user.id).eq("provider_id", providerId)
        : await supabase.from("saved_providers").insert({ user_id: user.id, provider_id: providerId });
      if (result.error) throw result.error;
      setSaved(!saved);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  return <button type="button" onClick={toggle} disabled={pending} aria-label={saved ? "Quitar de guardados" : "Guardar proveedor"} aria-pressed={saved} title={error ? "No pudimos actualizar tus guardados. Inténtalo de nuevo." : undefined} className={`flex size-10 items-center justify-center rounded-full border border-[#E2E8F0] shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] ${saved ? "bg-[#DCFCE7] text-[#15803D]" : "bg-white/95 text-[#0F172A] hover:bg-[#F8FAFC]"}`}><Bookmark size={18} fill={saved ? "currentColor" : "none"} /><span className="sr-only">{error ? "No pudimos actualizar los guardados" : ""}</span></button>;
}
