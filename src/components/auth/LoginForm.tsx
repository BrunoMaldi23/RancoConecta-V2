"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, EyeOff, LockKeyhole, Mail, MapPin, UserRound } from "lucide-react";
import { resendSignupConfirmationAction, signInAction, signUpAction } from "@/app/actions/auth";

function BrandStory({ mode }: { mode: "signin" | "signup" }) {
  return <section className="order-1 min-w-0 rounded-3xl bg-gradient-to-br from-[#F0FDF4]/65 via-white to-white p-5 sm:p-6 lg:col-span-6 lg:flex lg:flex-col lg:justify-center lg:p-8" aria-label="RancoConecta, la cuenca que conecta">
    <div className="mb-5 inline-flex w-fit items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#15803D]"><MapPin size={15} aria-hidden="true" /> Cuenca del Lago Ranco</div>
    <h2 className="max-w-xl text-4xl font-semibold leading-[1.08] tracking-tight text-[#0F172A] sm:text-5xl lg:text-[3.5rem]">{mode === "signin" ? <>Un lugar.<br /><span className="text-[#15803D]">Mil formas de vivirlo.</span></> : <>Hay lugares<br /><span className="text-[#15803D]">que conectan.</span></>}</h2>
    <p className="mt-5 max-w-lg text-base leading-7 text-[#475569] sm:text-lg sm:leading-8">{mode === "signin" ? "Descubre dónde quedarte, qué hacer y con quién conectar en la cuenca del Ranco." : "Y personas, comercios y oficios que hacen única la cuenca."}</p>
    {mode === "signup" && <p className="mt-4 max-w-md border-l-2 border-[#15803D] pl-3 text-sm leading-6 text-[#64748B]">Tus datos, solo cuando quieras conectar.</p>}
    <p className="mt-6 text-xs leading-5 text-[#64748B]">Futrono · Lago Ranco · Llifén · Riñinahue · Bahía Coique</p>
  </section>;
}

function AuthLayout({ children, mode }: { children: ReactNode; mode: "signin" | "signup" }) {
  return <main className="flex min-w-0 flex-1 items-center justify-center lg:items-start">
    <div className="mx-auto grid w-full max-w-[1160px] min-w-0 grid-cols-1 items-start gap-8 px-4 py-8 sm:px-6 sm:py-10 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:pb-12 lg:pt-14">
      <BrandStory mode={mode} />
      {children}
    </div>
  </main>;
}

