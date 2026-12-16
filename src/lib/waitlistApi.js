/*
 * Talks to our own sign-up endpoint (/api/join-waitlist), which writes to the Neon database.
 * No database address or key ever reaches the browser.
 */
const ENDPOINT = '/api/join-waitlist';
const FAILED = 'Could not complete registration. Please try again.';

export async function submitWaitlistEntry({ fullName, email, phone, age, occupation, honeypot }) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName, email, phone, age, occupation, honeypot }),
  });
  let data = null;
  try { data = await res.json(); } catch { /* not JSON: treated as a failure below */ }
  if (data && typeof data.success === 'boolean') return data;
  return { success: false, error: FAILED };
}

// Neon's free plan sleeps after a few idle minutes. A quick hello when the form opens wakes it,
// so the real sign-up a few seconds later doesn't wait for it. At most once a minute.
let lastWake = 0;
export function wakeWaitlist() {
  if (typeof fetch === 'undefined' || Date.now() - lastWake < 60_000) return;
  lastWake = Date.now();
  fetch(ENDPOINT, { method: 'GET', keepalive: true }).catch(() => {});
}
