import Link from "next/link";
import Image from "next/image";
import { Download, ShieldCheck, Trash2 } from "lucide-react";
import { deleteAccountAction, updateAccountAction } from "@/app/actions/sprint3";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { updateAvatarAction } from "@/app/actions/avatar";
import { Field, Notice, SubmitButton, WorkspaceFrame, WorkspaceHeader, WorkspaceSection, notificationPrefs } from "@/components/workspace/WorkspaceUI";
import { QueryNotice } from "@/components/workspace/QueryNotice";
import { requireUser } from "@/lib/auth/guards";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ error?: string; actualizado?: string; avatar?: string; password?: string }> }) {
  const [{ profile, user, supabase }, search] = await Promise.all([requireUser("/cuenta"), searchParams]);
  const { data: quotes, error: quotesError } = await supabase.from("b2b_quotes").select("id, provider_id, company_or_name, details, status, created_at").eq("requester_id", user.id).order("created_at", { ascending: false }).limit(20);
  const quoteProviderIds = [...new Set((quotes ?? []).map((quote) => quote.provider_id))];
  const { data: quoteProviders } = quoteProviderIds.length ? await supabase.from("providers").select("id, business_name").in("id", quoteProviderIds) : { data: [] };
  const providerNames = new Map((quoteProviders ?? []).map((provider) => [provider.id, provider.business_name]));
  const prefs = notificationPrefs(profile.notification_prefs);
  const errorText = search.error === "service"
    ? "La eliminación definitiva está disponible cuando el administrador del proyecto configure el servicio seguro de Auth."
    : search.error === "confirmation" ? "Escribe ELIMINAR para confirmar la eliminación." : search.error && search.error !== "avatar" ? "No pudimos guardar los cambios. Revisa los datos e inténtalo de nuevo." : null;
  return <WorkspaceFrame>
    <WorkspaceHeader title="Cuenta y privacidad" description="Administra tus datos personales, avisos y solicitudes de privacidad." />
    {errorText && <QueryNotice active param="error" value={search.error} tone="error">{errorText}</QueryNotice>}
    {search.actualizado && <QueryNotice active param="actualizado" value={search.actualizado}>Tus datos y preferencias quedaron guardados.</QueryNotice>}
    {search.avatar === "actualizado" && <QueryNotice active param="avatar" value={search.avatar}>Tu foto de perfil quedó actualizada.</QueryNotice>}
    {search.password === "actualizada" && <QueryNotice active param="password" value={search.password}>Tu contraseña quedó actualizada.</QueryNotice>}
    {search.error === "avatar" && <QueryNotice active param="error" value={search.error} tone="error">No pudimos guardar la imagen. Usa JPG, PNG o WebP de hasta 5 MB.</QueryNotice>}
    <WorkspaceSection title="Foto de perfil" description="Sube una imagen cuadrada para identificar tu cuenta.">
      <div className="flex items-center gap-4"><div className="relative size-20 overflow-hidden rounded-full border border-[#E2E8F0] bg-[#F8FAFC]">{profile.avatar_url ? <Image src={profile.avatar_url} alt="Foto de perfil" fill sizes="80px" unoptimized className="object-cover" /> : <div className="flex size-full items-center justify-center text-2xl font-semibold text-[#475569]">{profile.full_name.slice(0, 1).toUpperCase()}</div>}</div><form action={updateAvatarAction} className="flex flex-wrap items-center gap-3"><input type="file" name="avatar" accept="image/jpeg,image/png,image/webp" required className="max-w-full text-sm text-[#475569] file:mr-3 file:rounded-md file:border-0 file:bg-[#F8FAFC] file:px-3 file:py-2 file:font-semibold file:text-[#0F172A]" /><SubmitButton pendingLabel="Subiendo foto…">Actualizar foto</SubmitButton></form></div>
    </WorkspaceSection>
    <WorkspaceSection title="Datos personales" description="Estos datos se usan para gestionar tu cuenta y facilitar el contacto cuando solicitas una cotización.">
      <form action={updateAccountAction} className="max-w-2xl space-y-5">
        <Field label="Nombre completo" name="full_name" defaultValue={profile.full_name} required maxLength={120} />
        <label className="flex flex-col gap-1.5 text-sm font-medium text-[#0F172A]">Correo electrónico<input className="w-full rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#475569]" type="email" value={profile.email} readOnly aria-describedby="email-help" /><span id="email-help" className="text-xs font-normal text-[#64748B]">Para cambiarlo, usa el flujo de autenticación de tu cuenta.</span></label>
        <Field label="WhatsApp (opcional)" name="phone_whatsapp" defaultValue={profile.phone_whatsapp ?? ""} type="tel" placeholder="+56 9 1234 5678" maxLength={24} />
        <SubmitButton>Guardar datos</SubmitButton>
      </form>
    </WorkspaceSection>

    <WorkspaceSection title="Preferencias de notificación" description="Elige qué actividad quieres recibir en el centro de notificaciones.">
      <form action={updateAccountAction} className="max-w-2xl space-y-4">
        <input type="hidden" name="full_name" value={profile.full_name} /><input type="hidden" name="phone_whatsapp" value={profile.phone_whatsapp ?? ""} /><input type="hidden" name="save_preferences" value="on" />
        {[["pref_quotes", "Cotizaciones B2B", prefs.quotes], ["pref_reviews", "Reseñas de proveedores", prefs.reviews], ["pref_system", "Avisos de cuenta y sistema", prefs.system]].map(([name, label, checked]) => <label key={String(name)} className="flex items-center justify-between gap-4 border-b border-[#E2E8F0] py-3 text-sm text-[#0F172A]"><span>{label as string}</span><input type="checkbox" name={String(name)} defaultChecked={Boolean(checked)} className="size-5 accent-[#15803D]" /></label>)}
        <SubmitButton>Guardar preferencias</SubmitButton>
      </form>
    </WorkspaceSection>

    <WorkspaceSection title="Cotizaciones que enviaste" description="Consulta las solicitudes vinculadas a tu cuenta. Mostramos las 20 más recientes.">
      {quotesError ? <Notice tone="warning">No pudimos cargar tu historial de cotizaciones en este momento.</Notice> : !quotes?.length ? <p className="rounded-md bg-[#F8FAFC] p-4 text-sm text-[#475569]">Todavía no has enviado cotizaciones desde una sesión iniciada.</p> : <div className="space-y-3">{quotes.map((quote) => <article key={quote.id} className="min-w-0 rounded-lg border border-[#E2E8F0] p-4"><div className="flex min-w-0 flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h3 className="break-words font-semibold text-[#0F172A]">{providerNames.get(quote.provider_id) ?? "Proveedor local"}</h3><p className="mt-1 text-xs text-[#64748B]">{new Intl.DateTimeFormat("es-CL", { dateStyle: "medium" }).format(new Date(quote.created_at))} · {quote.status}</p></div><span className="max-w-full break-words text-xs text-[#64748B]">{quote.company_or_name}</span></div><p className="mt-3 break-words whitespace-pre-wrap text-sm leading-6 text-[#475569]">{quote.details}</p></article>)}</div>}
    </WorkspaceSection>

    <WorkspaceSection title="Tus datos personales" description="Descarga una copia legible de los datos asociados a tu cuenta o solicita su eliminación definitiva.">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="max-w-xl"><h3 className="font-semibold text-[#0F172A]">Exportar mis datos</h3><p className="mt-1 text-sm leading-6 text-[#475569]">Genera un archivo JSON con tu perfil, ficha, guardados, notificaciones y actividad vinculada.</p></div><a href="/api/cuenta/export" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md border border-[#CBD5E1] px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"><Download size={17} /> Descargar JSON</a></div>
      <div className="mt-6 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-5"><div className="flex items-start gap-3"><Trash2 size={19} className="mt-0.5 shrink-0 text-[#B91C1C]" /><div><h3 className="font-semibold text-[#7F1D1D]">Eliminar cuenta y datos asociados</h3><p className="mt-1 max-w-2xl text-sm leading-6 text-[#7F1D1D]">La operación elimina tu cuenta de autenticación y los registros que dependan de ella. Las solicitudes recibidas pueden conservarse sin identificarte cuando la relación de base de datos lo permita. Esta acción es permanente.</p></div></div>
        <form action={deleteAccountAction} className="mt-5 flex flex-col gap-3 sm:max-w-md"><label className="text-sm font-medium text-[#7F1D1D]">Escribe ELIMINAR para confirmar<input className="mt-1.5 w-full rounded-md border border-[#FCA5A5] bg-white px-3.5 py-2.5 text-sm text-[#0F172A]" name="confirmation" required autoComplete="off" /></label><SubmitButton pendingLabel="Eliminando cuenta…" className="w-fit gap-2 bg-[#B91C1C] hover:bg-[#991B1B]"><Trash2 size={16} /> Eliminar mi cuenta</SubmitButton></form>
      </div>
    </WorkspaceSection>
    <WorkspaceSection title="Sesión" description="Cierra tu sesión en este dispositivo. Para volver a usar RancoConecta tendrás que iniciar sesión nuevamente.">
      <SignOutButton className="rounded-md border border-[#FECACA] px-4 py-2.5 text-sm font-semibold text-[#B91C1C] hover:bg-red-50" />
    </WorkspaceSection>
    <aside className="flex items-start gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm leading-6 text-[#475569]"><ShieldCheck size={18} className="mt-0.5 shrink-0 text-[#15803D]" /><p>RancoConecta gestiona estas solicitudes conforme a la Ley N° 19.628 vigente y considera las modificaciones de la Ley N° 21.719, cuya entrada en vigor fue modificada al 15 de octubre de 2027 por la Ley N° 21.855. Consulta la <Link href="/privacidad" className="font-semibold text-[#15803D] underline">Política de Privacidad</Link>.</p></aside>
  </WorkspaceFrame>;
}
