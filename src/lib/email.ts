import "server-only";

type Email = { to: string; subject: string; text: string };

/**
 * Sends an email through Resend (https://resend.com) when RESEND_API_KEY and EMAIL_FROM are set.
 * It uses plain fetch, so it works on Node and on Cloudflare Workers alike.
 * Without those settings (local development) the email is printed to the server log instead,
 * so password reset links can still be followed.
 */
export async function sendEmail({ to, subject, text }: Email) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    console.log(`\n[email] No email provider configured; this would have been sent:\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, text }),
  });
  if (!res.ok) console.error(`[email] Resend refused the email to ${to}: ${res.status} ${await res.text()}`);
}

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
