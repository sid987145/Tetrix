'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Calendar, Clock, MapPin, Star, Ticket } from 'lucide-react';
import { AUDITORIUMS, CITIES, getTierPrice } from '@/lib/constants';
import MoviePoster from '@/components/MoviePoster';

const SHOWTIMES = ['10:15 AM', '01:30 PM', '04:45 PM', '08:00 PM', '10:50 PM'];

function encodeShowIdClient(payload) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function getNext7Days() {
  const days = [];
  const now = new Date();
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    days.push({
      iso,
      weekday: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-IN', { weekday: 'short' }),
      day: d.getDate(),
      month: d.toLocaleDateString('en-IN', { month: 'short' }),
    });
  }
  return days;
}

export default function ShowtimeClient({ movie }) {
  const days = useMemo(() => getNext7Days(), []);
  const [selectedDate, setSelectedDate] = useState(days[0].iso);
  const [city, setCity] = useState(process.env.NEXT_PUBLIC_DEFAULT_CITY || 'Mumbai');
  const [formatFilter, setFormatFilter] = useState('All');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('tetrix_city');
      if (saved && CITIES.includes(saved)) setCity(saved);
    } catch {}
    const onCity = (e) => {
      if (e.detail && CITIES.includes(e.detail)) setCity(e.detail);
    };
    window.addEventListener('tetrix:city-change', onCity);
    return () => window.removeEventListener('tetrix:city-change', onCity);
  }, []);

  const filteredAuditoriums = useMemo(() => {
    return AUDITORIUMS.filter((a) => formatFilter === 'All' || a.format === formatFilter);
  }, [formatFilter]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8 animate-apple-enter">
      <Link href="/" className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white transition">
        <ArrowLeft className="w-4 h-4" /> Back to Now Playing
      </Link>

      {/* Movie Header */}
      <section className="rounded-3xl bg-[#121826] border border-white/10 p-6 md:p-8 grid md:grid-cols-[200px_1fr] gap-6 items-start">
        <MoviePoster
          src={movie.poster}
          alt={movie.title}
          gradient={movie.posterGradient}
          className="aspect-[2/3] rounded-2xl border border-white/10 shadow-xl"
        />
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-[#f84464]/15 text-rose-300 font-bold">{movie.genre}</span>
            <span className="px-2.5 py-1 rounded-lg bg-[#192236] text-slate-300 font-bold">{movie.certificate}</span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 font-bold">
              <Star className="w-3 h-3 fill-amber-400" /> {movie.rating} ({movie.votes})
            </span>
          </div>
          <h1 className="text-3xl font-extrabold text-white">{movie.title}</h1>
          <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">{movie.synopsis}</p>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 pt-1">
            <span className="inline-flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> {movie.runtime}</span>
            <span className="inline-flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-[#f84464]" /> {city}</span>
            {movie.releaseDate && (
              <span className="inline-flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> {movie.releaseDate}</span>
            )}
          </div>
        </div>
      </section>

      {/* 7-Day Date Strip & Format Filter */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {days.map((d) => (
              <button
                key={d.iso}
                type="button"
                onClick={() => setSelectedDate(d.iso)}
                className={`px-3.5 py-2 rounded-2xl border text-center min-w-[74px] transition cursor-pointer ${
                  selectedDate === d.iso
                    ? 'bg-[#f84464] border-[#f84464] text-white shadow-lg shadow-rose-500/25'
                    : 'bg-[#121826] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">{d.weekday}</p>
                <p className="text-base font-extrabold">{d.day} {d.month}</p>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['All', 'IMAX 3D', 'DOLBY ATMOS', '4DX', '2D'].map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  formatFilter === fmt
                    ? 'bg-indigo-500 text-white'
                    : 'bg-[#121826] border border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
        </div>

        {/* Cinemas & Clickable Showtimes */}
        <div className="space-y-4">
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Ticket className="w-5 h-5 text-[#f84464]" /> Select a Showtime in {city}
          </h2>
          {filteredAuditoriums.map((audi) => {
            const minPrice = getTierPrice(280, audi.format);
            return (
              <div
                key={audi.id}
                className="rounded-2xl bg-[#121826] border border-white/[0.08] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="font-extrabold text-white text-sm">{audi.name}</p>
                    <span className="px-2 py-0.5 rounded-md bg-white/10 text-[10px] font-bold text-sky-300">
                      {audi.format}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    {audi.venue}, {city} · Starting ₹{minPrice}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {SHOWTIMES.map((time, idx) => {
                    const showId = encodeShowIdClient({
                      m: movie.id,
                      c: city,
                      s: audi.id,
                      d: selectedDate,
                      t: time,
                    });
                    const fastFilling = idx === 2 || idx === 3;
                    return (
                      <Link
                        key={time}
                        href={`/book/${showId}`}
                        className={`px-4 py-2 rounded-xl border text-xs font-extrabold transition active:scale-[0.97] ${
                          fastFilling
                            ? 'bg-amber-500/10 border-amber-400/40 text-amber-300 hover:bg-amber-500/20'
                            : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/20'
                        }`}
                      >
                        {time}
                        <span className="block text-[9px] font-semibold opacity-75">
                          {fastFilling ? 'Fast Filling' : 'Available'}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
