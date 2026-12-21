import { NextResponse } from 'next/server';
import { decodeShowId, getAllSeatMeta, getPreSeededBookedSeats } from '@/lib/seatMap';
import { getShowOccupancy } from '@/lib/store';
import { SEAT_TIERS } from '@/lib/constants';
import { logError } from '@/lib/logger';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  try {
    const { showId } = await params;
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId') || 'guest';

    const show = decodeShowId(showId);
    if (!show) {
      return NextResponse.json({ success: false, message: 'Invalid showId.' }, { status: 400 });
    }

    const seededBooked = getPreSeededBookedSeats(showId);
    const live = await getShowOccupancy(showId, sessionId);
    const booked = [...new Set([...seededBooked, ...(live.booked || [])])];
    const seatMeta = getAllSeatMeta(show.format);

    return NextResponse.json({
      success: true,
      show,
      tiers: SEAT_TIERS,
      seatMeta,
      booked,
      heldByOthers: live.heldByOthers || [],
      heldByMe: live.heldByUser || live.heldByMe || [],
      myHoldExpiresAt: live.holdExpiresAt || live.myHoldExpiresAt || null,
    });
  } catch (err) {
    logError('seats.get_failed', err);
    return NextResponse.json({ success: false, message: 'Failed to load seat map.' }, { status: 500 });
  }
}
