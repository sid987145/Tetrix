'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Maximize2,
  Minimize2,
  Play,
  Sparkles,
  Star,
  Ticket,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PROMO_CODES } from '@/lib/constants';
import { useToast } from '@/components/ToastProvider';

const GENRES = ['All', 'Sci-Fi', 'Action', 'Animation', 'Thriller', 'Drama'];
const FORMATS = ['All', 'IMAX 3D', 'DOLBY ATMOS', '4DX', '2D'];

function getYouTubeEmbedUrl(key, muted, forCard = false) {
  if (!key) return '';
  const muteFlag = muted ? 1 : 0;
  if (forCard) {
    // Omit playlist param so YouTube never displays Previous / Pause / Next buttons on movie cards
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(key)}?autoplay=1&mute=${muteFlag}&controls=0&disablekb=1&fs=0&iv_load_policy=3&modestbranding=1&rel=0&playsinline=1`;
  }
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(key)}?autoplay=1&mute=${muteFlag}&controls=1&loop=1&playlist=${encodeURIComponent(key)}&modestbranding=1&rel=0&playsinline=1`;
}

export default function HomeClient({ initialMovies = [], initialSource = '' }) {
  const router = useRouter();
  const { showToast } = useToast();

  const [heroIndex, setHeroIndex] = useState(0);
  const [genreFilter, setGenreFilter] = useState('All');
  const [formatFilter, setFormatFilter] = useState('All');
  const [hoveredId, setHoveredId] = useState(null);
  const [unmutedIds, setUnmutedIds] = useState(() => new Set());
  const [fullscreenMovie, setFullscreenMovie] = useState(null);

  const hoverTimerRef = useRef(null);
  const fsOverlayRef = useRef(null);
  const fsVideoRef = useRef(null);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
    };
  }, []);

  const hero = initialMovies[heroIndex] || initialMovies[0] || null;

  const filtered = useMemo(() => {
    return initialMovies.filter((m) => {
      const gOk = genreFilter === 'All' || m.genre === genreFilter;
      const fOk = formatFilter === 'All' || (m.formats || []).includes(formatFilter);
      return gOk && fOk;
    });
  }, [initialMovies, genreFilter, formatFilter]);

  const isMuted = (movieId) => !unmutedIds.has(movieId);

  const toggleMovieMute = (movieId, e) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    setUnmutedIds((prev) => {
      const next = new Set(prev);
      if (next.has(movieId)) next.delete(movieId);
      else next.add(movieId);
      return next;
    });
  };

  const openFullscreen = (movie, e) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    setHoveredId(null);
    setFullscreenMovie(movie);
    requestAnimationFrame(() => {
      const el = fsOverlayRef.current;
      try {
        if (el?.requestFullscreen) el.requestFullscreen().catch(() => {});
        else if (el?.webkitRequestFullscreen) el.webkitRequestFullscreen();
      } catch {}
    });
  };

  const closeFullscreen = () => {
    setFullscreenMovie(null);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch {}
  };

  useEffect(() => {
    if (!fullscreenMovie) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeFullscreen();
      else if (e.key === 'm' || e.key === 'M') toggleMovieMute(fullscreenMovie.id);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [fullscreenMovie]);

  useEffect(() => {
    if (fsVideoRef.current && fullscreenMovie) {
      fsVideoRef.current.muted = isMuted(fullscreenMovie.id);
    }
  }, [unmutedIds, fullscreenMovie]);

  const copyPromo = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      showToast?.(`Copied promo code ${code}`);
    } catch {
      showToast?.(`Promo code: ${code}`);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-10 animate-apple-enter">
      {/* Hero Spotlight */}
      {hero && (
        <section className="relative rounded-3xl overflow-hidden border border-white/10 bg-[#121826] p-6 md:p-10 grid md:grid-cols-[1fr_240px] gap-8 items-center">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f84464]/15 border border-[#f84464]/30 text-rose-300 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" /> #{hero.rank} In Theatres · {initialSource}
              </span>
              {[0, 1, 2].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setHeroIndex(idx)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                    heroIndex === idx
                      ? 'bg-[#f84464] text-white'
                      : 'bg-[#192236] text-slate-400 hover:text-white'
                  }`}
                >
                  #{idx + 1}
                </button>
              ))}
            </div>
            <h1 className="text-3xl md:text-5xl font-extrabold text-white tracking-tight">
              {hero.title}
            </h1>
            <p className="text-slate-300 text-sm max-w-xl leading-relaxed">{hero.synopsis}</p>
            <div className="flex flex-wrap items-center gap-2">
              {(hero.formats || []).map((f) => (
                <span
                  key={f}
                  className="px-2.5 py-1 rounded-lg bg-[#192236] border border-white/10 text-[11px] font-bold text-slate-200"
                >
                  {f}
                </span>
              ))}
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/30 text-[11px] font-bold text-amber-300">
                <Star className="w-3 h-3 fill-amber-400" /> {hero.rating} ({hero.votes})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => router.push(`/movies/${hero.id}`)}
                className="apple-press px-5 py-2.5 rounded-xl bg-[#f84464] hover:bg-[#e11d48] text-white font-bold text-sm inline-flex items-center gap-2 shadow-lg shadow-rose-500/25"
              >
                <Ticket className="w-4 h-4" /> Book Tickets
              </button>
              <button
                type="button"
                onClick={(e) => openFullscreen(hero, e)}
                className="apple-press px-5 py-2.5 rounded-xl bg-[#192236] hover:bg-slate-800 border border-white/10 text-white font-bold text-sm inline-flex items-center gap-2"
              >
                <Play className="w-4 h-4" /> Watch Trailer
              </button>
            </div>
          </div>

          <div className={`aspect-[2/3] rounded-2xl overflow-hidden bg-gradient-to-br ${hero.posterGradient || 'from-rose-700 to-slate-950'} border border-white/15 relative shadow-2xl`}>
            {hero.poster && (
              <img
                src={hero.poster}
                alt={hero.title}
                referrerPolicy="no-referrer"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
                className="w-full h-full object-cover"
              />
            )}
          </div>
        </section>
      )}

      {/* Filters */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-white">Now Playing in Theatres</h2>
            <p className="text-xs text-slate-400">
              Showing {filtered.length} of {initialMovies.length} movies · Hover any card for trailer
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {GENRES.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGenreFilter(g)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  genreFilter === g
                    ? 'bg-[#f84464] text-white'
                    : 'bg-[#121826] border border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400 font-semibold">Format:</span>
          {FORMATS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFormatFilter(f)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                formatFilter === f
                  ? 'bg-indigo-500 text-white'
                  : 'bg-[#121826] border border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Movie Grid with Netflix-Style Hover Trailers & Per-Card Controls */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
          {filtered.map((m) => {
            const isHovered = hoveredId === m.id && !fullscreenMovie;
            const muted = isMuted(m.id);
            const hasYoutube = Boolean(m.trailerKey);
            const hasVideo = Boolean(m.trailerVideoUrl);

            return (
              <article
                key={m.id}
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  if (e.target.closest('.trailer-controls')) return;
                  router.push(`/movies/${m.id}`);
                }}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('.trailer-controls')) {
                    e.preventDefault();
                    router.push(`/movies/${m.id}`);
                  }
                }}
                onMouseEnter={() => {
                  hoverTimerRef.current = setTimeout(() => setHoveredId(m.id), 220);
                }}
                onMouseLeave={() => {
                  if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
                  setHoveredId((curr) => (curr === m.id ? null : curr));
                }}
                className="cursor-pointer group apple-card rounded-2xl overflow-hidden bg-[#121826] border border-white/[0.08] hover:border-[#f84464]/70 hover:z-20 flex flex-col relative focus:outline-none focus:ring-2 focus:ring-[#f84464]"
              >
                <div className={`aspect-[2/3] w-full overflow-hidden relative bg-gradient-to-br ${m.posterGradient || 'from-rose-700 to-slate-950'}`}>
                  {m.poster && (
                    <img
                      src={m.poster}
                      alt={m.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b0f19]/90 via-[#0b0f19]/15 to-black/35 pointer-events-none" />

                  {/* Static Badges (hidden while hovered trailer plays) */}
                  <div className={`absolute top-2.5 inset-x-2.5 z-10 flex items-center justify-between pointer-events-none transition-opacity duration-200 ${isHovered ? 'opacity-0' : 'opacity-100'}`}>
                    <span className="px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-[10px] font-bold text-white border border-white/10">
                      #{m.rank}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-[10px] font-bold text-amber-300 border border-white/10">
                      <Star className="w-2.5 h-2.5 fill-amber-400" /> {m.rating}
                    </span>
                  </div>

                  {/* Netflix Hover Trailer Layer */}
                  {isHovered && (
                    <div className="absolute inset-0 z-20 bg-black">
                      {hasYoutube ? (
                        <iframe
                          key={`${m.id}-${muted}`}
                          src={getYouTubeEmbedUrl(m.trailerKey, muted, true)}
                          title={`${m.title} trailer`}
                          allow="autoplay; encrypted-media"
                          className="w-full h-full pointer-events-none scale-125"
                        />
                      ) : hasVideo ? (
                        <video
                          src={m.trailerVideoUrl}
                          autoPlay
                          loop
                          playsInline
                          muted={muted}
                          disablePictureInPicture
                          controlsList="nodownload noplaybackrate nofullscreen noremoteplayback"
                          className="w-full h-full object-cover pointer-events-none"
                        />
                      ) : (
                        <div className="w-full h-full relative overflow-hidden">
                          {m.poster && (
                            <img
                              src={m.poster}
                              alt={m.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover scale-110 transition-transform duration-[6000ms] ease-linear"
                            />
                          )}
                          <div className="absolute inset-0 bg-black/35 flex items-end p-3">
                            <span className="text-[10px] font-bold tracking-wider uppercase text-white/90">
                              Official Preview · Click Maximize
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="absolute top-2.5 left-2.5 z-30 flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-md border border-white/15 pointer-events-none">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#f84464] animate-pulse" />
                        <span className="text-[9px] font-extrabold tracking-widest uppercase text-white">
                          Trailer
                        </span>
                      </div>

                      {/* Per-Card Mute & Maximize Controls (z-40, never trigger card click) */}
                      <div
                        className="trailer-controls pointer-events-auto absolute top-2 right-2 z-40 flex items-center gap-1.5"
                        onMouseDown={(e) => e.stopPropagation()}
                        onTouchStart={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          aria-label={muted ? 'Unmute this trailer' : 'Mute this trailer'}
                          aria-pressed={!muted}
                          title={muted ? 'Unmute this card' : 'Mute this card'}
                          onClick={(e) => toggleMovieMute(m.id, e)}
                          className="w-8 h-8 rounded-full bg-black/75 hover:bg-[#f84464] active:scale-95 backdrop-blur-md border border-white/25 flex items-center justify-center text-white shadow-lg transition cursor-pointer"
                        >
                          {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          aria-label="Maximize trailer to full screen"
                          title="Maximize trailer"
                          onClick={(e) => openFullscreen(m, e)}
                          className="w-8 h-8 rounded-full bg-black/75 hover:bg-[#f84464] active:scale-95 backdrop-blur-md border border-white/25 flex items-center justify-center text-white shadow-lg transition cursor-pointer"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-3 space-y-1">
                  <p className="font-bold text-xs text-white truncate group-hover:text-rose-400 transition">
                    {m.title}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>{m.certificate || 'UA'}</span>
                    <span>{m.formats?.[0] || '2D'}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Active Offers */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
          Active Offers (Click to Copy)
        </h2>
        <div className="grid sm:grid-cols-3 gap-4">
          {Object.values(PROMO_CODES || {}).map((p) => (
            <button
              key={p.code}
              type="button"
              onClick={() => copyPromo(p.code)}
              className="text-left p-4 rounded-2xl bg-[#121826] border border-white/[0.08] hover:border-[#f84464]/60 transition space-y-1"
            >
              <p className="text-xs font-extrabold text-[#f84464] tracking-wider">{p.code}</p>
              <p className="text-xs text-slate-300">{p.description || p.label}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Complete-Screen Trailer Theater Overlay */}
      {fullscreenMovie && (
        <div
          ref={fsOverlayRef}
          role="dialog"
          aria-modal="true"
          aria-label={`${fullscreenMovie.title} full screen trailer`}
          style={{ zIndex: 9999 }}
          className="fixed inset-0 w-screen h-screen bg-[#05070e]/95 backdrop-blur-2xl flex flex-col"
        >
          <div className="relative z-20 flex items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-gradient-to-b from-black/90 via-black/50 to-transparent">
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#f84464]/20 border border-[#f84464]/40 text-[10px] font-extrabold tracking-widest uppercase text-rose-300 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-[#f84464] animate-pulse" />
                Trailer
              </span>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-lg font-extrabold text-white truncate">
                  {fullscreenMovie.title}
                </h2>
                <p className="text-[11px] text-slate-400 truncate">
                  {fullscreenMovie.genre} · {fullscreenMovie.certificate} · {fullscreenMovie.runtime} · ★ {fullscreenMovie.rating}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={(e) => toggleMovieMute(fullscreenMovie.id, e)}
                aria-label="Toggle trailer sound"
                className="apple-press h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                {isMuted(fullscreenMovie.id) ? (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span className="hidden sm:inline">Muted</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span className="hidden sm:inline">Sound On</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={closeFullscreen}
                aria-label="Minimize trailer"
                className="apple-press h-9 px-3.5 rounded-xl bg-[#f84464] hover:bg-[#e11d48] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-lg shadow-rose-500/30 transition cursor-pointer"
              >
                <Minimize2 className="w-4 h-4" />
                <span>Minimize</span>
              </button>
            </div>
          </div>

          <div className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-black overflow-hidden">
            {fullscreenMovie.trailerKey ? (
              <iframe
                key={`fs-${fullscreenMovie.id}-${isMuted(fullscreenMovie.id)}`}
                src={getYouTubeEmbedUrl(fullscreenMovie.trailerKey, isMuted(fullscreenMovie.id))}
                title={`${fullscreenMovie.title} official trailer`}
                allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                allowFullScreen
                className="w-full h-full"
              />
            ) : fullscreenMovie.trailerVideoUrl ? (
              <video
                ref={fsVideoRef}
                src={fullscreenMovie.trailerVideoUrl}
                autoPlay
                controls
                loop
                playsInline
                muted={isMuted(fullscreenMovie.id)}
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="text-center space-y-4 p-8 max-w-lg">
                {fullscreenMovie.poster && (
                  <img
                    src={fullscreenMovie.poster}
                    alt={fullscreenMovie.title}
                    referrerPolicy="no-referrer"
                    className="w-44 mx-auto rounded-2xl shadow-2xl border border-white/15"
                  />
                )}
                <p className="text-sm text-slate-300">
                  Add your <code className="px-1.5 py-0.5 rounded bg-white/10 text-rose-300">TMDB_API_KEY</code> to <code className="px-1.5 py-0.5 rounded bg-white/10 text-rose-300">.env.local</code> to stream official YouTube trailers directly inside this player.
                </p>
              </div>
            )}
          </div>

          <div className="relative z-20 px-4 sm:px-6 py-4 bg-gradient-to-t from-black/95 via-black/75 to-transparent flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-300 max-w-2xl line-clamp-2">
              {fullscreenMovie.synopsis}
            </p>
            <button
              type="button"
              onClick={() => {
                const targetId = fullscreenMovie.id;
                closeFullscreen();
                router.push(`/movies/${targetId}`);
              }}
              className="apple-press px-4 py-2 rounded-xl bg-[#f84464] hover:bg-[#e11d48] text-xs font-extrabold text-white inline-flex items-center gap-1.5 shadow-lg shadow-rose-500/25 cursor-pointer"
            >
              <Ticket className="w-3.5 h-3.5" /> Book Tickets
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
