const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

// Envía el correo con el enlace de recuperación mediante Brevo
export async function sendResetPasswordEmail(toEmail: string, resetUrl: string) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.EMAIL_SENDER;
  const senderName = process.env.EMAIL_SENDER_NAME || "Rendimium";

  if (!apiKey || !senderEmail) {
    throw new Error("Faltan BREVO_API_KEY o EMAIL_SENDER en el entorno");
  }

  const response = await fetch(BREVO_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key": apiKey,
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: toEmail }],
      subject: "Restablecer contraseña en Rendimium",
      htmlContent: `
        <p>Has solicitado restablecer tu contraseña en <strong>Rendimium</strong>.</p>
        <p><a href="${resetUrl}">Restablecer contraseña</a></p>
        <p>Este enlace caduca en 1 hora. Si no lo solicitaste, ignora este mensaje.</p>
      `,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Error al enviar correo con Brevo (${response.status}): ${errorText}`);
  }
}