'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, Ticket } from 'lucide-react';
import { useToast } from '@/components/ToastProvider';

export default function MyTicketsClient() {
  const router = useRouter();
  const { showToast } = useToast();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lookupCode, setLookupCode] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/bookings', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : { bookings: [] }))
      .then((d) => setBookings(d.bookings || []))
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const handleLookup = async (e) => {
    e.preventDefault();
    const code = lookupCode.trim().toUpperCase();
    if (!code) return;
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(code)}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        showToast?.(data.message || `Booking ${code} not found.`, 'error');
        return;
      }
      router.push(`/tickets/${code}`);
    } catch {
      showToast?.('Failed to look up booking', 'error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-8 animate-apple-enter">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <Ticket className="w-6 h-6 text-[#f84464]" /> My Tickets
          </h1>
          <p className="text-xs text-slate-400">View your confirmed e-tickets or look up a guest booking code.</p>
        </div>
        <form onSubmit={handleLookup} className="flex gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value.toUpperCase())}
              placeholder="Lookup code (e.g. TX-...)"
              className="h-9 pl-8 pr-3 rounded-xl bg-[#121826] border border-white/15 text-xs text-white placeholder:text-slate-500"
            />
          </div>
          <button type="submit" className="px-4 h-9 rounded-xl bg-[#f84464] text-xs font-bold text-white cursor-pointer apple-press">
            Find
          </button>
        </form>
      </div>

      {loading ? (
        <p className="text-sm text-slate-400">Loading your tickets...</p>
      ) : bookings.length === 0 ? (
        <div className="rounded-3xl bg-[#121826] border border-white/10 p-10 text-center space-y-3">
          <p className="text-sm font-bold text-white">No saved bookings for your account yet.</p>
          <p className="text-xs text-slate-400">Sign in to sync tickets across devices, or look up a guest booking code above.</p>
          <Link href="/" className="inline-block px-5 py-2.5 rounded-xl bg-[#f84464] text-xs font-extrabold text-white apple-press">
            Browse Now Playing
          </Link>
        </div>
      ) : (
        <div className="grid gap-4">
          {bookings.map((b) => (
            <Link
              key={b.code || b.bookingCode}
              href={`/tickets/${encodeURIComponent(b.code || b.bookingCode)}`}
              className="rounded-2xl bg-[#121826] border border-white/10 hover:border-[#f84464]/60 p-5 flex flex-wrap items-center justify-between gap-4 transition apple-card"
            >
              <div className="space-y-1 min-w-0">
                <p className="text-base font-extrabold text-white truncate">{b.movie?.title}</p>
                <p className="text-xs text-slate-400">
                  {b.show?.cinemaName} · {b.show?.dateIso} · {b.show?.time} · Seats: {(b.seats || []).join(', ')}
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                  b.status === 'CANCELLED' ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'
                }`}>
                  {b.status || 'CONFIRMED'}
                </span>
                <p className="text-sm font-black text-white mt-1">₹{b.pricing?.total ?? 0}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
