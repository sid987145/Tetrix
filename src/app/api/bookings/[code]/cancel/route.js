import { NextResponse } from 'next/server';
import { cancelBooking, getBookingByCode } from '@/lib/store';
import { getSessionUser } from '@/lib/auth';
import { sendBookingEmail } from '@/lib/email';
import { isSameOriginRequest, isValidBookingCode, normalizeBookingCode } from '@/lib/security';

export async function POST(request, { params }) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ success: false, message: 'Forbidden origin.' }, { status: 403 });
  }
  const { code } = await params;
  const normalized = normalizeBookingCode(code);
  if (!isValidBookingCode(normalized)) {
    return NextResponse.json({ success: false, message: 'Invalid booking code format.' }, { status: 400 });
  }

  const existing = await getBookingByCode(normalized);
  if (!existing) {
    return NextResponse.json({ success: false, message: 'Booking not found.' }, { status: 404 });
  }

  // IDOR protection: if booking belongs to a registered user, require matching authenticated session
  if (existing.userId) {
    const sessionUser = await getSessionUser();
    if (!sessionUser || sessionUser.id !== existing.userId) {
      return NextResponse.json({ success: false, message: 'Unauthorized to cancel this booking.' }, { status: 403 });
    }
  }

  if (existing.status === 'CANCELLED') {
    return NextResponse.json({ success: true, booking: existing, alreadyCancelled: true });
  }
  const booking = await cancelBooking(normalized);
  if (booking?.customer?.email) {
    sendBookingEmail({ to: booking.customer.email, booking, type: 'CANCELLED' }).catch(() => {});
  }
  return NextResponse.json({ success: true, booking });
}
