import { QueryNotice } from "@/components/workspace/QueryNotice";

const errors: Record<string, string> = {
  validation: "Revisa los campos y selecciones antes de guardar.",
  save: "No pudimos guardar los cambios. Vuelve a intentarlo.",
  avatar: "Usa una imagen JPG, PNG o WebP de hasta 5 MB e inténtalo nuevamente.",
  photo: "No pudimos guardar esa fotografía. Usa JPG, PNG o WebP de hasta 8 MB.",
  photo_limit: "El portafolio llegó al máximo de cinco fotografías. Elimina una antes de agregar otra.",
  service: "No pudimos guardar el servicio. Comprueba los datos e inténtalo nuevamente.",
  quote: "No pudimos actualizar la solicitud. Inténtalo nuevamente.",
  review: "No pudimos guardar la respuesta. Inténtalo nuevamente.",
};

const updates: Record<string, string> = {
  ficha: "Cambios de la ficha guardados.",
  avatar: "Foto de perfil del negocio actualizada.",
  avatar_quitado: "Foto de perfil del negocio eliminada.",
  foto: "Portafolio actualizado.",
  servicio: "Servicio actualizado.",
  cotizacion: "Estado de la cotización actualizado.",
  resena: "Respuesta de la reseña guardada.",
};

export function ProviderActionFeedback({ error, updated }: { error?: string; updated?: string }) {
  const errorMessage = error ? errors[error] ?? errors.save : null;
  const updateMessage = updated ? updates[updated] ?? "Cambios guardados correctamente." : null;
  return <div className="space-y-3">{errorMessage && <QueryNotice active param="error" value={error} tone="error">{errorMessage}</QueryNotice>}{updateMessage && <QueryNotice active param="actualizado" value={updated}>{updateMessage}</QueryNotice>}</div>;
}
