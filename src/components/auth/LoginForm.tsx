"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, Eye, EyeOff, LockKeyhole, Mail, MapPin, UserRound } from "lucide-react";
import { resendSignupConfirmationAction, signInAction, signUpAction } from "@/app/actions/auth";

function AuthCardLayout({ children, mode }: { children: ReactNode; mode: "signin" | "signup" }) {
  return <div className="mx-auto flex w-full min-w-0 flex-1 items-start justify-center px-4 py-5 sm:px-6 sm:py-8 lg:items-center lg:px-8 lg:py-0">
    <div className="grid w-full max-w-[1080px] min-w-0 grid-cols-1 overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm lg:min-h-[600px] lg:grid-cols-2">
      <section className="min-w-0 bg-emerald-50/45 lg:h-full">
        <div className="relative h-44 overflow-hidden sm:h-56 lg:h-60">
          <Image src="/images/portada.png" alt="Paisaje del Lago Ranco y las montañas de su cuenca" fill priority sizes="(max-width: 1023px) 100vw, 540px" className="object-cover" />
        </div>
        <div className="p-5 sm:p-7 lg:p-8">
          <div className="mb-4 inline-flex w-fit items-center gap-2 rounded-full border border-[#E2E8F0] bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#15803D]"><MapPin size={15} aria-hidden="true" /> Cuenca del Lago Ranco</div>
          <h2 className="max-w-xl text-3xl font-semibold leading-[1.08] tracking-tight text-[#0F172A] sm:text-4xl">{mode === "signin" ? <>Un lugar.<br /><span className="text-[#15803D]">Mil formas de vivirlo.</span></> : <>Hay lugares<br /><span className="text-[#15803D]">que conectan.</span></>}</h2>
          <p className="mt-4 max-w-lg border-l-2 border-emerald-600 pl-3 text-sm leading-6 text-[#475569] sm:text-base">{mode === "signin" ? "Descubre dónde quedarte, qué hacer y con quién conectar en la cuenca del Ranco." : "Y personas, comercios y oficios que hacen única la cuenca."}</p>
          {mode === "signup" && <p className="mt-3 text-sm leading-5 text-[#64748B]">Tus datos, solo cuando quieras conectar.</p>}
          <p className="mt-5 text-xs leading-5 text-[#64748B]">Futrono · Lago Ranco · Llifén · Riñinahue · Bahía Coique</p>
        </div>
      </section>
      <section className="flex min-w-0 flex-col justify-center bg-white p-5 sm:p-7 lg:h-full lg:border-l lg:border-slate-200/90 lg:p-6">{children}</section>
    </div>
  </div>;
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

  function changeMode(nextMode: "signin" | "signup") {
    setMode(nextMode);
    const url = new URL(window.location.href);
    if (nextMode === "signup") url.searchParams.set("tab", "signup");
    else url.searchParams.delete("tab");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }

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
    return <AuthCardLayout mode={mode}><div role="status" aria-live="polite" className="flex w-full min-w-0 flex-col items-center gap-5 text-center">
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
        <button type="button" onClick={() => changeMode("signin")} className="w-full rounded-lg border border-[#CBD5E1] px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]">Volver a iniciar sesión</button>
      </div></AuthCardLayout>;
  }

  return <AuthCardLayout mode={mode}><div className="flex w-full min-w-0 flex-col gap-5 lg:gap-3">
      <header><h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">{mode === "signin" ? "Bienvenido de nuevo" : "Quiero explorar Ranco"}</h1><p className="mt-1 text-sm leading-5 text-[#475569]">{mode === "signin" ? "Ingresa a tu cuenta de RancoConecta." : <>Alojamientos, sabores y experiencias locales.<br />Tu próximo buen recuerdo empieza aquí.</>}</p></header>
      <div role="tablist" aria-label="Acceso" className="grid grid-cols-2 rounded-lg bg-[#F8FAFC] p-1">
        <button type="button" role="tab" aria-selected={mode === "signin"} onClick={() => changeMode("signin")} className={`rounded-md px-3 py-2 text-sm font-semibold ${mode === "signin" ? "bg-white text-[#0F172A] shadow-sm" : "text-[#475569]"}`}>Iniciar sesión</button>
        <button type="button" role="tab" aria-selected={mode === "signup"} onClick={() => changeMode("signup")} className={`rounded-md px-3 py-2 text-sm font-semibold ${mode === "signup" ? "bg-white text-[#0F172A] shadow-sm" : "text-[#475569]"}`}>Crear cuenta</button>
      </div>
      {registered && mode === "signin" && <p role="status" className="rounded-md border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-sm text-[#14532D]">Cuenta confirmada. Inicia sesión para continuar.</p>}
      {state.error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
      {state.message && <p role="status" className="rounded-md border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-sm text-[#14532D]">{state.message}</p>}
      <form action={mode === "signin" ? signIn : signUp} className="flex flex-col gap-3 lg:gap-2">
        {mode === "signup" && <label className="grid gap-1.5 text-sm font-medium text-[#0F172A]">Nombre y apellido<div className="relative"><UserRound size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#475569]" /><input name="full_name" autoComplete="name" required minLength={2} maxLength={120} className="w-full rounded-lg border border-[#CBD5E1] py-2 pl-10 pr-3.5 text-sm font-normal focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20" placeholder="Tu nombre" /></div></label>}
        <label className="grid gap-1.5 text-sm font-medium text-[#0F172A]">Correo electrónico<div className="relative"><Mail size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#475569]" /><input name="email" type="email" autoComplete="email" required className="w-full rounded-lg border border-[#CBD5E1] py-2 pl-10 pr-3.5 text-sm font-normal focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20" placeholder="tu@correo.cl" /></div></label>
        <label className="grid gap-1.5 text-sm font-medium text-[#0F172A]">Contraseña<div className="relative"><LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#475569]" /><input name="password" type={showPassword ? "text" : "password"} autoComplete={mode === "signin" ? "current-password" : "new-password"} required minLength={mode === "signup" ? 8 : 1} maxLength={72} className="w-full rounded-lg border border-[#CBD5E1] py-2 pl-10 pr-11 text-sm font-normal focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/20" placeholder={mode === "signin" ? "Ingresa tu contraseña" : "Al menos 8 caracteres"} /><button type="button" aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"} onClick={() => setShowPassword(!showPassword)} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1.5 text-[#475569] hover:text-[#0F172A]">{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
        {mode === "signin" ? <div className="text-right"><Link href="/recuperar" className="text-sm font-medium text-[#15803D] hover:underline">¿Olvidaste tu contraseña?</Link></div> : <div className="space-y-2 rounded-lg bg-[#F8FAFC] p-3 text-sm leading-5 text-[#475569]"><label className="flex items-start gap-2.5"><input type="checkbox" name="terms_accepted" required className="mt-0.5 size-4 rounded border-[#CBD5E1] accent-[#15803D]" /><span>Acepto los <Link href="/terminos" target="_blank" className="font-semibold text-[#15803D] underline">Términos y Condiciones</Link>.</span></label><label className="flex items-start gap-2.5"><input type="checkbox" name="privacy_accepted" required className="mt-0.5 size-4 rounded border-[#CBD5E1] accent-[#15803D]" /><span>He leído y acepto la <Link href="/privacidad" target="_blank" className="font-semibold text-[#15803D] underline">Política de Privacidad</Link>.</span></label><input type="hidden" name="consent_version" value="2026-11" /></div>}
        <input type="hidden" name="next" value={nextPath} />
        <button type="submit" disabled={pending} className="mt-1 w-full rounded-lg bg-[#15803D] py-3 font-semibold text-white transition-colors hover:bg-[#166534] disabled:cursor-wait disabled:opacity-60">{pending ? (mode === "signin" ? "Ingresando…" : "Creando cuenta…") : mode === "signin" ? "Iniciar sesión" : "Crear cuenta"}</button>
      </form>
      <p className="text-center text-sm text-[#475569]">{mode === "signin" ? "¿No tienes una cuenta? " : "¿Ya tienes cuenta? "}<button type="button" onClick={() => changeMode(mode === "signin" ? "signup" : "signin")} className="font-semibold text-[#15803D] hover:underline">{mode === "signin" ? "Regístrate" : "Inicia sesión"}</button></p>
    </div></AuthCardLayout>;
}
