import { NextResponse } from 'next/server';
import { MAX_SEATS_PER_BOOKING } from '@/lib/constants';
import { decodeShowId, getPreSeededBookedSeats } from '@/lib/seatMap';
import { lockSeats, releaseSeats } from '@/lib/store';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';
import { isSameOriginRequest, sanitizeSeatList } from '@/lib/security';

export async function POST(request) {
  try {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json({ success: false, message: 'Forbidden origin.' }, { status: 403 });
    }
    const rl = await checkRateLimit(`holds:${getClientIp(request)}`, { limit: 40, windowMs: 60_000 });
    if (!rl.allowed) {
      return NextResponse.json({ success: false, message: 'Too many hold requests. Please slow down.' }, { status: 429 });
    }
    const { showId, seats, sessionId = 'guest' } = await request.json();
    const cleanSeats = sanitizeSeatList(seats, MAX_SEATS_PER_BOOKING);
    if (!showId || !decodeShowId(showId) || cleanSeats.length === 0 || cleanSeats.length > MAX_SEATS_PER_BOOKING) {
      return NextResponse.json({ success: false, message: `Select 1 to ${MAX_SEATS_PER_BOOKING} valid seats.` }, { status: 400 });
    }
    const seeded = getPreSeededBookedSeats(showId);
    const result = await lockSeats({ showId, seats: cleanSeats, sessionId: String(sessionId).slice(0, 64), seededOccupied: seeded });
    if (!result.ok) {
      return NextResponse.json({ success: false, message: 'One or more seats are unavailable.', conflicts: result.conflicts }, { status: 409 });
    }
    return NextResponse.json({ success: true, showId, seats: result.seats, expiresAt: result.expiresAt });
  } catch (err) {
    logError('holds.post_failed', err);
    return NextResponse.json({ success: false, message: 'Failed to lock seats.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  const { searchParams } = new URL(request.url);
  const showId = searchParams.get('showId');
  const sessionId = searchParams.get('sessionId') || 'guest';
  if (!showId) return NextResponse.json({ success: false, message: 'showId is required.' }, { status: 400 });
  await releaseSeats({ showId, sessionId });
  return NextResponse.json({ success: true, released: true });
}
