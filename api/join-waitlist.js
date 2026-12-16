import { neon } from '@neondatabase/serverless';

/*
 * PLEXO waitlist sign-up (Vercel serverless function).
 *
 * The browser never talks to the database: it posts the form here, and this function writes to
 * Neon using DATABASE_URL, a secret that only lives in Vercel's settings (and your local .env).
 * The reply is only { success } or an error message: the queue number stays in the database.
 *
 * GET just wakes the database (Neon sleeps after a few idle minutes), so the form can call it
 * when it opens and the actual sign-up is quick.
 */

const OCCUPATIONS = ['Student', 'Working Individual', 'Other'];
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const FAILED = 'Could not complete registration. Please try again.';

const reply = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
};

const readBody = (req) => {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
};

export default async function handler(req, res) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('join-waitlist: DATABASE_URL is not set');
    return reply(res, 500, { success: false, error: FAILED });
  }
  const sql = neon(url);

  if (req.method === 'GET') {
    try { await sql`select 1`; } catch { /* waking is best-effort */ }
    res.statusCode = 204;
    res.setHeader('Cache-Control', 'no-store');
    return res.end();
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return reply(res, 405, { success: false, error: 'Method not allowed.' });
  }

  const body = readBody(req);

  // Invisible bot trap: humans never fill it. Pretend it worked and store nothing.
  if (body.honeypot) return reply(res, 200, { success: true, isSpam: true });

  const fullName = String(body.fullName ?? '').trim().slice(0, 80);
  const email = String(body.email ?? '').trim().toLowerCase().slice(0, 254);
  const phone = String(body.phone ?? '').trim().slice(0, 20);
  const age = Number.parseInt(body.age, 10);
  const occupation = OCCUPATIONS.includes(body.occupation) ? body.occupation : 'Student';

  if (fullName.length < 2 || !EMAIL_RE.test(email) || phone.replace(/\D/g, '').length < 10 || phone.length > 16 || !Number.isFinite(age) || age > 120) {
    return reply(res, 200, { success: false, error: 'Invalid submission data. Please verify your details.' });
  }
  if (age < 18) return reply(res, 200, { success: false, error: 'PLEXO is for people aged 18 and over.' });

  try {
    await sql`
      insert into public.waitlist (full_name, email, phone, age, occupation)
      values (${fullName}, ${email}, ${phone}, ${age}, ${occupation})`;
    return reply(res, 200, { success: true });
  } catch (err) {
    if (err?.code === '23505') return reply(res, 200, { success: false, error: 'This email is already registered on the waitlist!' });
    if (err?.code === '23514') return reply(res, 200, { success: false, error: 'Invalid submission data. Please verify your details.' });
    console.error('join-waitlist insert failed:', err?.code, err?.message);
    return reply(res, 500, { success: false, error: FAILED });
  }
}
