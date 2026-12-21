'use client';

import Link from 'next/link';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

export default function GlobalError({ reset }) {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-lg flex-col items-center justify-center px-4 text-center space-y-5 animate-apple-enter">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-extrabold text-white">Something went wrong</h1>
        <p className="text-sm text-slate-400">We hit an unexpected issue loading this view. Your saved bookings are safe.</p>
      </div>
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => reset()} className="inline-flex items-center gap-2 rounded-xl bg-[#f84464] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#e11d48] active:scale-[0.97] transition cursor-pointer">
          <RotateCcw className="h-4 w-4" /> Try Again
        </button>
        <Link href="/" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#121826] px-5 py-2.5 text-sm font-bold text-slate-200 hover:bg-white/10 transition">
          <Home className="h-4 w-4" /> Home
        </Link>
      </div>
    </div>
  );
}
