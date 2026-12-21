import { NextResponse } from 'next/server';
import { verifyPassword, signSessionToken, getSessionCookieConfig } from '@/lib/auth';
import { findUserByEmail } from '@/lib/store';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';
import { isSameOriginRequest, isValidEmail, normalizeEmail } from '@/lib/security';

export async function POST(request) {
  try {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json({ success: false, message: 'Forbidden origin.' }, { status: 403 });
    }
    const rl = await checkRateLimit(`login:${getClientIp(request)}`, { limit: 15, windowMs: 60_000 });
    if (!rl.allowed) {
      return NextResponse.json({ success: false, message: 'Too many login attempts. Please wait a minute.' }, { status: 429 });
    }

    const body = await request.json();
    const email = normalizeEmail(body?.email);
    const password = String(body?.password || '');

    if (!isValidEmail(email) || !password) {
      return NextResponse.json({ success: false, message: 'Valid email and password are required.' }, { status: 400 });
    }

    const user = await findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ success: false, message: 'Invalid email or password.' }, { status: 401 });
    }

    const publicUser = { id: user.id, name: user.name, email: user.email, phone: user.phone || '' };
    const token = signSessionToken(publicUser);
    const response = NextResponse.json({ success: true, user: publicUser });
    response.cookies.set(getSessionCookieConfig(token));
    return response;
  } catch (err) {
    logError('auth.login_failed', err);
    return NextResponse.json({ success: false, message: 'Login failed. Please try again.' }, { status: 500 });
  }
}
