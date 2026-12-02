"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSiteOrigin } from "@/lib/site-origin";
import { headers } from "next/headers";

export type AuthActionState = { error?: string; message?: string; success?: boolean; redirectTo?: string; email?: string; requiresEmailConfirmation?: boolean };

const emailSchema = z.string().trim().email("Ingresa un correo válido.");

async function getAuthCallbackOrigin() {
  const requestHeaders = await headers();
  const forwardedHost = requestHeaders.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || requestHeaders.get("host")?.trim();
  const isProduction = process.env.NODE_ENV === "production";
  const safeHost = host && /^[a-z0-9.-]+(?::\d{1,5})?$/i.test(host) && (!isProduction || !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host));

  if (safeHost) {
    const forwardedProto = requestHeaders.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
    const protocol = isProduction ? "https" : forwardedProto === "http" || forwardedProto === "https" ? forwardedProto : host.startsWith("localhost") ? "http" : "https";
    return `${protocol}://${host}`;
  }

  const fallback = getSiteOrigin();
  if (isProduction && new URL(fallback).hostname === "localhost") return null;
  return fallback;
}

export async function signInAction(_previous: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const parsed = z.object({ email: emailSchema, password: z.string().min(1, "Ingresa tu contraseña.") }).safeParse({
    email: formData.get("email"), password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisa tus datos." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "No pudimos iniciar sesión. Revisa tu correo y contraseña." };
  const candidate = String(formData.get("next") ?? "/");
  const isSafePath = candidate.startsWith("/") && !candidate.startsWith("//") && !candidate.includes("\\");
  const redirectTo = isSafePath && !candidate.startsWith("/login") ? candidate : "/";
  return { success: true, redirectTo };
}

export async function signOutAction() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) return { error: "No pudimos cerrar la sesión. Inténtalo de nuevo." };
  return { success: true };
}

export async function signUpAction(_previous: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const parsed = z.object({
    full_name: z.string().trim().min(2, "Ingresa tu nombre.").max(120),
    email: emailSchema,
    password: z.string().min(8, "Usa una contraseña de al menos 8 caracteres.").max(72),
    terms_accepted: z.literal("on", { error: "Debes aceptar los Términos." }),
    privacy_accepted: z.literal("on", { error: "Debes aceptar la Política de Privacidad." }),
    next: z.string().max(2048).optional(),
  }).safeParse({
    full_name: formData.get("full_name"), email: formData.get("email"), password: formData.get("password"),
    terms_accepted: formData.get("terms_accepted"), privacy_accepted: formData.get("privacy_accepted"),
    next: formData.get("next") ? String(formData.get("next")) : undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisa tus datos." };

  const origin = await getAuthCallbackOrigin();
  if (!origin) return { error: "No pudimos determinar el dominio del enlace de confirmación. Inténtalo más tarde." };
  const supabase = await createClient();
  const candidate = parsed.data.next ?? "/";
  const nextPath = candidate.startsWith("/") && !candidate.startsWith("//") && !candidate.includes("\\") ? candidate : "/";
  const callback = new URL("/auth/callback", origin);
  callback.searchParams.set("next", nextPath);
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: callback.toString(),
      data: { full_name: parsed.data.full_name, terms_accepted: true, privacy_accepted: true },
    },
  });
  if (error) return { error: "No pudimos crear la cuenta. Comprueba el correo o inténtalo más tarde." };
  if (data.session) return { success: true, redirectTo: nextPath };
  return { success: true, email: parsed.data.email, requiresEmailConfirmation: true };
}
