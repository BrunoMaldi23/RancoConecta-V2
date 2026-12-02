"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Notice } from "@/components/workspace/WorkspaceUI";

export function QueryNotice({ active, param, value, tone = "success", children }: { active: boolean; param: string; value?: string; tone?: "info" | "success" | "error" | "warning"; children: ReactNode }) {
  const [dismissedNotice, setDismissedNotice] = useState<string | null>(null);
  const identity = `${param}:${value ?? ""}`;
  const visible = active && dismissedNotice !== identity;

  useEffect(() => {
    if (!active) return;

    const url = new URL(window.location.href);
    if (url.searchParams.has(param) && (value === undefined || url.searchParams.get(param) === value)) {
      url.searchParams.delete(param);
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    }
  }, [active, param, value]);

  if (!visible) return null;
  return <div className="flex items-start gap-3">
    <div className="min-w-0 flex-1"><Notice tone={tone}>{children}</Notice></div>
    <button type="button" onClick={() => setDismissedNotice(identity)} aria-label="Cerrar aviso" className="shrink-0 rounded-md px-2 py-1 text-sm font-medium text-[#475569] hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]">Cerrar</button>
  </div>;
}
