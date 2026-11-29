import Link from "next/link";
import type { ReactNode } from "react";

const primary = "inline-flex items-center justify-center rounded-md bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#166534] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "inline-flex items-center justify-center rounded-md border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D] focus-visible:ring-offset-2";
const input = "w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#15803D] focus:ring-2 focus:ring-[#15803D]/20";

export function WorkspaceHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-6"><div><h1 className="text-2xl font-semibold tracking-tight text-[#0F172A] md:text-[32px]">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#475569]">{description}</p></div>{actions}</header>;
}

export function WorkspaceFrame({ children, width = "max-w-[1120px]" }: { children: ReactNode; width?: string }) {
  return <main className={`mx-auto w-full ${width} flex-1 space-y-7 px-4 py-8 md:px-8 md:py-10`}>{children}</main>;
}

export function WorkspaceSection({ title, description, id, children, className = "" }: { title: string; description?: string; id?: string; children: ReactNode; className?: string }) {
  return <section id={id} className={`scroll-mt-28 rounded-lg border border-[#E2E8F0] bg-white p-5 md:p-7 ${className}`}><div className="mb-5 border-b border-[#E2E8F0] pb-4"><h2 className="text-lg font-semibold text-[#0F172A]">{title}</h2>{description && <p className="mt-1.5 text-sm leading-6 text-[#475569]">{description}</p>}</div>{children}</section>;
}

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "success" | "error" | "warning" }) {
  const toneClass = tone === "success" ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]" : tone === "error" ? "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]" : tone === "warning" ? "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]" : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]";
  return <p role="status" className={`rounded-md border px-4 py-3 text-sm leading-6 ${toneClass}`}>{children}</p>;
}

export function DataUnavailable({ children = "No pudimos leer estos datos. Revisa la conexión y los permisos de Supabase." }: { children?: ReactNode }) {
  return <Notice tone="warning">{children}</Notice>;
}

export function EmptyState({ title, children, href, linkLabel }: { title: string; children: ReactNode; href?: string; linkLabel?: string }) {
  return <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-5 py-10 text-center"><h2 className="font-semibold text-[#0F172A]">{title}</h2><p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#475569]">{children}</p>{href && linkLabel && <Link href={href} className={`${primary} mt-5`}>{linkLabel}</Link>}</div>;
}

export function PanelNav({ kind }: { kind: "provider" | "admin" }) {
  const provider = [["Resumen", "/panel#resumen"], ["Mi ficha y portafolio", "/panel#ficha"], ["Servicios y tarifas", "/panel#servicios"], ["Cotizaciones", "/panel#cotizaciones"], ["Reseñas", "/panel#resenas"], ["Planes", "/panel/planes"]];
  const admin = [["Resumen", "/admin"], ["Moderación", "/admin/moderacion"], ["Ubicaciones", "/admin/ubicaciones"], ["Categorías", "/admin/categorias"], ["Auditoría", "/admin/auditoria"]];
  const links = kind === "provider" ? provider : admin;
  return <nav aria-label={kind === "admin" ? "Navegación de administración" : "Navegación del panel de proveedor"} className="-mx-1 flex gap-1 overflow-x-auto pb-1 lg:mx-0 lg:grid lg:w-64 lg:shrink-0 lg:auto-rows-min lg:content-start lg:gap-1.5 lg:overflow-visible lg:border-r lg:border-[#E2E8F0] lg:pb-0 lg:pr-5">{links.map(([label, href]) => <Link key={href} href={href} className="shrink-0 rounded-md px-3.5 py-2.5 text-sm font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#15803D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]">{label}</Link>)}</nav>;
}

export function Field({ label, name, defaultValue, type = "text", required = false, placeholder, maxLength }: { label: string; name: string; defaultValue?: string | number; type?: string; required?: boolean; placeholder?: string; maxLength?: number }) {
  return <label className="flex flex-col gap-1.5 text-sm font-medium text-[#0F172A]">{label}<input className={input} name={name} type={type} defaultValue={defaultValue} required={required} placeholder={placeholder} maxLength={maxLength} /></label>;
}

export function TextAreaField({ label, name, defaultValue, rows = 4, required = false, maxLength }: { label: string; name: string; defaultValue?: string; rows?: number; required?: boolean; maxLength?: number }) {
  return <label className="flex flex-col gap-1.5 text-sm font-medium text-[#0F172A]">{label}<textarea className={input} name={name} defaultValue={defaultValue} rows={rows} required={required} maxLength={maxLength} /></label>;
}

export function SubmitButton({ children = "Guardar cambios", tone = "primary" }: { children?: ReactNode; tone?: "primary" | "secondary" }) {
  return <button type="submit" className={tone === "primary" ? primary : secondary}>{children}</button>;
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
