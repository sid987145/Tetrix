import { logInfo } from './logger.js';

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendBookingEmail({ to, booking, type = 'CONFIRMED' }) {
  if (!to) return { sent: false };
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || 'Tetrix Tickets <tickets@tetrix.example.com>';
  const subject = type === 'CANCELLED'
    ? `Booking Cancelled: ${booking.movie?.title} (${booking.code})`
    : `Your Tetrix E-Ticket: ${booking.movie?.title} (${booking.code})`;

  if (!apiKey) {
    logInfo('email.dev_log', { to, code: booking.code, type });
    return { sent: false, mode: 'dev' };
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      html: `<p>Booking <strong>${escapeHtml(booking.code)}</strong> (${escapeHtml(booking.status)}) for <strong>${escapeHtml(booking.movie?.title)}</strong> — Seats: ${escapeHtml((booking.seats || []).join(', '))}.</p>`,
    }),
  });
  return { sent: res.ok };
}
