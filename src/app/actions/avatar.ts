"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";

export async function updateAvatarAction(formData: FormData) {
  const { supabase, user } = await requireUser("/cuenta");
  const file = formData.get("avatar");
  if (!(file instanceof File) || !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) redirect("/cuenta?error=avatar");
  const path = `${user.id}/${crypto.randomUUID()}.${file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg"}`;
  const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type, upsert: true });
  if (uploadError) redirect("/cuenta?error=avatar");
  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  const { error } = await supabase.from("profiles").update({ avatar_url: data.publicUrl }).eq("id", user.id);
  if (error) redirect("/cuenta?error=avatar");
  redirect("/cuenta?avatar=actualizado");
}
