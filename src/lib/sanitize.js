export function maskEmail(email) {
  const str = String(email || '').trim();
  const at = str.indexOf('@');
  if (at <= 1) return str ? '***' : '';
  const local = str.slice(0, at);
  const domain = str.slice(at);
  return `${local[0]}***${domain}`;
}

export function maskPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 4) return digits ? '****' : '';
  return `${'*'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
}

/**
 * Enforces ownership on account-bound bookings and masks PII on unauthenticated guest lookups.
 */
export function sanitizeBookingForViewer(booking, sessionUser) {
  if (!booking) return { authorized: false, status: 404, booking: null };

  const isOwner = Boolean(
    booking.userId && sessionUser?.id && String(booking.userId) === String(sessionUser.id)
  );

  if (booking.userId && !isOwner) {
    return {
      authorized: false,
      status: sessionUser ? 403 : 401,
      booking: null,
    };
  }

  if (isOwner) {
    return { authorized: true, status: 200, booking };
  }

  // Guest booking: mask email and phone to prevent PII scraping via booking codes
  return {
    authorized: true,
    status: 200,
    booking: {
      ...booking,
      customer: booking.customer
        ? {
            name: booking.customer.name,
            email: maskEmail(booking.customer.email),
            phone: maskPhone(booking.customer.phone),
          }
        : undefined,
    },
  };
}
