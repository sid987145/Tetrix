const CACHE_TTL_MS = 15 * 60 * 1000;
let cached = null;

const GRADIENTS = [
  'from-amber-600 via-orange-900 to-stone-950',
  'from-sky-700 via-indigo-950 to-slate-950',
  'from-rose-700 via-red-950 to-zinc-950',
  'from-fuchsia-700 via-purple-950 to-slate-950',
  'from-emerald-700 via-teal-950 to-slate-950',
  'from-cyan-700 via-blue-950 to-slate-950',
  'from-red-600 via-rose-950 to-neutral-950',
  'from-indigo-700 via-slate-900 to-zinc-950',
  'from-orange-600 via-rose-950 to-slate-950',
  'from-violet-700 via-purple-950 to-slate-950',
];

const TMDB_GENRE_MAP = {
  28: 'Action',
  12: 'Action',
  16: 'Animation',
  35: 'Drama',
  80: 'Thriller',
  18: 'Drama',
  14: 'Sci-Fi',
  27: 'Thriller',
  9648: 'Thriller',
  10749: 'Drama',
  878: 'Sci-Fi',
  53: 'Thriller',
};

const OFFLINE_MOVIES = [
  { id: 'tmdb-693134', rank: 1, title: 'Dune: Part Two', genre: 'Sci-Fi', formats: ['IMAX 3D', 'DOLBY ATMOS', '2D'], rating: 8.8, votes: '248.2K', runtime: '2h 46m', certificate: 'UA 13+', language: 'English, Hindi', synopsis: 'Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family.', poster: 'https://image.tmdb.org/t/p/w500/lFf6LLrQjYldcZItzOkGmMMigP7.jpg', backdrop: 'https://image.tmdb.org/t/p/w1280/lFf6LLrQjYldcZItzOkGmMMigP7.jpg', trailerKey: '', trailerVideoUrl: '', posterGradient: GRADIENTS[0] },
  { id: 'tmdb-155', rank: 2, title: 'The Dark Knight', genre: 'Action', formats: ['IMAX 3D', 'DOLBY ATMOS'], rating: 9.1, votes: '412.5K', runtime: '2h 32m', certificate: 'UA', language: 'English, Hindi', synopsis: 'Batman raises the stakes in his war on crime as the Joker unleashes chaos on the people of Gotham.', poster: 'https://image.tmdb.org/t/p/w500/qJ2tW6WMUDux911r6m7haRef0WH.jpg', backdrop: 'https://image.tmdb.org/t/p/w1280/qJ2tW6WMUDux911r6m7haRef0WH.jpg', trailerKey: '', trailerVideoUrl: '', posterGradient: GRADIENTS[1] },
  { id: 'tmdb-27205', rank: 3, title: 'Inception', genre: 'Sci-Fi', formats: ['IMAX 3D', 'DOLBY ATMOS', '2D'], rating: 8.9, votes: '354.0K', runtime: '2h 28m', certificate: 'UA 13+', language: 'English, Hindi', synopsis: 'A skilled thief who steals corporate secrets through dream-sharing technology is tasked with planting an idea into a CEO’s mind.', poster: 'https://image.tmdb.org/t/p/w500/qmDpIHrmpJINaRKAfWQfftjCdyi.jpg', backdrop: 'https://image.tmdb.org/t/p/w1280/qmDpIHrmpJINaRKAfWQfftjCdyi.jpg', trailerKey: '', trailerVideoUrl: '', posterGradient: GRADIENTS[2] },
  { id: 'tmdb-383498', rank: 4, title: 'Deadpool 2', genre: 'Action', formats: ['IMAX 3D', '4DX', '2D'], rating: 8.2, votes: '189.4K', runtime: '2h 00m', certificate: 'A', language: 'English, Hindi', synopsis: 'Foul-mouthed mutant mercenary Wade Wilson assembles a team of fellow mutant rogues to protect a young boy from Cable.', poster: 'https://image.tmdb.org/t/p/w500/to0spRl1CMDvyUbOnbb4fTk3VAd.jpg', backdrop: 'https://image.tmdb.org/t/p/w1280/to0spRl1CMDvyUbOnbb4fTk3VAd.jpg', trailerKey: '', trailerVideoUrl: '', posterGradient: GRADIENTS[3] },
  { id: 'tmdb-278', rank: 5, title: 'The Shawshank Redemption', genre: 'Drama', formats: ['DOLBY ATMOS', '2D'], rating: 9.3, votes: '492.1K', runtime: '2h 22m', certificate: 'UA', language: 'English', synopsis: 'Over the course of several years, two convicts form a friendship, seeking consolation and eventual redemption through basic compassion.', poster: 'https://image.tmdb.org/t/p/w500/9O7gLzmreU0nGkIB6K3BsJbzvNv.jpg', backdrop: 'https://image.tmdb.org/t/p/w1280/9O7gLzmreU0nGkIB6K3BsJbzvNv.jpg', trailerKey: '', trailerVideoUrl: '', posterGradient: GRADIENTS[4] },
  { id: 'tmdb-807', rank: 6, title: 'Se7en', genre: 'Thriller', formats: ['DOLBY ATMOS', '2D'], rating: 8.7, votes: '210.8K', runtime: '2h 07m', certificate: 'A', language: 'English', synopsis: 'Two detectives, a rookie and a veteran, hunt a serial killer who uses the seven deadly sins as his motives.', poster: 'https://image.tmdb.org/t/p/w500/6yoghtyTpznpBik8EngEmJskVUO.jpg', backdrop: 'https://image.tmdb.org/t/p/w1280/6yoghtyTpznpBik8EngEmJskVUO.jpg', trailerKey: '', trailerVideoUrl: '', posterGradient: GRADIENTS[5] },
  { id: 'tmdb-293660', rank: 7, title: 'Deadpool', genre: 'Action', formats: ['4DX', 'DOLBY ATMOS', '2D'], rating: 8.4, votes: '275.6K', runtime: '1h 48m', certificate: 'A', language: 'English, Hindi', synopsis: 'Armed with accelerated healing powers and a twisted sense of humor, Wade Wilson hunts down the man who nearly destroyed his life.', poster: 'https://image.tmdb.org/t/p/w500/yGSxMiF0cYuAiyuve5DA6bnWEOI.jpg', backdrop: 'https://image.tmdb.org/t/p/w1280/yGSxMiF0cYuAiyuve5DA6bnWEOI.jpg', trailerKey: '', trailerVideoUrl: '', posterGradient: GRADIENTS[6] },
  { id: 'tmdb-287947', rank: 8, title: 'Shazam!', genre: 'Action', formats: ['IMAX 3D', '4DX', '2D'], rating: 7.9, votes: '134.2K', runtime: '2h 12m', certificate: 'UA 13+', language: 'English, Hindi', synopsis: 'A newly fostered young boy in search of his mother instead finds unexpected super powers and soon gains a powerful enemy.', poster: 'https://image.tmdb.org/t/p/w500/xnopI5Xtky18MPhK40cZAGAOVeV.jpg', backdrop: 'https://image.tmdb.org/t/p/w1280/xnopI5Xtky18MPhK40cZAGAOVeV.jpg', trailerKey: '', trailerVideoUrl: '', posterGradient: GRADIENTS[7] },
  { id: 'itunes-pikachu', rank: 9, title: 'Pokémon Detective Pikachu', genre: 'Animation', formats: ['IMAX 3D', '2D'], rating: 7.8, votes: '118.4K', runtime: '1h 44m', certificate: 'U', language: 'English, Hindi', synopsis: 'In a world where people collect Pokémon to do battle, a boy comes across an intelligent talking Pikachu who seeks to be a detective.', poster: 'https://is3-ssl.mzstatic.com/image/thumb/Video116/v4/d3/ce/51/d3ce519f-5007-14b1-6546-013b0783a126/7c6fa550-934a-42e1-9755-4930e12004e5_POKEMON_DETECTIVE_PIKACHU_Travel_LL_V_DD_KA_TT_2000x3000_300dpi_EN.jpg/600x900bb.jpg', backdrop: '', trailerKey: '', trailerVideoUrl: '', posterGradient: GRADIENTS[8] },
  { id: 'tmdb-920', rank: 10, title: 'Cars', genre: 'Animation', formats: ['DOLBY ATMOS', '2D'], rating: 8.1, votes: '162.3K', runtime: '1h 57m', certificate: 'U', language: 'English, Hindi', synopsis: 'On the way to the biggest race of his life, hotshot rookie race car Lightning McQueen gets stranded in a forgotten desert town.', poster: 'https://image.tmdb.org/t/p/w500/qa6HCwP4Z15l3hpsASz3auugEW6.jpg', backdrop: 'https://image.tmdb.org/t/p/w1280/qa6HCwP4Z15l3hpsASz3auugEW6.jpg', trailerKey: '', trailerVideoUrl: '', posterGradient: GRADIENTS[9] },
];

