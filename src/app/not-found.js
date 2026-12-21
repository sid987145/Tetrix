import Link from 'next/link';
import { Film, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[68vh] max-w-lg flex-col items-center justify-center px-4 text-center space-y-5 animate-apple-enter">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/5 border border-white/10 text-[#f84464]">
        <Film className="h-8 w-8" />
      </div>
      <div>
        <p className="text-xs font-black tracking-[0.25em] text-[#f84464] uppercase">Error 404</p>
        <h1 className="mt-2 text-3xl font-extrabold text-white">Show not found</h1>
        <p className="mt-2 text-sm text-slate-400">The movie, showtime, or booking code you requested is no longer available.</p>
      </div>
      <Link href="/" className="inline-flex items-center gap-2 rounded-xl bg-[#f84464] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-rose-500/25 hover:bg-[#e11d48] transition">
        <ArrowLeft className="h-4 w-4" /> Back to Now Showing
      </Link>
    </div>
  );
}
