'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Minus,
  Plus,
  Sparkles,
  Tag,
  Ticket,
  Utensils,
} from 'lucide-react';
import {
  CONVENIENCE_FEE_PER_SEAT,
  GST_RATE,
  MAX_SEATS_PER_BOOKING,
  SEAT_TIERS,
  SNACK_MENU,
  getTierPrice,
} from '@/lib/constants';
import { useToast } from '@/components/ToastProvider';

function getOrCreateSessionId() {
  try {
    let sid = sessionStorage.getItem('tetrix_sid');
    if (!sid) {
      sid = `sid-${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem('tetrix_sid', sid);
    }
    return sid;
  } catch {
    return `sid-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export default function SeatBookingClient({ showId, show, movie }) {
  const router = useRouter();
  const { showToast } = useToast();
  const seatCountDialogRef = useRef(null);

  const [sessionId, setSessionId] = useState('');
  const [loading, setLoading] = useState(true);
  const [bookedSeats, setBookedSeats] = useState([]);
  const [heldByOthers, setHeldByOthers] = useState([]);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [holdExpiresAt, setHoldExpiresAt] = useState(null);
  const [remainingSec, setRemainingSec] = useState(0);
  const [targetCount, setTargetCount] = useState(2);

  const [snacks, setSnacks] = useState({});
  const [promoCode, setPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [customer, setCustomer] = useState({ name: '', email: '', phone: '' });
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setSessionId(getOrCreateSessionId());
  }, []);

  const fetchSeatMap = useCallback(
    async (signal) => {
      if (!sessionId) return;
      try {
        const res = await fetch(
          `/api/seats/${encodeURIComponent(showId)}?sessionId=${encodeURIComponent(sessionId)}`,
          { signal }
        );
        if (!res.ok) throw new Error('Failed to load seats');
        const data = await res.json();
        if (signal?.aborted) return;
        setBookedSeats(data.booked || []);
        setHeldByOthers(data.heldByOthers || []);
        if (Array.isArray(data.heldByMe) && data.heldByMe.length > 0) {
          setSelectedSeats(data.heldByMe);
          setHoldExpiresAt(data.myHoldExpiresAt || null);
        }
      } catch (err) {
        if (err?.name === 'AbortError') return;
        showToast?.('Could not refresh live seat map', 'error');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [showId, sessionId, showToast]
  );

  useEffect(() => {
    if (!sessionId) return;
    const controller = new AbortController();
    fetchSeatMap(controller.signal);
    fetch('/api/auth/me', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user) {
          setCustomer((prev) => ({
            name: prev.name || d.user.name || '',
            email: prev.email || d.user.email || '',
            phone: prev.phone || d.user.phone || '',
          }));
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [fetchSeatMap, sessionId]);

  useEffect(() => {
    if (!holdExpiresAt) {
      setRemainingSec(0);
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.floor((holdExpiresAt - Date.now()) / 1000));
      setRemainingSec(left);
      if (left === 0) {
        setHoldExpiresAt(null);
        setSelectedSeats([]);
        showToast?.('Your 8-minute seat hold expired.', 'error');
        fetchSeatMap();
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [holdExpiresAt, fetchSeatMap, showToast]);

  const occupiedSet = useMemo(() => new Set([...bookedSeats, ...heldByOthers]), [bookedSeats, heldByOthers]);

  const seatPriceMap = useMemo(() => {
    const map = {};
    for (const tier of SEAT_TIERS) {
      const price = getTierPrice(tier.basePrice, show.format);
      for (const row of tier.rows) {
        for (let col = 1; col <= tier.cols; col += 1) {
          map[`${row}${col}`] = price;
        }
      }
    }
    return map;
  }, [show.format]);

  const syncHoldWithServer = async (nextSeats) => {
    if (nextSeats.length === 0) {
      setHoldExpiresAt(null);
      await fetch(`/api/holds?showId=${encodeURIComponent(showId)}&sessionId=${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
      }).catch(() => {});
      return;
    }
    try {
      const res = await fetch('/api/holds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ showId, seats: nextSeats, sessionId }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast?.(data.message || 'Seats unavailable', 'error');
        fetchSeatMap();
        return;
      }
      setHoldExpiresAt(data.expiresAt);
    } catch {
      showToast?.('Failed to lock seats', 'error');
    }
  };

  const toggleSeat = (seatId) => {
    if (occupiedSet.has(seatId)) return;
    let next;
    if (selectedSeats.includes(seatId)) {
      next = selectedSeats.filter((s) => s !== seatId);
    } else {
      if (selectedSeats.length >= MAX_SEATS_PER_BOOKING) {
        showToast?.(`Maximum ${MAX_SEATS_PER_BOOKING} seats per booking.`, 'error');
        return;
      }
      next = [...selectedSeats, seatId].sort();
    }
    setSelectedSeats(next);
    syncHoldWithServer(next);
  };

  const pickBestSeats = (count) => {
    const preferredTiers = [SEAT_TIERS[1], SEAT_TIERS[0], SEAT_TIERS[2]];
    for (const tier of preferredTiers) {
      for (const row of tier.rows) {
        const mid = Math.ceil(tier.cols / 2);
        const candidates = [];
        for (let start = 1; start <= tier.cols - count + 1; start += 1) {
          const run = [];
          let ok = true;
          for (let k = 0; k < count; k += 1) {
            const id = `${row}${start + k}`;
            if (occupiedSet.has(id)) {
              ok = false;
              break;
            }
            run.push(id);
          }
          if (ok) {
            const centerDist = Math.abs(start + (count - 1) / 2 - mid);
            candidates.push({ run, centerDist });
          }
        }
        if (candidates.length > 0) {
          candidates.sort((a, b) => a.centerDist - b.centerDist);
          const best = candidates[0].run;
          setSelectedSeats(best);
          syncHoldWithServer(best);
          showToast?.(`Auto-picked best ${count} seat${count > 1 ? 's' : ''}: ${best.join(', ')}`);
          return;
        }
      }
    }
    showToast?.(`Could not find ${count} adjacent seats. Please pick manually.`, 'error');
  };

  const ticketsTotal = selectedSeats.reduce((sum, s) => sum + (seatPriceMap[s] || 0), 0);
  const snacksList = Object.entries(snacks)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => {
      const item = SNACK_MENU.find((x) => x.id === id);
      return item ? { ...item, qty } : null;
    })
    .filter(Boolean);
  const snacksTotal = snacksList.reduce((sum, s) => sum + s.price * s.qty, 0);
  const convenienceFee = selectedSeats.length * CONVENIENCE_FEE_PER_SEAT;
  const gst = Math.round(convenienceFee * GST_RATE);
  const discount = appliedPromo?.discount || 0;
  const grandTotal = Math.max(0, ticketsTotal + snacksTotal + convenienceFee + gst - discount);

  const applyPromo = async () => {
    if (!promoCode.trim()) return;
    try {
      const res = await fetch('/api/promo/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: promoCode, subtotal: ticketsTotal + snacksTotal }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setAppliedPromo(null);
        showToast?.(data.message || 'Invalid promo code', 'error');
        return;
      }
      setAppliedPromo(data);
      showToast?.(data.message);
    } catch {
      showToast?.('Failed to validate promo code', 'error');
    }
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (selectedSeats.length === 0) {
      showToast?.('Select at least 1 seat first.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          showId,
          seats: selectedSeats,
          snacks: snacksList.map((s) => ({ id: s.id, qty: s.qty })),
          promoCode: appliedPromo?.code || '',
          sessionId,
          customer,
          paymentMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast?.(data.message || 'Booking failed', 'error');
        if (res.status === 409) fetchSeatMap();
        return;
      }
      const bookingCode = data.booking.code || data.booking.bookingCode;
      try {
        const prev = JSON.parse(localStorage.getItem('tetrix_recent_codes') || '[]');
        const next = [bookingCode, ...prev.filter((c) => c !== bookingCode)].slice(0, 15);
        localStorage.setItem('tetrix_recent_codes', JSON.stringify(next));
      } catch {}
      showToast?.(`Booking confirmed! Code: ${bookingCode}`);
      router.push(`/tickets/${encodeURIComponent(bookingCode)}`);
    } catch {
      showToast?.('Network error during checkout', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const mins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const secs = String(remainingSec % 60).padStart(2, '0');

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6 animate-apple-enter">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link href={`/movies/${show.movieId}`} className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white">
            <ArrowLeft className="w-3.5 h-3.5" /> Change Showtime
          </Link>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white">{movie?.title || 'Select Seats'}</h1>
          <p className="text-xs text-slate-400">
            {show.cinemaName} · {show.cinemaLocation} · {show.dateIso} · {show.time} ({show.format})
          </p>
        </div>

        <div className="flex items-center gap-3">
          {remainingSec > 0 && (
            <div className="px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-300 text-xs font-extrabold inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" /> Hold: {mins}:{secs}
            </div>
          )}
          <button
            type="button"
            onClick={() => seatCountDialogRef.current?.showModal()}
            className="px-4 py-2 rounded-xl bg-[#192236] hover:bg-white/10 border border-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#f84464]" /> Best Seats
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_360px] gap-6 items-start">
        {/* Auditorium Seat Map */}
        <section className="rounded-3xl bg-[#121826] border border-white/10 p-5 sm:p-7 space-y-7 overflow-x-auto">
          <div className="max-w-xl mx-auto text-center space-y-2">
            <div className="cinema-screen w-full" />
            <p className="text-[10px] font-extrabold uppercase tracking-[0.3em] text-sky-300/80">
              All Eyes This Way Please
            </p>
          </div>

          {loading ? (
            <div className="py-16 text-center text-sm text-slate-400">Loading live auditorium seats...</div>
          ) : (
            <div className="space-y-6 min-w-[540px]">
              {SEAT_TIERS.map((tier) => {
                const price = getTierPrice(tier.basePrice, show.format);
                return (
                  <div key={tier.id} className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs border-b border-white/[0.06] pb-1.5">
                      <span className="font-extrabold text-slate-200">{tier.label}</span>
                      <span className="font-bold text-emerald-400">₹{price}</span>
                    </div>
                    <div className="space-y-2">
                      {tier.rows.map((row) => (
                        <div key={row} className="flex items-center justify-center gap-1.5">
                          <span className="w-5 text-[11px] font-bold text-slate-500 text-right mr-1">{row}</span>
                          {Array.from({ length: tier.cols }, (_, idx) => {
                            const col = idx + 1;
                            const id = `${row}${col}`;
                            const isSelected = selectedSeats.includes(id);
                            const isBooked = bookedSeats.includes(id);
                            const isHeldOther = heldByOthers.includes(id);
                            const disabled = isBooked || isHeldOther;
                            const aisleAfter = tier.aislesAfter.includes(col);
                            return (
                              <div key={id} className={`flex items-center ${aisleAfter ? 'mr-4' : ''}`}>
                                <button
                                  type="button"
                                  disabled={disabled}
                                  onClick={() => toggleSeat(id)}
                                  title={`${id} · ₹${price}${disabled ? ' (Unavailable)' : ''}`}
                                  className={`w-7 h-7 rounded-lg text-[10px] font-extrabold border transition ${
                                    isSelected
                                      ? 'bg-[#f84464] border-[#f84464] text-white shadow-md shadow-rose-500/40 animate-seat-spring'
                                      : isBooked
                                      ? 'bg-[#334155]/60 border-transparent text-slate-500 cursor-not-allowed'
                                      : isHeldOther
                                      ? 'bg-amber-500/20 border-amber-500/40 text-amber-300 cursor-not-allowed'
                                      : 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25 cursor-pointer'
                                  }`}
                                >
                                  {col}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Legend */}
          <div className="flex flex-wrap items-center justify-center gap-5 pt-2 border-t border-white/[0.06] text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-emerald-500/20 border border-emerald-500/50" /> Available</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-[#f84464]" /> Selected</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-amber-500/25 border border-amber-500/50" /> Held</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-[#334155]" /> Sold</span>
          </div>

          {/* F&B Snacks */}
          <div className="pt-4 border-t border-white/[0.08] space-y-3">
            <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Utensils className="w-4 h-4 text-[#f84464]" /> Grab a Bite (Optional F&amp;B)
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {SNACK_MENU.map((item) => {
                const qty = snacks[item.id] || 0;
                return (
                  <div key={item.id} className="p-3.5 rounded-2xl bg-[#192236]/80 border border-white/[0.08] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{item.name}</p>
                      <p className="text-[11px] text-slate-400 truncate">{item.description}</p>
                      <p className="text-xs font-extrabold text-emerald-400 mt-0.5">₹{item.price}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSnacks((prev) => ({ ...prev, [item.id]: Math.max(0, (prev[item.id] || 0) - 1) }))}
                        className="w-7 h-7 rounded-lg bg-[#121826] border border-white/10 flex items-center justify-center text-white hover:bg-white/10 cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-5 text-center text-xs font-extrabold text-white">{qty}</span>
                      <button
                        type="button"
                        onClick={() => setSnacks((prev) => ({ ...prev, [item.id]: Math.min(10, (prev[item.id] || 0) + 1) }))}
                        className="w-7 h-7 rounded-lg bg-[#f84464] flex items-center justify-center text-white hover:bg-[#e11d48] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Booking Summary & Checkout */}
        <aside className="rounded-3xl bg-[#121826] border border-white/10 p-5 space-y-5 sticky top-20">
          <h2 className="text-base font-extrabold text-white flex items-center gap-2">
            <Ticket className="w-4 h-4 text-[#f84464]" /> Booking Summary
          </h2>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between text-slate-300">
              <span>Seats ({selectedSeats.length})</span>
              <span className="font-bold text-white">{selectedSeats.length ? selectedSeats.join(', ') : 'None'}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Tickets Subtotal</span>
              <span>₹{ticketsTotal}</span>
            </div>
            {snacksTotal > 0 && (
              <div className="flex justify-between text-slate-400">
                <span>Food &amp; Beverages</span>
                <span>₹{snacksTotal}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-400">
              <span>Convenience Fee + GST</span>
              <span>₹{convenienceFee + gst}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-emerald-400 font-bold">
                <span>Promo ({appliedPromo.code})</span>
                <span>-₹{discount}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-white pt-2 border-t border-white/10">
              <span>Total Payable</span>
              <span>₹{grandTotal}</span>
            </div>
          </div>

          {/* Promo Code */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                placeholder="TETRIX100 / IMAX20"
                className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#192236] border border-white/10 text-xs text-white placeholder:text-slate-500"
              />
            </div>
            <button
              type="button"
              onClick={applyPromo}
              className="px-3.5 h-9 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
            >
              Apply
            </button>
          </div>

          {/* Attendee & Payment Form */}
          <form onSubmit={handleCheckout} className="space-y-3 pt-2 border-t border-white/10">
            <input
              type="text"
              required
              value={customer.name}
              onChange={(e) => setCustomer((p) => ({ ...p, name: e.target.value }))}
              placeholder="Full Name"
              className="w-full h-10 px-3.5 rounded-xl bg-[#192236] border border-white/10 text-xs text-white placeholder:text-slate-500"
            />
            <input
              type="email"
              required
              value={customer.email}
              onChange={(e) => setCustomer((p) => ({ ...p, email: e.target.value }))}
              placeholder="Email Address"
              className="w-full h-10 px-3.5 rounded-xl bg-[#192236] border border-white/10 text-xs text-white placeholder:text-slate-500"
            />
            <input
              type="tel"
              required
              value={customer.phone}
              onChange={(e) => setCustomer((p) => ({ ...p, phone: e.target.value }))}
              placeholder="Phone Number (10 digits)"
              className="w-full h-10 px-3.5 rounded-xl bg-[#192236] border border-white/10 text-xs text-white placeholder:text-slate-500"
            />

            <div className="grid grid-cols-3 gap-2">
              {['UPI', 'CARD', 'NETBANKING'].map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`py-2 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                    paymentMethod === method
                      ? 'bg-[#f84464]/20 border-[#f84464] text-white'
                      : 'bg-[#192236] border-white/10 text-slate-400'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={submitting || selectedSeats.length === 0}
              className="w-full py-3 rounded-xl bg-[#f84464] hover:bg-[#e11d48] disabled:opacity-50 text-sm font-extrabold text-white inline-flex items-center justify-center gap-2 shadow-lg shadow-rose-500/25 transition cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting ? 'Confirming...' : `Pay ₹${grandTotal} & Confirm`}
            </button>
          </form>
        </aside>
      </div>

      {/* Best Seats Count Dialog */}
      <dialog ref={seatCountDialogRef} className="p-6">
        <div className="space-y-4">
          <h3 className="text-base font-extrabold text-white">How many seats?</h3>
          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setTargetCount(n)}
                className={`py-2.5 rounded-xl text-sm font-extrabold transition cursor-pointer ${
                  targetCount === n ? 'bg-[#f84464] text-white' : 'bg-[#192236] text-slate-300 hover:bg-white/10'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => seatCountDialogRef.current?.close()}
              className="px-4 py-2 rounded-xl bg-[#192236] text-xs font-bold text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                seatCountDialogRef.current?.close();
                pickBestSeats(targetCount);
              }}
              className="px-4 py-2 rounded-xl bg-[#f84464] text-xs font-extrabold text-white cursor-pointer"
            >
              Auto-Select Seats
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