function buildTmdbRequest(path, key) {
  const trimmed = key.trim();
  // Support both TMDB v4 Bearer Read Access Token (JWT) and v3 API Key seamlessly
  const isBearer = trimmed.length > 60 && trimmed.includes('.');
  const sep = path.includes('?') ? '&' : '?';
  const url = isBearer
    ? `https://api.themoviedb.org/3${path}`
    : `https://api.themoviedb.org/3${path}${sep}api_key=${encodeURIComponent(trimmed)}`;
  const headers = isBearer
    ? { Authorization: `Bearer ${trimmed}`, Accept: 'application/json' }
    : { Accept: 'application/json' };
  return { url, headers };
}

async function fetchTmdbTrailerKey(tmdbId, apiKey) {
  try {
    const { url, headers } = buildTmdbRequest(`/movie/${tmdbId}/videos?language=en-US`, apiKey);
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(6500) });
    if (!res.ok) return '';
    const data = await res.json();
    const videos = Array.isArray(data?.results) ? data.results : [];
    const yt = videos.filter((v) => v.site === 'YouTube' && v.key);
    const preferred =
      yt.find((v) => v.type === 'Trailer' && v.official) ||
      yt.find((v) => v.type === 'Trailer') ||
      yt.find((v) => v.type === 'Teaser') ||
      yt[0];
    return preferred?.key || '';
  } catch {
    return '';
  }
}

