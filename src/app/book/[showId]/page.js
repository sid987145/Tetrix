import Link from 'next/link';
import { decodeShowId } from '@/lib/seatMap';
import { getMovieById } from '@/lib/movies';
import SeatBookingClient from '@/components/SeatBookingClient';
import { ArrowLeft } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function BookShowPage({ params }) {
  const { showId } = await params;
  const show = decodeShowId(showId);

  if (!show) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-white">Invalid showtime link</h1>
        <Link href="/" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#f84464] text-white text-sm font-bold">
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </Link>
      </div>
    );
  }

  const { movie } = await getMovieById(show.movieId);
  return <SeatBookingClient showId={showId} show={show} movie={movie} />;
}
