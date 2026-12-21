import Link from 'next/link';
import { getSessionUser } from '@/lib/auth';
import { getBookingByCode } from '@/lib/store';
import { sanitizeBookingForViewer } from '@/lib/sanitize';
import TicketClient from '@/components/TicketClient';
import { ArrowLeft, Lock } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function TicketDetailPage({ params }) {
  const { code } = await params;
  const booking = await getBookingByCode(code);

  if (!booking) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-white">Ticket not found</h1>
        <p className="text-sm text-slate-400">Double-check your booking code and try again.</p>
        <Link href="/tickets" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#f84464] text-white text-sm font-bold">
          <ArrowLeft className="w-4 h-4" /> Back to My Tickets
        </Link>
      </div>
    );
  }

  const sessionUser = await getSessionUser();
  const verdict = sanitizeBookingForViewer(booking, sessionUser);

  if (!verdict.authorized) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#f84464]/15 border border-[#f84464]/30 flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5 text-[#f84464]" />
        </div>
        <h1 className="text-2xl font-extrabold text-white">Sign in required</h1>
        <p className="text-sm text-slate-400">
          This ticket belongs to a registered Tetrix account. Please sign in with the booking account to view it.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Link href="/auth" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#f84464] text-white text-sm font-bold">
            Sign In
          </Link>
          <Link href="/tickets" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#192236] border border-white/10 text-slate-200 text-sm font-bold">
            <ArrowLeft className="w-4 h-4" /> Back to My Tickets
          </Link>
        </div>
      </div>
    );
  }

  return <TicketClient initialBooking={verdict.booking} />;
}