async function fetchFromTmdbNowPlaying(apiKey, region) {
  const { url, headers } = buildTmdbRequest(
    `/movie/now_playing?region=${encodeURIComponent(region)}&language=en-US&page=1`,
    apiKey
  );
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`TMDB HTTP ${res.status}`);
  const data = await res.json();
  const list = Array.isArray(data?.results) ? data.results.slice(0, 10) : [];
  if (list.length === 0) throw new Error('TMDB now_playing returned empty list');

  const trailerKeys = await Promise.all(list.map((m) => fetchTmdbTrailerKey(m.id, apiKey)));

  return list.map((m, idx) => {
    const firstGenreId = Array.isArray(m.genre_ids) ? m.genre_ids[0] : null;
    const genre = TMDB_GENRE_MAP[firstGenreId] || 'Action';
    const votesNum = Number(m.vote_count || 0);
    const votes = votesNum >= 1000 ? `${(votesNum / 1000).toFixed(1)}K` : `${Math.max(120, votesNum)}`;
    return {
      id: `tmdb-${m.id}`,
      tmdbId: m.id,
      rank: idx + 1,
      title: m.title || m.original_title || `Now Playing #${idx + 1}`,
      genre,
      formats: idx < 4 ? ['IMAX 3D', 'DOLBY ATMOS', '2D'] : idx < 7 ? ['DOLBY ATMOS', '4DX', '2D'] : ['DOLBY ATMOS', '2D'],
      rating: Number((m.vote_average || 7.8).toFixed(1)),
      votes,
      runtime: '2h 18m',
      certificate: m.adult ? 'A' : 'UA 13+',
      language: (m.original_language || 'en').toUpperCase(),
      releaseDate: m.release_date || '',
      synopsis: m.overview || 'Currently playing in cinemas.',
      poster: m.poster_path ? `https://image.tmdb.org/t/p/w500${m.poster_path}` : '',
      backdrop: m.backdrop_path ? `https://image.tmdb.org/t/p/w1280${m.backdrop_path}` : '',
      trailerKey: trailerKeys[idx] || '',
      trailerVideoUrl: '',
      posterGradient: GRADIENTS[idx % GRADIENTS.length],
    };
  });
}

