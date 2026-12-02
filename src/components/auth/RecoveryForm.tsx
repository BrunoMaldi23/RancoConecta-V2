"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, KeyRound, Mail } from "lucide-react";
import { requestPasswordResetAction, updatePasswordAction } from "@/app/actions/recovery";

export function RecoveryForm({ updateMode }: { updateMode: boolean }) {
  const [requestState, request, requestPending] = useActionState(requestPasswordResetAction, {});
  const [resendState, resend, resendPending] = useActionState(requestPasswordResetAction, {});
  const [updateState, update, updatePending] = useActionState(updatePasswordAction, {});
  const [clock, setClock] = useState<number | null>(null);
  const requestStateToShow = resendState.success ? resendState : requestState;
  const email = requestStateToShow.email ?? requestState.email;
  const cooldownUntil = resendState.cooldownUntil ?? requestState.cooldownUntil;
  const resendSeconds = cooldownUntil ? clock === null ? 60 : Math.max(0, Math.ceil((cooldownUntil - clock) / 1000)) : 0;
  const state = updateMode ? updateState : requestStateToShow;
  const pending = updateMode ? updatePending : resendPending || requestPending;

  useEffect(() => {
    if (!cooldownUntil || resendSeconds === 0) return;
    const syncClock = () => setClock(Date.now());
    const initialSync = window.setTimeout(syncClock, 0);
    const timer = window.setInterval(syncClock, 1000);
    return () => {
      window.clearTimeout(initialSync);
      window.clearInterval(timer);
    };
  }, [cooldownUntil, resendSeconds]);

  const showConfirmation = !updateMode && Boolean(email && requestState.message);

  return <main className="flex flex-1 items-center justify-center px-4 py-10 md:px-6 md:py-14">
    <section className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8">
      <header>
        <div className="flex size-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-700"><KeyRound size={20} /></div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-[#0F172A]">{updateMode ? "Elige una nueva contraseña" : "Recupera tu contraseña"}</h1>
        <p className="mt-2 text-sm leading-6 text-[#475569]">{updateMode ? "Crea una contraseña nueva para volver a ingresar a RancoConecta." : "Ingresa el correo asociado a tu cuenta y te enviaremos un enlace seguro para restablecer tu clave."}</p>
      </header>

      {state.error && <p role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm leading-5 text-red-800">{state.error}</p>}
      {updateMode && updateState.message && <div role="status" className="mt-5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-4 text-sm leading-6 text-[#14532D]"><p className="flex items-center gap-2 font-semibold"><CheckCircle2 size={18} />Contraseña actualizada</p><p className="mt-1">Ya puedes usar tu nueva contraseña para iniciar sesión.</p></div>}

      {showConfirmation ? <div role="status" aria-live="polite" className="mt-5 space-y-4">
        <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-4 text-sm leading-6 text-[#14532D]">
          <p className="flex items-center gap-2 font-semibold"><CheckCircle2 size={18} />Enlace solicitado</p>
          <p className="mt-2">Enviamos un enlace de recuperación a <strong className="break-all text-[#0F172A]">{email}</strong>.</p>
          <p className="mt-1">Si existe una cuenta asociada, abre el enlace para elegir una contraseña nueva.</p>
        </div>
        {resendState.error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{resendState.error}</p>}
        {resendState.success && <p role="status" className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-sm text-[#14532D]">Solicitamos otro enlace para {email}. Revisa tu correo y Spam o Promociones.</p>}
        <p className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs leading-5 text-[#475569]">El enlace es de un solo uso y caduca pronto. Revisa Spam o Promociones si no aparece en unos minutos.</p>
        <form action={resend}>
          <input type="hidden" name="email" value={email ?? ""} />
          <button type="submit" disabled={pending || resendSeconds > 0} className="w-full rounded-lg bg-[#15803D] px-4 py-3 text-sm font-semibold text-white hover:bg-[#166534] disabled:cursor-wait disabled:opacity-60">
            {resendPending ? "Reenviando enlace…" : resendSeconds ? `Reenviar enlace en ${resendSeconds}s` : "Reenviar enlace"}
          </button>
        </form>
        <Link href="/login" className="flex items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"><ArrowLeft size={16} />Volver a iniciar sesión</Link>
      </div> : !updateMode || !updateState.message ? <form action={updateMode ? update : request} className="mt-5 flex flex-col gap-4">
        {updateMode ? <>
          <label className="grid gap-1.5 text-sm font-medium text-[#0F172A]">Nueva contraseña<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required className="rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-sm font-normal focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20" /></label>
          <label className="grid gap-1.5 text-sm font-medium text-[#0F172A]">Repite la contraseña<input name="confirmation" type="password" autoComplete="new-password" minLength={8} maxLength={72} required className="rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-sm font-normal focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20" /></label>
        </> : <>
          <label className="grid gap-1.5 text-sm font-medium text-[#0F172A]">Correo electrónico<span className="relative"><Mail size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#475569]" /><input name="email" type="email" autoComplete="email" required placeholder="tu@correo.cl" className="w-full rounded-lg border border-[#CBD5E1] py-2.5 pl-10 pr-3.5 text-sm font-normal focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20" /></span></label>
          <p className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs leading-5 text-[#475569]">El enlace es de un solo uso y caduca pronto. Revisa Spam o Promociones si no aparece en unos minutos.</p>
        </>}
        <button disabled={pending} className="w-full rounded-lg bg-[#15803D] py-3 font-semibold text-white transition-colors hover:bg-[#166534] disabled:cursor-wait disabled:opacity-60">{pending ? updateMode ? "Actualizando contraseña…" : "Enviando enlace…" : updateMode ? "Actualizar contraseña" : "Enviar enlace de recuperación"}</button>
        <Link href="/login" className="flex items-center justify-center gap-2 py-1 text-sm font-medium text-[#475569] hover:text-[#15803D]"><ArrowLeft size={16} />Volver a iniciar sesión</Link>
      </form> : <Link href="/login" className="mt-5 flex items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"><CheckCircle2 size={17} className="text-[#15803D]" />Ir a iniciar sesión</Link>}
    </section>
  </main>;
}
