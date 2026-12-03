import Link from "next/link";
import type { ReactNode } from "react";
import { SubmitButton } from "@/components/workspace/SubmitButton";
import { AdminPanelNav } from "@/components/workspace/AdminPanelNav";

export { SubmitButton };

const primary = "inline-flex items-center justify-center rounded-md bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#166534] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
const input = "w-full min-w-0 rounded-lg border border-slate-200/80 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#15803D] focus:ring-2 focus:ring-[#15803D]/20";

export function WorkspaceHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return <header className="flex min-w-0 flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 pb-6"><div className="min-w-0"><h1 className="break-words text-2xl font-semibold tracking-tight text-[#0F172A] md:text-[32px]">{title}</h1><p className="mt-2 max-w-2xl break-words text-sm leading-6 text-[#475569]">{description}</p></div>{actions}</header>;
}

export function WorkspaceFrame({ children, width = "max-w-[1120px]" }: { children: ReactNode; width?: string }) {
  return <main className={`mx-auto min-w-0 w-full ${width} flex-1 space-y-6 px-4 py-8 md:px-8 md:py-10`}>{children}</main>;
}

export function WorkspaceSection({ title, description, id, children, className = "" }: { title: string; description?: string; id?: string; children: ReactNode; className?: string }) {
  return <section id={id} className={`scroll-mt-28 min-w-0 rounded-xl border border-slate-200/80 bg-white p-5 ${className}`}><div className="mb-4 min-w-0 border-b border-slate-100 pb-4"><h2 className="break-words text-lg font-semibold text-[#0F172A]">{title}</h2>{description && <p className="mt-1.5 max-w-3xl break-words text-sm leading-6 text-[#475569]">{description}</p>}</div>{children}</section>;
}

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "success" | "error" | "warning" }) {
  const toneClass = tone === "success" ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]" : tone === "error" ? "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]" : tone === "warning" ? "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]" : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]";
  return <p role={tone === "error" ? "alert" : "status"} aria-live={tone === "error" ? "assertive" : "polite"} className={`break-words rounded-xl border px-4 py-3 text-sm leading-6 ${toneClass}`}>{children}</p>;
}

export function DataUnavailable({ children = "No pudimos leer estos datos. Revisa la conexión y los permisos de Supabase." }: { children?: ReactNode }) {
  return <Notice tone="warning">{children}</Notice>;
}

export function EmptyState({ title, children, href, linkLabel }: { title: string; children: ReactNode; href?: string; linkLabel?: string }) {
  return <div className="min-w-0 rounded-xl border border-dashed border-slate-200/80 bg-[#F8FAFC] px-5 py-6 text-center"><h2 className="break-words font-semibold text-[#0F172A]">{title}</h2><p className="mx-auto mt-2 max-w-lg break-words text-sm leading-6 text-[#475569]">{children}</p>{href && linkLabel && <Link href={href} className={`${primary} mt-4`}>{linkLabel}</Link>}</div>;
}

export function PanelNav({ kind }: { kind: "provider" | "admin" }) {
  const provider = [["Resumen", "/panel#resumen"], ["Mi ficha y portafolio", "/panel#ficha"], ["Servicios y tarifas", "/panel#servicios"], ["Cotizaciones", "/panel#cotizaciones"], ["Reseñas", "/panel#resenas"], ["Planes", "/panel/planes"]];
  if (kind === "admin") return <AdminPanelNav />;
  return <nav aria-label="Navegación del panel de proveedor" className="-mx-1 flex gap-1 overflow-x-auto pb-1 lg:mx-0 lg:grid lg:w-64 lg:shrink-0 lg:auto-rows-min lg:content-start lg:gap-1.5 lg:overflow-visible lg:border-r lg:border-[#E2E8F0] lg:pb-0 lg:pr-5">{provider.map(([label, href]) => <Link key={href} href={href} className="shrink-0 rounded-md px-3.5 py-2.5 text-sm font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#15803D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]">{label}</Link>)}</nav>;
}

export function Field({ label, name, defaultValue, type = "text", required = false, placeholder, maxLength }: { label: string; name: string; defaultValue?: string | number; type?: string; required?: boolean; placeholder?: string; maxLength?: number }) {
  return <label className="flex flex-col gap-1.5 text-sm font-medium text-[#0F172A]">{label}<input className={input} name={name} type={type} defaultValue={defaultValue} required={required} placeholder={placeholder} maxLength={maxLength} /></label>;
}

export function TextAreaField({ label, name, defaultValue, rows = 4, required = false, maxLength }: { label: string; name: string; defaultValue?: string; rows?: number; required?: boolean; maxLength?: number }) {
  return <label className="flex flex-col gap-1.5 text-sm font-medium text-[#0F172A]">{label}<textarea className={input} name={name} defaultValue={defaultValue} rows={rows} required={required} maxLength={maxLength} /></label>;
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "Sin fecha";
  return new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Santiago" }).format(new Date(value));
}

export function notificationPrefs(value: unknown) {
  const prefs = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  return { quotes: prefs.quotes !== false, reviews: prefs.reviews !== false, system: prefs.system !== false };
}

export function messageFromQuery(error?: string, success?: string) {
  if (error) return <Notice tone="error">{error === "validation" ? "Revisa los campos marcados antes de guardar." : "No pudimos guardar los cambios. Vuelve a intentarlo."}</Notice>;
  if (success) return <Notice tone="success">Cambios guardados.</Notice>;
  return null;
}
