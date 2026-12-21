# Tetrix — Production Next.js 15 Cinema & Seat Booking Platform

## Quick Start (With Your TMDB API Key)

1. Install dependencies:
   ```bash
   cd tetrix-next
   npm install
   ```
2. Create `.env.local` from `.env.example` and paste your TMDB API Key:
   ```bash
   cp .env.example .env.local
   ```
   Set `TMDB_API_KEY=<your_tmdb_v3_key_or_v4_bearer_token>` and `TMDB_REGION=IN` (or any ISO-3166 country code).
3. Run locally:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000`.

## What's Included
- **Live Theatrical Releases**: Fetches movies currently playing in cinemas via TMDB `/3/movie/now_playing?region=IN` plus official YouTube trailers via `/3/movie/{id}/videos` (with automatic fallback to Apple iTunes Top 10 RSS and a curated TMDB catalog).
- **Netflix-Style Card Trailers**: Hover any movie card to play its trailer inline, toggle **per-card** sound mute/unmute without triggering navigation, or click **Maximize** to launch the complete-screen trailer theater (`Esc` to minimize).
- **Production Hardening**: Scrypt + HMAC-SHA256 HttpOnly auth, PostgreSQL (`db/schema.sql`) + Redis DAO with local atomic JSON fallback, Razorpay HMAC webhook verification, rate limiting, and CSP/HSTS headers in `next.config.mjs`.
