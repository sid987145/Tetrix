import { NextResponse } from 'next/server';
import { getTopTenMovies } from '@/lib/movies';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const refresh = searchParams.get('refresh') === 'true';
  const data = await getTopTenMovies({ refresh });
  return NextResponse.json({
    success: true,
    count: Array.isArray(data.movies) ? data.movies.length : 0,
    ...data,
  });
}
