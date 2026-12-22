import type { APIRoute } from 'astro';
import { validateGuestbook } from '../../lib/validate';
import { verifyTurnstile } from '../../lib/turnstile';

export const prerender = false;

export const GET: APIRoute = async (context) => {
  const env = (context.locals as any).runtime?.env ?? {};
  if (!env.DB) return Response.json([], { status: 200 });
  try {
    const { results } = await env.DB.prepare(
      'SELECT id, name, message, created_at FROM guestbook WHERE approved = 1 ORDER BY created_at DESC LIMIT 100',
    ).all();
    return Response.json(results ?? [], { status: 200 });
  } catch {
    return Response.json([], { status: 200 });
  }
};

export const POST: APIRoute = async (context) => {
  let body: unknown;
  try {
    body = await context.request.json();
  } catch {
    return Response.json({ ok: false, errors: ['Invalid JSON body.'] }, { status: 400 });
  }

  const parsed = validateGuestbook(body);
  if (!parsed.ok) {
    return Response.json({ ok: false, errors: parsed.errors }, { status: 400 });
  }

  const env = (context.locals as any).runtime?.env ?? {};
  const valid = await verifyTurnstile(parsed.value.token, env.TURNSTILE_SECRET_KEY ?? '');
  if (!valid) {
    return Response.json({ ok: false, errors: ['Verification failed.'] }, { status: 400 });
  }

  if (!env.DB) {
    return Response.json({ ok: false, errors: ['Guestbook is unavailable.'] }, { status: 500 });
  }

  try {
    await env.DB.prepare('INSERT INTO guestbook (name, message, approved) VALUES (?, ?, 0)')
      .bind(parsed.value.name, parsed.value.message)
      .run();
  } catch {
    return Response.json({ ok: false, errors: ['Could not save entry.'] }, { status: 500 });
  }

  return Response.json({ ok: true, pending: true }, { status: 201 });
};
