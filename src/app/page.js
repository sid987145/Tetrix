import { getTopTenMovies } from '@/lib/movies';
import HomeClient from '@/components/HomeClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const { movies, source, fetchedAt } = await getTopTenMovies();
  return <HomeClient initialMovies={movies} initialSource={source} initialFetchedAt={fetchedAt} />;
}