export function LoginForm({ nextPath, registered, initialMode }: { nextPath: string; registered: boolean; initialMode: "signin" | "signup" }) {
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [signInState, signIn, signInPending] = useActionState(signInAction, {});
  const [signUpState, signUp, signUpPending] = useActionState(signUpAction, {});
  const [resendState, resend, resendPending] = useActionState(resendSignupConfirmationAction, {});
  const [clock, setClock] = useState(() => Date.now());
  const state = mode === "signin" ? signInState : signUpState;
  const pending = mode === "signin" ? signInPending : signUpPending;
  const resendSeconds = resendState.cooldownUntil ? Math.max(0, Math.ceil((resendState.cooldownUntil - clock) / 1000)) : 0;

  useEffect(() => {
    const redirectTo = signInState.redirectTo ?? signUpState.redirectTo;
    if (redirectTo) {
      window.location.assign(redirectTo);
    }
  }, [signInState.redirectTo, signUpState.redirectTo]);

  useEffect(() => {
    if (!resendState.cooldownUntil || resendSeconds === 0) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [resendState.cooldownUntil, resendSeconds]);

  if (mode === "signup" && signUpState.success && signUpState.requiresEmailConfirmation) {
    return <AuthLayout mode={mode}><section role="status" aria-live="polite" className="order-2 flex w-full min-w-0 flex-col items-center gap-5 rounded-2xl border border-slate-200/90 bg-white p-6 text-center shadow-sm sm:p-8 lg:col-span-6">
        <div className="flex size-12 items-center justify-center rounded-full bg-[#F0FDF4] text-[#15803D]"><CheckCircle2 size={26} /></div>
        <div><h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">Revisa tu correo para activar tu cuenta</h1><p className="mt-3 text-sm leading-6 text-[#475569]">Enviamos un enlace de confirmación a <strong className="break-all text-[#0F172A]">{signUpState.email}</strong>. Haz clic en ese enlace para activar tu cuenta y continuar.</p></div>
        <p className="text-sm text-[#64748B]">Si no aparece, revisa también las carpetas de Spam o Promociones.</p>
        {resendState.error && <p role="alert" className="w-full rounded-md border border-red-200 bg-red-50 p-3 text-left text-sm text-red-800">{resendState.error}</p>}
        {resendState.message && <p role="status" className="w-full rounded-md border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-left text-sm text-[#14532D]">{resendState.message}</p>}
        <form action={resend} className="w-full">
          <input type="hidden" name="email" value={signUpState.email ?? ""} />
          <input type="hidden" name="next" value={nextPath} />
          <button type="submit" disabled={resendPending || resendSeconds > 0} className="w-full rounded-lg bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60">
            {resendPending ? "Reenviando…" : resendSeconds > 0 ? `Reenviar en ${resendSeconds}s` : "Reenviar correo de confirmación"}
          </button>
        </form>
        <button type="button" onClick={() => setMode("signin")} className="w-full rounded-lg border border-[#CBD5E1] px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]">Volver a iniciar sesión</button>
      </section></AuthLayout>;
  }

  return <AuthLayout mode={mode}><section className="order-2 flex w-full min-w-0 flex-col gap-6 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8 lg:col-span-6">
      <header><div className="flex size-11 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#15803D]"><LockKeyhole size={20} /></div><h1 className="mt-4 text-2xl font-semibold tracking-tight text-[#0F172A]">{mode === "signin" ? "Inicia sesión" : "Crea tu cuenta"}</h1></header>
      <div role="tablist" aria-label="Acceso" className="grid grid-cols-2 rounded-lg bg-[#F8FAFC] p-1">
        <button type="button" role="tab" aria-selected={mode === "signin"} onClick={() => setMode("signin")} className={`rounded-md px-3 py-2.5 text-sm font-semibold ${mode === "signin" ? "bg-white text-[#0F172A] shadow-sm" : "text-[#475569]"}`}>Iniciar sesión</button>
        <button type="button" role="tab" aria-selected={mode === "signup"} onClick={() => setMode("signup")} className={`rounded-md px-3 py-2.5 text-sm font-semibold ${mode === "signup" ? "bg-white text-[#0F172A] shadow-sm" : "text-[#475569]"}`}>Crear cuenta</button>
      </div>
      {registered && mode === "signin" && <p role="status" className="rounded-md border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-sm text-[#14532D]">Cuenta confirmada. Inicia sesión para continuar.</p>}
      {state.error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
      {state.message && <p role="status" className="rounded-md border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-sm text-[#14532D]">{state.message}</p>}
      <form action={mode === "signin" ? signIn : signUp} className="flex flex-col gap-4">
        {mode === "signup" && <label className="grid gap-1.5 text-sm font-medium text-[#0F172A]">Nombre y apellido<div className="relative"><UserRound size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#475569]" /><input name="full_name" autoComplete="name" required minLength={2} maxLength={120} className="w-full rounded-lg border border-[#CBD5E1] py-2.5 pl-10 pr-3.5 text-sm font-normal focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20" placeholder="Tu nombre" /></div></label>}
        <label className="grid gap-1.5 text-sm font-medium text-[#0F172A]">Correo electrónico<div className="relative"><Mail size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#475569]" /><input name="email" type="email" autoComplete="email" required className="w-full rounded-lg border border-[#CBD5E1] py-2.5 pl-10 pr-3.5 text-sm font-normal focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20" placeholder="tu@correo.cl" /></div></label>
        <label className="grid gap-1.5 text-sm font-medium text-[#0F172A]">Contraseña<div className="relative"><LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#475569]" /><input name="password" type={showPassword ? "text" : "password"} autoComplete={mode === "signin" ? "current-password" : "new-password"} required minLength={mode === "signup" ? 8 : 1} maxLength={72} className="w-full rounded-lg border border-[#CBD5E1] py-2.5 pl-10 pr-11 text-sm font-normal focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20" placeholder={mode === "signin" ? "Ingresa tu contraseña" : "Al menos 8 caracteres"} /><button type="button" aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"} onClick={() => setShowPassword(!showPassword)} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1.5 text-[#475569] hover:text-[#0F172A]">{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
        {mode === "signin" ? <div className="text-right"><Link href="/recuperar" className="text-sm font-medium text-[#15803D] hover:underline">¿Olvidaste tu contraseña?</Link></div> : <div className="space-y-3 rounded-lg bg-[#F8FAFC] p-3.5 text-sm leading-5 text-[#475569]"><label className="flex items-start gap-2.5"><input type="checkbox" name="terms_accepted" required className="mt-0.5 size-4 rounded border-[#CBD5E1] accent-[#15803D]" /><span>Acepto los <Link href="/terminos" target="_blank" className="font-semibold text-[#15803D] underline">Términos y Condiciones</Link>.</span></label><label className="flex items-start gap-2.5"><input type="checkbox" name="privacy_accepted" required className="mt-0.5 size-4 rounded border-[#CBD5E1] accent-[#15803D]" /><span>He leído y acepto la <Link href="/privacidad" target="_blank" className="font-semibold text-[#15803D] underline">Política de Privacidad</Link>.</span></label><input type="hidden" name="consent_version" value="2026-11" /></div>}
        <input type="hidden" name="next" value={nextPath} />
        <button type="submit" disabled={pending} className="mt-1 w-full rounded-lg bg-[#15803D] py-3 font-semibold text-white transition-colors hover:bg-[#166534] disabled:cursor-wait disabled:opacity-60">{pending ? (mode === "signin" ? "Ingresando…" : "Creando cuenta…") : mode === "signin" ? "Iniciar sesión" : "Crear cuenta"}</button>
      </form>
      <p className="text-center text-sm text-[#475569]">{mode === "signin" ? "¿Aún no tienes cuenta? " : "¿Ya tienes cuenta? "}<button type="button" onClick={() => setMode(mode === "signin" ? "signup" : "signin")} className="font-semibold text-[#15803D] hover:underline">{mode === "signin" ? "Regístrate" : "Inicia sesión"}</button></p>
    </section></AuthLayout>;
}
