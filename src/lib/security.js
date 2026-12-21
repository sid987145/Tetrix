// Defense-in-depth input validation, NoSQL injection defense, and CSRF protection

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
const BOOKING_CODE_RE = /^TX-[A-Z0-9]{6}$/;
const SEAT_ID_RE = /^[A-J](?:[1-9]|1[0-4])$/;

export function isValidEmail(email) {
  return typeof email === 'string' && email.length <= 254 && EMAIL_RE.test(email.trim().toLowerCase());
}

export function normalizeEmail(email) {
  if (typeof email !== 'string') return '';
  return email.trim().toLowerCase();
}

export function isValidBookingCode(code) {
  if (typeof code !== 'string') return false;
  return BOOKING_CODE_RE.test(code.trim().toUpperCase());
}

export function normalizeBookingCode(code) {
  if (typeof code !== 'string') return '';
  return code.trim().toUpperCase();
}

export function isValidSeatId(seatId) {
  return typeof seatId === 'string' && SEAT_ID_RE.test(seatId.trim().toUpperCase());
}

export function sanitizeSeatList(seats, maxCount = 8) {
  if (!Array.isArray(seats)) return [];
  const clean = [];
  const seen = new Set();
  for (const s of seats) {
    if (typeof s !== 'string') continue;
    const norm = s.trim().toUpperCase();
    if (!SEAT_ID_RE.test(norm) || seen.has(norm)) continue;
    seen.add(norm);
    clean.push(norm);
    if (clean.length > maxCount) break;
  }
  return clean.sort();
}

export function sanitizePlainString(val, maxLen = 120) {
  if (typeof val !== 'string') return '';
  // Strip control characters and null bytes
  return val.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, maxLen);
}

/**
 * Verifies same-origin for state-changing cookie-authenticated requests (CSRF defense).
 * Allows requests with no Origin header (curl/server-to-server/webhooks) unless strictly required.
 */
export function isSameOriginRequest(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  if (!host) return true;
  try {
    const originHost = new URL(origin).host;
    return originHost.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}
