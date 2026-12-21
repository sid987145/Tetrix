import { NextResponse } from 'next/server';
import { verifyRazorpayWebhookSignature } from '@/lib/payments';
import { logInfo } from '@/lib/logger';

export async function POST(request) {
  const rawBody = await request.text();
  const signature = request.headers.get('x-razorpay-signature');
  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ success: false, message: 'Invalid signature.' }, { status: 401 });
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ success: false, message: 'Invalid JSON payload.' }, { status: 400 });
  }

  logInfo('razorpay.webhook', {
    event: event?.event || 'unknown',
    paymentId: event?.payload?.payment?.entity?.id || null,
  });
  return NextResponse.json({ success: true, received: true });
}
