"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSiteOrigin } from "@/lib/site-origin";

export type AuthActionState = { error?: string; message?: string; success?: boolean; redirectTo?: string };

const emailSchema = z.string().trim().email("Ingresa un correo válido.");

export async function signInAction(_previous: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const parsed = z.object({ email: emailSchema, password: z.string().min(1, "Ingresa tu contraseña.") }).safeParse({
    email: formData.get("email"), password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisa tus datos." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "No pudimos iniciar sesión. Revisa tu correo y contraseña." };
  revalidatePath("/", "layout");
  const candidate = String(formData.get("next") ?? "/");
  const isSafePath = candidate.startsWith("/") && !candidate.startsWith("//") && !candidate.includes("\\");
  const redirectTo = isSafePath && !candidate.startsWith("/login") ? candidate : "/";
  return { success: true, redirectTo };
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect("/login");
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

  const supabase = await createClient();
  const origin = getSiteOrigin();
  const callback = new URL("/auth/callback", origin);
  const candidate = parsed.data.next ?? "/";
  const nextPath = candidate.startsWith("/") && !candidate.startsWith("//") && !candidate.includes("\\") ? candidate : "/";
  const afterConfirmation = new URL("/login", origin);
  afterConfirmation.searchParams.set("registered", "1");
  afterConfirmation.searchParams.set("next", nextPath);
  callback.searchParams.set("next", `${afterConfirmation.pathname}${afterConfirmation.search}`);
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: callback.toString(),
      data: { full_name: parsed.data.full_name, terms_accepted: true, privacy_accepted: true },
    },
  });
  return error ? { error: "No pudimos crear la cuenta. Comprueba el correo o inténtalo más tarde." } : { message: "Revisa tu correo para confirmar la cuenta." };
}
