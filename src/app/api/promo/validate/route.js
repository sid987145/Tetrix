import { NextResponse } from 'next/server';
import { evaluatePromoCode } from '@/lib/constants';

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const result = evaluatePromoCode(body.code, body.subtotal);
  return NextResponse.json({ success: result.valid, ...result }, { status: result.valid ? 200 : 400 });
}
