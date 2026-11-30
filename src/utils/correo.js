// Envío de correos con la API de Brevo (plan gratuito). Se usa HTTPS porque el plan
// gratis de Render no deja enviar por SMTP. Si faltan BREVO_API_KEY o CORREO_REMITENTE,
// el mensaje se escribe en la consola del servidor (útil en desarrollo).
import { config } from "../config/env.js";

export async function enviarCorreo({ para, asunto, texto }) {
  const { apiKeyBrevo, remitente } = config.correo;
  if (!apiKeyBrevo || !remitente) {
    console.log(`[correo sin configurar] Para: ${para} · ${asunto}\n${texto}`);
    return;
  }
  try {
    const respuesta = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": apiKeyBrevo, "Content-Type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { name: "ReservaUL", email: remitente },
        to: [{ email: para }],
        subject: asunto,
        textContent: texto,
      }),
    });
    if (!respuesta.ok) console.error(`No se pudo enviar el correo (${respuesta.status}): ${await respuesta.text()}`);
  } catch (error) {
    // Un fallo del proveedor no debe revelar al cliente si el correo existe.
    console.error("No se pudo enviar el correo:", error.message);
  }
}
