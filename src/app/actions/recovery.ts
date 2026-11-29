"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { AuthActionState } from "@/app/actions/auth";
import { getSiteOrigin } from "@/lib/site-origin";

export async function requestPasswordResetAction(_previous: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const parsed = z.string().trim().email("Ingresa un correo válido.").safeParse(formData.get("email"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Correo inválido." };
  const supabase = await createClient();
  const origin = getSiteOrigin();
  const callback = new URL("/auth/callback", origin);
  callback.searchParams.set("next", "/recuperar?mode=update");
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: callback.toString() });
  return error ? { error: "No pudimos enviar el enlace. Inténtalo de nuevo más tarde." } : { message: "Si existe una cuenta con ese correo, enviaremos un enlace para restablecer la contraseña." };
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
  return error ? { error: "No pudimos actualizar la contraseña. Solicita un enlace nuevo." } : { message: "Contraseña actualizada. Ya puedes iniciar sesión." };
}
