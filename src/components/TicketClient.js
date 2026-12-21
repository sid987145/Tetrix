'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Calendar, Clock, MapPin, Printer, XCircle } from 'lucide-react';
import TicketQR from '@/components/TicketQR';
import { useToast } from '@/components/ToastProvider';

export default function TicketClient({ initialBooking }) {
  const { showToast } = useToast();
  const [booking, setBooking] = useState(initialBooking);
  const [cancelling, setCancelling] = useState(false);
  const code = booking.code || booking.bookingCode;

  const handleCancel = async () => {
    setCancelling(true);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(code)}/cancel`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        showToast?.(data.message || 'Could not cancel booking', 'error');
        return;
      }
      setBooking(data.booking);
      showToast?.('Booking cancelled and seats released.');
    } catch {
      showToast?.('Network error cancelling booking', 'error');
    } finally {
      setCancelling(false);
    }
  };

  const isCancelled = booking.status === 'CANCELLED';

  return (
    <div className="max-w-2xl mx-auto px-4 py-10 space-y-6 animate-apple-enter">
      <div className="flex items-center justify-between no-print">
        <Link href="/tickets" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white">
          <ArrowLeft className="w-4 h-4" /> My Tickets
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl bg-[#192236] hover:bg-white/10 border border-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Print / PDF
          </button>
          {!isCancelled && (
            <button
              type="button"
              disabled={cancelling}
              onClick={handleCancel}
              className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-xs font-bold text-rose-300 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5" /> {cancelling ? 'Cancelling...' : 'Cancel Ticket'}
            </button>
          )}
        </div>
      </div>

      <article className="print-ticket rounded-3xl bg-[#121826] border border-white/15 overflow-hidden shadow-2xl">
        <div className="p-6 sm:p-8 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                isCancelled ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'
              }`}>
                {booking.status || 'CONFIRMED'}
              </span>
              <h1 className="text-2xl font-extrabold text-white mt-2">{booking.movie?.title}</h1>
              <p className="text-xs text-slate-400 mt-0.5">
                {booking.movie?.certificate} · {booking.show?.format} · {booking.movie?.language}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Booking Code</p>
              <p className="text-lg font-black text-[#f84464] tracking-wider">{code}</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 text-xs bg-[#192236]/80 rounded-2xl p-4 border border-white/[0.06]">
            <div className="flex items-center gap-2 text-slate-200">
              <MapPin className="w-4 h-4 text-[#f84464] shrink-0" />
              <span>{booking.show?.cinemaName}, {booking.show?.cinemaLocation}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-200">
              <Calendar className="w-4 h-4 text-[#f84464] shrink-0" />
              <span>{booking.show?.dateIso}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-200">
              <Clock className="w-4 h-4 text-[#f84464] shrink-0" />
              <span>{booking.show?.time}</span>
            </div>
          </div>
        </div>

        <div className="relative border-t border-dashed border-white/15 my-1">
          <span className="ticket-notch-left" />
          <span className="ticket-notch-right" />
        </div>

        <div className="p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-xs w-full sm:w-auto">
            <p className="text-slate-400">
              Seats: <strong className="text-white text-sm">{(booking.seats || []).join(', ')}</strong>
            </p>
            <p className="text-slate-400">
              Attendee: <strong className="text-white">{booking.customer?.name}</strong> ({booking.customer?.email})
            </p>
            <p className="text-slate-400">
              Payment: <strong className="text-white">{booking.payment?.method} · {booking.payment?.status}</strong>
            </p>
            <p className="text-base font-extrabold text-white pt-1">
              Total Paid: ₹{booking.pricing?.total ?? 0}
            </p>
          </div>
          <TicketQR value={code} size={140} />
        </div>
      </article>
    </div>
  );
}
