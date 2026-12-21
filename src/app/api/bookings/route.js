import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getMovieById } from '@/lib/movies';
import { decodeShowId, getPreSeededBookedSeats, calculatePricing } from '@/lib/seatMap';
import { createBooking, listBookings } from '@/lib/store';
import { MAX_SEATS_PER_BOOKING } from '@/lib/constants';
import { isRazorpayConfigured, verifyRazorpayPaymentSignature } from '@/lib/payments';
import { sendBookingEmail } from '@/lib/email';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';
import { isSameOriginRequest, isValidEmail, normalizeEmail, sanitizePlainString, sanitizeSeatList } from '@/lib/security';

export const dynamic = 'force-dynamic';

// Fixed IDOR: Strictly scope to authenticated session user (never allow arbitrary ?email= lookup)
export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json({ success: true, bookings: [] });
    }
    const bookings = await listBookings({ userId: sessionUser.id });
    return NextResponse.json({ success: true, bookings }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    logError('bookings.get_failed', err);
    return NextResponse.json({ success: false, message: 'Failed to retrieve bookings.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json({ success: false, message: 'Forbidden origin.' }, { status: 403 });
    }
    const rl = await checkRateLimit(`book:${getClientIp(request)}`, { limit: 20, windowMs: 60_000 });
    if (!rl.allowed) {
      return NextResponse.json({ success: false, message: 'Too many booking attempts. Please wait.' }, { status: 429 });
    }

    const body = await request.json();
    const {
      showId,
      seats,
      snacks = [],
      promoCode = '',
      sessionId,
      customer,
      paymentMethod = 'UPI',
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    } = body || {};

    if (!showId || !Array.isArray(seats) || seats.length === 0) {
      return NextResponse.json({ success: false, message: 'Show and at least one seat are required.' }, { status: 400 });
    }
    if (seats.length > MAX_SEATS_PER_BOOKING) {
      return NextResponse.json({ success: false, message: `Maximum ${MAX_SEATS_PER_BOOKING} seats per booking.` }, { status: 400 });
    }

    const name = sanitizePlainString(customer?.name, 100);
    const email = normalizeEmail(customer?.email);
    const phone = sanitizePlainString(customer?.phone, 24);

    if (!name || name.length < 2) {
      return NextResponse.json({ success: false, message: 'Please enter a valid attendee name.' }, { status: 400 });
    }
    if (!isValidEmail(email)) {
      return NextResponse.json({ success: false, message: 'Please enter a valid email address.' }, { status: 400 });
    }
    if (!phone || phone.replace(/\D/g, '').length < 8) {
      return NextResponse.json({ success: false, message: 'Please enter a valid phone number.' }, { status: 400 });
    }

    if (isRazorpayConfigured()) {
      const verified = verifyRazorpayPaymentSignature({
        orderId: razorpayOrderId,
        paymentId: razorpayPaymentId,
        signature: razorpaySignature,
      });
      if (!verified) {
        return NextResponse.json({ success: false, message: 'Payment verification failed.' }, { status: 400 });
      }
    } else if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_CHECKOUT !== 'true') {
      return NextResponse.json(
        { success: false, message: 'Payment gateway not configured. Configure Razorpay keys or set ALLOW_DEMO_CHECKOUT=true for staging.' },
        { status: 503 }
      );
    }

    const show = decodeShowId(showId);
    if (!show) {
      return NextResponse.json({ success: false, message: 'Invalid show identifier.' }, { status: 400 });
    }

    const uniqueSeats = sanitizeSeatList(seats, MAX_SEATS_PER_BOOKING);
    if (uniqueSeats.length === 0 || uniqueSeats.length > MAX_SEATS_PER_BOOKING) {
      return NextResponse.json({ success: false, message: 'Invalid seat identifiers provided.' }, { status: 400 });
    }
    const pricing = calculatePricing(uniqueSeats, show.format, snacks, promoCode);
    const { movie } = await getMovieById(show.movieId);
    const sessionUser = await getSessionUser();
    const seededBooked = getPreSeededBookedSeats(showId);

    const result = await createBooking(
      {
        showId,
        userId: sessionUser?.id || null,
        movie: {
          id: movie?.id || show.movieId,
          title: movie?.title || 'Featured Screening',
          poster: movie?.poster || '',
          certificate: movie?.certificate || 'UA',
          language: movie?.language || 'English',
          runtime: movie?.runtime || '2h 15m',
          accent: movie?.accent || '#f84464',
        },
        show: {
          cinemaName: show.cinemaName,
          cinemaLocation: show.cinemaLocation,
          screenName: show.screenName,
          format: show.format,
          dateIso: show.dateIso,
          time: show.time,
        },
        seats: uniqueSeats,
        pricing,
        customer: { name, email, phone },
        payment: {
          method: ['UPI', 'CARD', 'NETBANKING'].includes(paymentMethod) ? paymentMethod : 'UPI',
          status: isRazorpayConfigured() ? 'PAID' : 'PAID (DEMO)',
          transactionRef: razorpayPaymentId || `PAY-${Date.now().toString(36).toUpperCase()}`,
        },
      },
      sessionId || 'direct',
      seededBooked
    );

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: 'Sorry, one or more seats were just booked by someone else.', conflicts: result.conflicts },
        { status: 409 }
      );
    }

    sendBookingEmail({ to: email, booking: result.booking, type: 'CONFIRMED' }).catch(() => {});
    return NextResponse.json({ success: true, booking: result.booking }, { status: 201 });
  } catch (err) {
    logError('bookings.post_failed', err);
    return NextResponse.json({ success: false, message: 'Booking failed. Please try again.' }, { status: 500 });
  }
}