async function fetchFromItunesRss() {
  const res = await fetch('https://itunes.apple.com/us/rss/topmovies/limit=10/json', {
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`iTunes HTTP ${res.status}`);
  const data = await res.json();
  const entries = data?.feed?.entry;
  if (!Array.isArray(entries) || entries.length === 0) throw new Error('iTunes empty');

  return entries.slice(0, 10).map((entry, idx) => {
    const images = entry['im:image'] || [];
    const poster = (images[images.length - 1]?.label || '').replace(/\d+x\d+bb/, '600x900bb');
    const links = Array.isArray(entry.link) ? entry.link : entry.link ? [entry.link] : [];
    const preview = links.find((l) => l?.attributes?.type === 'video/x-m4v' || l?.attributes?.rel === 'enclosure');
    const rawGenre = entry.category?.attributes?.label || 'Action';
    const genre = /Sci-Fi|Fantasy/i.test(rawGenre)
      ? 'Sci-Fi'
      : /Animation|Kids|Family/i.test(rawGenre)
      ? 'Animation'
      : /Thriller|Horror|Mystery/i.test(rawGenre)
      ? 'Thriller'
      : /Drama|Romance/i.test(rawGenre)
      ? 'Drama'
      : 'Action';
    return {
      id: `itunes-${entry.id?.attributes?.['im:id'] || idx + 1}`,
      rank: idx + 1,
      title: entry['im:name']?.label || `Top Movie #${idx + 1}`,
      genre,
      formats: idx < 4 ? ['IMAX 3D', 'DOLBY ATMOS', '2D'] : ['DOLBY ATMOS', '2D'],
      rating: Number((8.1 + (10 - idx) * 0.11).toFixed(1)),
      votes: `${(95 + (10 - idx) * 24).toFixed(1)}K`,
      runtime: '2h 14m',
      certificate: 'UA 13+',
      language: 'EN',
      synopsis: (entry.summary?.label || 'Now showing worldwide.').slice(0, 240),
      poster,
      backdrop: poster,
      trailerKey: '',
      trailerVideoUrl: preview?.attributes?.href || '',
      posterGradient: GRADIENTS[idx % GRADIENTS.length],
    };
  });
}

export async function getTopTenMovies({ refresh = false } = {}) {
  const now = Date.now();
  if (!refresh && cached && now - cached.fetchedAt < CACHE_TTL_MS) {
    return cached;
  }

  const tmdbKey = process.env.TMDB_API_KEY?.trim();
  const region = (process.env.TMDB_REGION || 'IN').trim().toUpperCase();

  if (tmdbKey) {
    try {
      const movies = await fetchFromTmdbNowPlaying(tmdbKey, region);
      cached = { movies, source: `TMDB Now Playing (${region})`, fetchedAt: now };
      return cached;
    } catch (err) {
      console.warn('[Tetrix] TMDB Now Playing failed, falling back to iTunes RSS:', err.message);
    }
  }

  try {
    const movies = await fetchFromItunesRss();
    cached = { movies, source: 'iTunes Top 10 RSS', fetchedAt: now };
    return cached;
  } catch (err) {
    console.warn('[Tetrix] iTunes RSS failed, falling back to offline catalog:', err.message);
  }

  cached = { movies: OFFLINE_MOVIES, source: 'Curated Catalog', fetchedAt: now };
  return cached;
}

export const getTopMovies = getTopTenMovies;

export async function getMovieById(id) {
  const { movies, source, fetchedAt } = await getTopTenMovies();
  const movie = movies.find((m) => m.id === id) || movies[0] || null;
  return { movie, source, fetchedAt };
}
