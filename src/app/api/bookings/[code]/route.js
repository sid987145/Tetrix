import { NextResponse } from 'next/server';
import { getBookingByCode } from '@/lib/store';
import { isValidBookingCode, normalizeBookingCode } from '@/lib/security';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const { code } = await params;
  const normalized = normalizeBookingCode(code);
  if (!isValidBookingCode(normalized)) {
    return NextResponse.json({ success: false, message: 'Invalid booking code format.' }, { status: 400 });
  }
  const booking = await getBookingByCode(normalized);
  if (!booking) {
    return NextResponse.json({ success: false, message: 'Booking not found.' }, { status: 404 });
  }
  return NextResponse.json({ success: true, booking });
}
