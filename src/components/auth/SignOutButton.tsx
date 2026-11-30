"use client";

import { useState, useTransition } from "react";
import { signOutAction } from "@/app/actions/auth";

export function SignOutButton({ className, onClick }: { className?: string; onClick?: () => void }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  return <span className="inline-flex flex-col gap-1"><button type="button" disabled={pending} onClick={() => { onClick?.(); startTransition(async () => {
    setError("");
    const result = await signOutAction();
    if (result.success) {
      // Complete a full navigation after Supabase clears the session cookie.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`${window.location.origin}/login`);
    } else setError(result.error ?? "No se pudo cerrar la sesión.");
  }); }} className={`${className ?? ""} disabled:cursor-wait disabled:opacity-60`}>
    {pending ? "Cerrando sesión…" : "Cerrar sesión"}
  </button>{error && <span role="alert" className="px-3 text-xs text-red-700">{error}</span>}</span>;
}
