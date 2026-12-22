import type { APIRoute } from 'astro';
import { validateContact } from '../../lib/validate';
import { verifyTurnstile } from '../../lib/turnstile';

export const prerender = false;

export const POST: APIRoute = async (context) => {
  let body: unknown;
  try {
    body = await context.request.json();
  } catch {
    return Response.json({ ok: false, errors: ['Invalid JSON body.'] }, { status: 400 });
  }

  const parsed = validateContact(body);
  if (!parsed.ok) {
    return Response.json({ ok: false, errors: parsed.errors }, { status: 400 });
  }

  const env = (context.locals as any).runtime?.env ?? {};
  const valid = await verifyTurnstile(parsed.value.token, env.TURNSTILE_SECRET_KEY ?? '');
  if (!valid) {
    return Response.json({ ok: false, errors: ['Verification failed.'] }, { status: 400 });
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY ?? ''}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.CONTACT_FROM_EMAIL,
        to: env.CONTACT_TO_EMAIL,
        subject: `Contact from ${parsed.value.name}`,
        reply_to: parsed.value.email,
        text: `Name: ${parsed.value.name}\nEmail: ${parsed.value.email}\n\n${parsed.value.message}`,
      }),
    });
    if (!res.ok) {
      return Response.json({ ok: false, errors: ['Could not send message.'] }, { status: 500 });
    }
  } catch {
    return Response.json({ ok: false, errors: ['Could not send message.'] }, { status: 500 });
  }

  return Response.json({ ok: true }, { status: 200 });
};
