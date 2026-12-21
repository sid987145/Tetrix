import crypto from 'node:crypto';

export function isRazorpayConfigured() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export async function createRazorpayOrder({ amountInr, receipt, notes = {} }) {
  if (!isRazorpayConfigured()) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Razorpay credentials are required in production.');
    }
    return {
      mode: 'demo',
      orderId: `order_demo_${crypto.randomBytes(6).toString('hex')}`,
      amount: amountInr * 100,
      currency: 'INR',
      keyId: 'rzp_test_demo',
    };
  }
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: amountInr * 100, currency: 'INR', receipt, notes }),
  });
  if (!res.ok) throw new Error('Razorpay order creation failed.');
  const data = await res.json();
  return { mode: 'live', orderId: data.id, amount: data.amount, currency: data.currency, keyId: process.env.RAZORPAY_KEY_ID };
}

export function verifyRazorpayPaymentSignature({ orderId, paymentId, signature }) {
  if (!isRazorpayConfigured()) return process.env.NODE_ENV !== 'production';
  if (!orderId || !paymentId || !signature) return false;
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function verifyRazorpayWebhookSignature(rawBody, signature) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
