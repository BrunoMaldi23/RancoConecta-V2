"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeft, CheckCircle2, KeyRound, Mail } from "lucide-react";
import { requestPasswordResetAction, updatePasswordAction } from "@/app/actions/recovery";

export function RecoveryForm({ updateMode }: { updateMode: boolean }) {
  const [requestState, request, requestPending] = useActionState(requestPasswordResetAction, {});
  const [updateState, update, updatePending] = useActionState(updatePasswordAction, {});
  const state = updateMode ? updateState : requestState;
  const pending = updateMode ? updatePending : requestPending;
  return <main className="flex flex-1 items-center justify-center px-4 py-10 md:px-6 md:py-14">
    <div className="grid w-full max-w-[940px] grid-cols-1 items-start gap-6 lg:grid-cols-2 lg:gap-8">
      <section className="flex flex-col gap-6 rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-[0_8px_28px_rgba(15,23,42,0.06)] md:p-8">
        <header><div className="mb-1 flex size-11 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]">{updateMode ? <KeyRound size={20} /> : <Mail size={20} />}</div><h1 className="mt-4 text-2xl font-semibold tracking-tight text-[#0F172A]">{updateMode ? "Elige una nueva contraseña" : "Recupera tu contraseña"}</h1><p className="mt-2 text-sm leading-6 text-[#475569]">{updateMode ? "Crea una contraseña nueva para volver a ingresar a RancoConecta." : "Ingresa el correo asociado a tu cuenta y te enviaremos un enlace seguro para restablecer tu clave."}</p></header>
        {state.error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
        {state.message && <p role="status" className="rounded-md border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-sm text-[#14532D]">{state.message}</p>}
        {!(updateMode && updateState.message) && <form action={updateMode ? update : request} className="flex flex-col gap-5">
          {updateMode ? <><label className="grid gap-1.5 text-sm font-medium">Nueva contraseña<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required className="rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-sm font-normal focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20" /></label><label className="grid gap-1.5 text-sm font-medium">Repite la contraseña<input name="confirmation" type="password" autoComplete="new-password" minLength={8} maxLength={72} required className="rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-sm font-normal focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20" /></label></> : <label className="grid gap-1.5 text-sm font-medium">Correo electrónico<input name="email" type="email" autoComplete="email" required placeholder="tu@correo.cl" className="rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-sm font-normal focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20" /></label>}
          <button disabled={pending} className="w-full rounded-lg bg-[#15803D] py-3 font-semibold text-white hover:bg-[#166534] disabled:opacity-60">{pending ? "Un momento…" : updateMode ? "Actualizar contraseña" : "Enviar enlace de recuperación"}</button>
        </form>}
        {updateMode && updateState.message ? <Link href="/login" className="flex items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] px-4 py-2.5 text-sm font-semibold"><CheckCircle2 size={17} className="text-[#15803D]" />Ir a iniciar sesión</Link> : <Link href="/login" className="flex items-center justify-center gap-2 text-sm font-medium text-[#475569] hover:text-[#15803D]"><ArrowLeft size={16} />Volver a iniciar sesión</Link>}
      </section>
      <aside className="hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-8 lg:block"><div className="flex size-11 items-center justify-center rounded-full bg-[#DCFCE7] text-[#14532D]"><KeyRound size={20} /></div><h2 className="mt-5 text-lg font-semibold text-[#0F172A]">Acceso seguro a tu cuenta</h2><p className="mt-2 text-sm leading-6 text-[#475569]">El enlace de recuperación llega a tu correo y es de un solo uso. Si no lo encuentras, revisa la carpeta de correo no deseado.</p><p className="mt-5 text-sm leading-6 text-[#475569]">¿Necesitas ayuda? Puedes volver al inicio de sesión y solicitar otro enlace.</p></aside>
    </div>
  </main>;
}
