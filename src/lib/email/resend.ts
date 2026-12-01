import { cleanEnvValue } from "@/lib/supabase/env";

type Mail = { to: string; subject: string; html: string };
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

async function send(mail: Mail): Promise<boolean> {
  const key = cleanEnvValue(process.env.RESEND_API_KEY);
  if (!key) { if (process.env.NODE_ENV !== "production") console.info("RESEND_API_KEY ausente: correo omitido", mail.subject); return false; }
  try {
    const from = cleanEnvValue(process.env.RESEND_FROM_EMAIL) ?? "RancoConecta <avisos@rancoconecta.cl>";
    const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ from, to: mail.to, subject: mail.subject, html: mail.html }) });
    return response.ok;
  } catch { return false; }
}

function template(title: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#f8fafc;font-family:Arial,sans-serif;color:#0f172a"><table role="presentation" width="100%"><tr><td align="center" style="padding:32px 12px"><table role="presentation" width="100%" style="max-width:600px;background:#fff;border:1px solid #e2e8f0;border-radius:16px"><tr><td style="padding:32px"><p style="color:#15803d;font-weight:bold">RancoConecta</p><h1 style="font-size:22px">${title}</h1><div style="font-size:15px;line-height:1.7;color:#475569">${body}</div></td></tr></table><p style="font-size:12px;color:#64748b">Cuenca del Lago Ranco</p></td></tr></table></body></html>`;
}

export const sendNewQuote = (to: string, business: string) => send({ to, subject: "Recibiste una solicitud de cotización", html: template("Nueva cotización", `<p>${escapeHtml(business)} recibió una nueva solicitud. Ingresa a tu panel para revisar los detalles y responder.</p>`) });
export const sendQuoteUpdate = (to: string, business: string, status: string) => send({ to, subject: "Actualización de tu cotización", html: template("Tu solicitud fue actualizada", `<p>${escapeHtml(business)} actualizó el estado de tu solicitud a <strong>${escapeHtml(status)}</strong>.</p>`) });
export const sendReviewReply = (to: string, business: string) => send({ to, subject: "El proveedor respondió a tu reseña", html: template("Respuesta a tu reseña", `<p>${escapeHtml(business)} respondió a tu reseña. Puedes consultar la ficha para ver el mensaje.</p>`) });
export const sendVerificationNotice = (to: string, business: string, approved: boolean) => send({ to, subject: approved ? "Tu negocio fue verificado" : "Actualización de la verificación de tu negocio", html: template(approved ? "Negocio verificado" : "Verificación actualizada", `<p>La revisión de <strong>${escapeHtml(business)}</strong> terminó. Estado: ${approved ? "aprobado" : "rechazado"}.</p>`) });
export const sendPaymentReceipt = (data: { to: string; name: string; business: string; amount: number; plan: string; paymentId: string; paidAt: string }) => {
  const date = escapeHtml(new Intl.DateTimeFormat("es-CL", { dateStyle: "long", timeStyle: "short", timeZone: "America/Santiago" }).format(new Date(data.paidAt)));
  return send({ to: data.to, subject: "Pago recibido y membresía activada", html: template("Comprobante de membresía", `<p>Hola ${escapeHtml(data.name)}, confirmamos el pago y activamos la membresía de ${escapeHtml(data.business)}.</p><table role="presentation" style="border-collapse:collapse;width:100%"><tr><td style="padding:8px 0">Plan</td><td style="padding:8px 0;text-align:right"><strong>${escapeHtml(data.plan)}</strong></td></tr><tr><td style="padding:8px 0">Monto</td><td style="padding:8px 0;text-align:right"><strong>$${data.amount.toLocaleString("es-CL")} CLP</strong></td></tr><tr><td style="padding:8px 0">Fecha</td><td style="padding:8px 0;text-align:right">${date}</td></tr><tr><td style="padding:8px 0">ID de pago Mercado Pago</td><td style="padding:8px 0;text-align:right"><strong>${escapeHtml(data.paymentId)}</strong></td></tr></table>`) });
};
