import { moderateReviewAction } from "@/app/actions/sprint3";
import { SubmitButton } from "@/components/workspace/SubmitButton";

type ReviewContext = {
  resena_q?: string;
  resena_proveedor_q?: string;
  resena_estado?: string;
  resena_rating?: string;
  resena_orden?: string;
  resena_proveedor?: string;
  resena_qa?: string;
  resena_pagina?: string;
  resena_limite?: string;
};

export function ReviewVisibilityActionForm({ reviewId, isVisible, context = {}, compact = false }: { reviewId: string; isVisible: boolean; context?: ReviewContext; compact?: boolean }) {
  return <form action={moderateReviewAction} className="shrink-0">
    <input type="hidden" name="review_id" value={reviewId} />
    <input type="hidden" name="visible" value={String(!isVisible)} />
    <input type="hidden" name="return_to" value="/admin/resenas" />
    {Object.entries(context).map(([key, value]) => value ? <input key={key} type="hidden" name={key} value={value} /> : null)}
    <SubmitButton tone={isVisible ? "secondary" : "primary"} pendingLabel={isVisible ? "Ocultando…" : "Restaurando…"} confirmMessage={isVisible ? "¿Ocultar esta reseña? Dejará de aparecer en la ficha pública." : "¿Volver a mostrar esta reseña en la ficha pública?"} className={compact ? "min-h-9 px-3 py-2 text-xs" : "min-h-10"}>{isVisible ? "Ocultar" : "Restaurar"}</SubmitButton>
  </form>;
}
