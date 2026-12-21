import { NextResponse } from 'next/server';
import { hashPassword, signSessionToken, getSessionCookieConfig } from '@/lib/auth';
import { createUser } from '@/lib/store';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';
import { isSameOriginRequest, isValidEmail, normalizeEmail, sanitizePlainString } from '@/lib/security';

export async function POST(request) {
  try {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json({ success: false, message: 'Forbidden origin.' }, { status: 403 });
    }
    const rl = await checkRateLimit(`reg:${getClientIp(request)}`, { limit: 10, windowMs: 60_000 });
    if (!rl.allowed) {
      return NextResponse.json({ success: false, message: 'Too many signup attempts. Please try again later.' }, { status: 429 });
    }

    const body = await request.json();
    const name = sanitizePlainString(body?.name, 100);
    const email = normalizeEmail(body?.email);
    const phone = sanitizePlainString(body?.phone, 24);
    const password = String(body?.password || '');

    if (!name || name.length < 2) {
      return NextResponse.json({ success: false, message: 'Name must be at least 2 characters.' }, { status: 400 });
    }
    if (!isValidEmail(email)) {
      return NextResponse.json({ success: false, message: 'Please enter a valid email address.' }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ success: false, message: 'Password must be at least 8 characters.' }, { status: 400 });
    }

    const passwordHash = hashPassword(password);
    const result = await createUser({ name, email, phone, passwordHash });
    if (!result.ok) {
      return NextResponse.json({ success: false, message: 'An account with this email already exists.' }, { status: 409 });
    }

    const publicUser = { id: result.user.id, name: result.user.name, email: result.user.email, phone: result.user.phone };
    const token = signSessionToken(publicUser);
    const response = NextResponse.json({ success: true, user: publicUser }, { status: 201 });
    response.cookies.set(getSessionCookieConfig(token));
    return response;
  } catch (err) {
    logError('auth.register_failed', err);
    return NextResponse.json({ success: false, message: 'Registration failed. Please try again.' }, { status: 500 });
  }
}
