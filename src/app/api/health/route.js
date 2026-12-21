import { NextResponse } from 'next/server';
import { getStoreHealth } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const store = await getStoreHealth();
  return NextResponse.json(
    { success: store.ok, status: store.ok ? 'ok' : 'degraded', service: 'tetrix-next', timestamp: new Date().toISOString(), store },
    { status: store.ok ? 200 : 503 }
  );
}
