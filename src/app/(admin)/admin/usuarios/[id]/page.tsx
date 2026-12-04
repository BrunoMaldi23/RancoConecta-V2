import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, UserRound } from "lucide-react";
import { DataUnavailable, WorkspaceFrame, WorkspaceHeader, WorkspaceSection, formatDate } from "@/components/workspace/WorkspaceUI";
import { isQaEmail, roleLabel, verificationLabel } from "@/lib/admin/labels";
import { requireAdmin } from "@/lib/auth/guards";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Context = { q?: string; rol?: string; qa?: string; pagina?: string; limite?: string };

export default async function AdminUserDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Context> }) {
  const [{ supabase }, { id }, context] = await Promise.all([requireAdmin("/admin/usuarios"), params, searchParams]);
  if (!uuid.test(id)) notFound();
  const { data: profile, error } = await supabase.from("profiles").select("id,full_name,email,role,created_at,updated_at,phone_whatsapp,avatar_url").eq("id", id).maybeSingle();
  if (error) return <WorkspaceFrame width="max-w-none"><DataUnavailable>No se pudo consultar esta cuenta.</DataUnavailable></WorkspaceFrame>;
  if (!profile) notFound();
  const [providers, actorAudit] = await Promise.all([
    supabase.from("providers").select("id,business_name,slug,verification_status,is_active,plan_tier,subscription_status,subscription_expires_at,created_at").eq("owner_id", id).order("created_at", { ascending: false }),
    supabase.from("admin_audit_logs").select("id,action,entity_type,entity_id,details,created_at").eq("actor_id", id).order("created_at", { ascending: false }).limit(20),
  ]);
  const providerIds = (providers.data ?? []).map((provider) => provider.id);
  const providerAudit = providerIds.length ? await supabase.from("admin_audit_logs").select("id,action,entity_type,entity_id,details,created_at").eq("entity_type", "provider").in("entity_id", providerIds).order("created_at", { ascending: false }).limit(20) : { data: [], error: null };
  const history = [...(actorAudit.data ?? []), ...(providerAudit.data ?? [])].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 20);
  const listParams = new URLSearchParams();
  for (const [key, value] of Object.entries(context)) if (value) listParams.set(key, value);
  const qaRecord = isQaEmail(profile.email);

  return <WorkspaceFrame width="max-w-none">
    <Link href={`/admin/usuarios${listParams.size ? `?${listParams.toString()}` : ""}`} className="mb-4 inline-flex min-h-9 items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-800"><ArrowLeft size={16} />Volver a usuarios</Link>
    <WorkspaceHeader title={profile.full_name || "Cuenta sin nombre"} description="Detalle administrativo de solo lectura." />
    {providers.error || actorAudit.error || providerAudit.error ? <DataUnavailable>Parte del historial o de los perfiles asociados no está disponible.</DataUnavailable> : null}
    <div className="mt-5 grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-4">
        <WorkspaceSection title="Cuenta"><div className="flex min-w-0 items-start gap-4"><span className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-emerald-50 text-emerald-800">{profile.avatar_url ? <Image src={profile.avatar_url} alt="" fill unoptimized sizes="56px" className="object-cover" /> : <UserRound size={22} aria-hidden="true" />}</span><div className="min-w-0"><p className="break-words text-lg font-semibold text-slate-900">{profile.full_name || "Sin nombre"}{qaRecord && <span className="ml-2 inline-flex rounded-full bg-slate-100 px-2 py-0.5 align-middle text-xs font-medium text-slate-600">QA-SEED</span>}</p><p className="mt-1 break-all text-sm text-slate-600">{profile.email}</p><p className="mt-2 text-sm text-slate-600">Rol de acceso: <span className="font-medium text-slate-900">{roleLabel(profile.role)}</span></p></div></div><dl className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2"><div><dt className="text-sm text-slate-500">Cuenta creada</dt><dd className="mt-1 text-sm font-medium text-slate-900">{formatDate(profile.created_at)}</dd></div><div><dt className="text-sm text-slate-500">Perfil actualizado</dt><dd className="mt-1 text-sm font-medium text-slate-900">{formatDate(profile.updated_at)}</dd></div><div><dt className="text-sm text-slate-500">Teléfono de perfil</dt><dd className="mt-1 break-words text-sm font-medium text-slate-900">{profile.phone_whatsapp || "No informado"}</dd></div></dl></WorkspaceSection>
        <WorkspaceSection title="Proveedores asociados" description="Las fichas se consultan por su relación owner_id; rol de acceso y perfil comercial son datos distintos.">{!providers.data?.length ? <p className="text-sm text-slate-500">Esta cuenta no tiene fichas de proveedor asociadas.</p> : <div className="overflow-x-auto rounded-lg border border-slate-200/80"><table className="w-full min-w-[580px] text-left text-sm"><thead className="bg-slate-50 text-xs font-semibold text-slate-600"><tr><th className="px-3.5 py-3">Negocio</th><th className="px-3.5 py-3">Verificación</th><th className="px-3.5 py-3">Publicación</th><th className="px-3.5 py-3">Membresía</th></tr></thead><tbody className="divide-y divide-slate-100">{providers.data.map((provider) => <tr key={provider.id}><td className="px-3.5 py-3"><Link href={`/admin/proveedores/${provider.id}`} className="font-medium text-emerald-800 hover:underline">{provider.business_name}</Link></td><td className="px-3.5 py-3 text-slate-700">{verificationLabel(provider.verification_status)}</td><td className="px-3.5 py-3 text-slate-700">{provider.verification_status === "suspended" ? "Suspendida" : provider.is_active ? "Activa" : "No publicada"}</td><td className="px-3.5 py-3 text-slate-700">{provider.plan_tier === "free" ? "Base" : provider.subscription_status === "active" && provider.subscription_expires_at && new Date(provider.subscription_expires_at) > new Date() ? "Membresía vigente" : "Sin vigencia"}</td></tr>)}</tbody></table></div>}</WorkspaceSection>
        <WorkspaceSection title="Historial administrativo relacionado">{!history.length ? <p className="text-sm text-slate-500">No hay eventos administrativos relacionados con esta cuenta o sus proveedores.</p> : <ul className="divide-y divide-slate-100">{history.map((entry) => <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0"><div className="min-w-0"><p className="break-words text-sm font-medium text-slate-800">{entry.action} · {entry.entity_type}</p><p className="text-xs text-slate-500">Registro {entry.entity_id}</p></div><time className="text-xs text-slate-500">{formatDate(entry.created_at)}</time></li>)}</ul>}</WorkspaceSection>
      </div>
      <aside className="min-w-0 space-y-4"><WorkspaceSection title="Estado de autenticación"><p className="text-sm leading-5 text-slate-600">El esquema de perfiles no expone estado de bloqueo, verificación de correo ni último acceso. Esta vista no consulta ni modifica esos datos de Supabase Auth.</p></WorkspaceSection><WorkspaceSection title="Operaciones disponibles"><p className="text-sm leading-5 text-slate-600">La cuenta se mantiene en modo de consulta. No se ofrecen cambios de rol, suspensión, eliminación o recuperación de contraseña desde el panel.</p></WorkspaceSection></aside>
    </div>
  </WorkspaceFrame>;
}
