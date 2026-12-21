'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Clapperboard, LogOut, MapPin, Search, Ticket, User, X } from 'lucide-react';
import { CITIES } from '@/lib/constants';
import { useToast } from '@/components/ToastProvider';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { showToast } = useToast();
  const [city, setCity] = useState(process.env.NEXT_PUBLIC_DEFAULT_CITY || 'Mumbai');
  const [user, setUser] = useState(null);
  const [query, setQuery] = useState('');
  const [movies, setMovies] = useState([]);
  const [openSearch, setOpenSearch] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const searchWrapRef = useRef(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('tetrix_city');
      if (saved && CITIES.includes(saved)) setCity(saved);
    } catch {}

    const controller = new AbortController();

    fetch('/api/movies', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.movies)) setMovies(d.movies);
      })
      .catch(() => {});

    const onAuthChange = (e) => {
      setUser(e.detail ?? null);
    };
    window.addEventListener('tetrix:auth-change', onAuthChange);

    return () => {
      controller.abort();
      window.removeEventListener('tetrix:auth-change', onAuthChange);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/auth/me', { cache: 'no-store', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setUser(d?.user || null);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [pathname]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setOpenSearch(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpenSearch(false);
        setMobileSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleCityChange = (nextCity) => {
    setCity(nextCity);
    try {
      localStorage.setItem('tetrix_city', nextCity);
    } catch {}
    window.dispatchEvent(new CustomEvent('tetrix:city-change', { detail: nextCity }));
    showToast?.(`Switched city to ${nextCity}`);
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      setUser(null);
      window.dispatchEvent(new CustomEvent('tetrix:auth-change', { detail: null }));
      showToast?.('Signed out cleanly');
      router.refresh();
    } catch {
      showToast?.('Failed to sign out', 'error');
    }
  };

  const results = query.trim()
    ? movies
        .filter((m) =>
          `${m.title} ${m.genre}`.toLowerCase().includes(query.trim().toLowerCase())
        )
        .slice(0, 6)
    : [];

  const selectMovie = (movieId) => {
    setOpenSearch(false);
    setMobileSearchOpen(false);
    setQuery('');
    router.push(`/movies/${movieId}`);
  };

  return (
    <header className="sticky top-0 z-40 apple-glass border-b border-white/[0.08] no-print">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 font-extrabold text-xl tracking-tight text-white shrink-0">
          <span className="w-8 h-8 rounded-xl bg-[#f84464] flex items-center justify-center shadow-lg shadow-rose-500/30">
            <Clapperboard className="w-4 h-4 text-white" />
          </span>
          TETRIX
        </Link>

        {/* Desktop Instant Movie Search */}
        <div ref={searchWrapRef} className="relative flex-1 max-w-md hidden sm:block min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onFocus={() => setOpenSearch(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpenSearch(true);
            }}
            placeholder="Search movies now playing..."
            className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#121826]/90 border border-white/10 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#f84464]"
          />
          {openSearch && query.trim() && (
            <div className="absolute left-0 right-0 top-12 rounded-2xl bg-[#121826] border border-white/15 shadow-2xl overflow-hidden z-50">
              {results.length === 0 ? (
                <p className="p-4 text-xs text-slate-400">No matching movies found.</p>
              ) : (
                results.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => selectMovie(m.id)}
                    className="w-full px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-white/5 text-left transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{m.title}</p>
                      <p className="text-[11px] text-slate-400">{m.genre} · ★ {m.rating}</p>
                    </div>
                    <span className="text-[10px] font-bold text-rose-400 shrink-0">Book →</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Mobile Search Toggle */}
          <button
            type="button"
            aria-label={mobileSearchOpen ? 'Close search' : 'Search movies'}
            onClick={() => setMobileSearchOpen((v) => !v)}
            className="sm:hidden h-9 w-9 rounded-xl bg-[#192236] border border-white/10 text-slate-200 inline-flex items-center justify-center cursor-pointer"
          >
            {mobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>

          <label className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-xl bg-[#192236] border border-white/10 text-xs font-semibold text-slate-200">
            <MapPin className="w-3.5 h-3.5 text-[#f84464]" />
            <select
              aria-label="Select city"
              value={city}
              onChange={(e) => handleCityChange(e.target.value)}
              className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer"
            >
              {CITIES.map((c) => (
                <option key={c} value={c} className="bg-[#121826] text-white">
                  {c}
                </option>
              ))}
            </select>
          </label>

          <Link
            href="/tickets"
            className="h-9 px-3 rounded-xl bg-[#192236] hover:bg-white/10 border border-white/10 text-xs font-semibold inline-flex items-center gap-1.5 transition"
          >
            <Ticket className="w-3.5 h-3.5 text-[#f84464]" />
            <span className="hidden md:inline">My Tickets</span>
          </Link>

          {user ? (
            <div className="flex items-center gap-1.5">
              <Link
                href="/tickets"
                title={`Signed in as ${user.email}`}
                className="h-9 px-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white inline-flex items-center gap-2 transition"
              >
                <span className="w-5 h-5 rounded-full bg-[#f84464] text-[10px] font-black text-white flex items-center justify-center">
                  {(user.name || user.email || 'U').charAt(0).toUpperCase()}
                </span>
                <span className="max-w-[90px] truncate">{(user.name || user.email).split(' ')[0]}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="h-9 w-9 rounded-xl bg-[#192236] hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/40 text-slate-300 hover:text-rose-300 inline-flex items-center justify-center transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <Link
              href="/auth"
              className="h-9 px-3.5 rounded-xl bg-[#f84464] hover:bg-[#e11d48] text-xs font-bold text-white inline-flex items-center gap-1.5 apple-press transition"
            >
              <User className="w-3.5 h-3.5" /> Sign In
            </Link>
          )}
        </div>
      </div>

      {/* Mobile Search Drawer */}
      {mobileSearchOpen && (
        <div className="sm:hidden px-4 pb-3 border-t border-white/[0.06] bg-[#0b0f19]/95">
          <div className="relative mt-2.5">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search movies now playing..."
              className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#121826] border border-white/15 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#f84464]"
            />
          </div>
          {query.trim() && (
            <div className="mt-2 rounded-2xl bg-[#121826] border border-white/15 overflow-hidden">
              {results.length === 0 ? (
                <p className="p-3 text-xs text-slate-400">No matching movies found.</p>
              ) : (
                results.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => selectMovie(m.id)}
                    className="w-full px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-white/5 text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{m.title}</p>
                      <p className="text-[11px] text-slate-400">{m.genre} · ★ {m.rating}</p>
                    </div>
                    <span className="text-[10px] font-bold text-rose-400 shrink-0">Book →</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
