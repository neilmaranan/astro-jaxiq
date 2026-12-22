const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readString(body: unknown, key: string): string {
  if (!body || typeof body !== 'object') return '';
  const value = (body as Record<string, unknown>)[key];
  return typeof value === 'string' ? value : '';
}

export interface ContactValue {
  name: string;
  email: string;
  message: string;
  token: string;
}

export function validateContact(
  body: unknown,
):
  | { ok: true; value: ContactValue }
  | { ok: false; errors: string[] } {
  const name = readString(body, 'name').trim();
  const email = readString(body, 'email').trim();
  const message = readString(body, 'message').trim();
  const token = readString(body, 'token').trim();
  const errors: string[] = [];

  if (name.length < 1 || name.length > 100) errors.push('Name must be 1-100 characters.');
  if (!EMAIL_RE.test(email)) errors.push('Enter a valid email address.');
  if (message.length < 1 || message.length > 5000) errors.push('Message must be 1-5000 characters.');
  if (!token) errors.push('Verification token is required.');

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { name, email, message, token } };
}
