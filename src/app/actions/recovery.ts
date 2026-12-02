"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AuthActionState } from "@/app/actions/auth";
import { getAuthCallbackOrigin } from "@/app/actions/auth";

export async function requestPasswordResetAction(_previous: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const parsed = z.string().trim().email("Ingresa un correo válido.").safeParse(formData.get("email"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Correo inválido." };
  const supabase = await createClient();
  const origin = await getAuthCallbackOrigin();
  if (!origin) return { error: "No pudimos determinar el dominio del enlace. Inténtalo más tarde." };
  const callback = new URL("/auth/callback", origin);
  callback.searchParams.set("next", "/actualizar-contrasena");
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: callback.toString() });
  return error
    ? { error: "No pudimos enviar el enlace. Inténtalo de nuevo más tarde." }
    : {
        email: parsed.data,
        cooldownUntil: Date.now() + 60_000,
        message: "Si existe una cuenta con ese correo, enviaremos un enlace para restablecer la contraseña.",
      };
}

export async function updatePasswordAction(_previous: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const parsed = z.object({
    password: z.string().min(8, "Usa una contraseña de al menos 8 caracteres.").max(72),
    confirmation: z.string(),
  }).refine((value) => value.password === value.confirmation, { path: ["confirmation"], message: "Las contraseñas no coinciden." }).safeParse({
    password: formData.get("password"), confirmation: formData.get("confirmation"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisa la contraseña." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "El enlace ya no es válido. Solicita uno nuevo." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: "No pudimos actualizar la contraseña. Solicita un enlace nuevo." };
  redirect("/cuenta?password=actualizada");
}
