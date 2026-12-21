import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  return NextResponse.json({
    success: true,
    user: user ? { id: user.id, name: user.name, email: user.email, phone: user.phone || '' } : null,
  });
}
