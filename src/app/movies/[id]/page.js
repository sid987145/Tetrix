import Link from 'next/link';
import { getMovieById } from '@/lib/movies';
import ShowtimeClient from '@/components/ShowtimeClient';
import { ArrowLeft } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function MovieDetailPage({ params }) {
  const { id } = await params;
  const { movie } = await getMovieById(id);

  if (!movie) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-white">Movie not found</h1>
        <Link href="/" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#f84464] text-white text-sm font-bold">
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </Link>
      </div>
    );
  }

  return <ShowtimeClient movie={movie} />;
}
