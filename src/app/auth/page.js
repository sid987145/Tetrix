'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Clapperboard, Lock, Mail, Phone, User } from 'lucide-react';
import { useToast } from '@/components/ToastProvider';

export default function AuthPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload = mode === 'login'
        ? { email: form.email, password: form.password }
        : form;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast?.(data.message || 'Authentication failed', 'error');
        return;
      }
      if (data.user) {
        window.dispatchEvent(new CustomEvent('tetrix:auth-change', { detail: data.user }));
      }
      showToast?.(mode === 'login' ? `Welcome back, ${data.user?.name?.split(' ')[0] || ''}!` : 'Account created!');
      router.push('/');
      router.refresh();
    } catch {
      showToast?.('Network error', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14 animate-apple-enter">
      <div className="rounded-3xl bg-[#121826] border border-white/10 p-7 space-y-6 shadow-2xl">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#f84464] flex items-center justify-center mx-auto shadow-lg shadow-rose-500/30">
            <Clapperboard className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold text-white">
            {mode === 'login' ? 'Sign in to Tetrix' : 'Create your Tetrix account'}
          </h1>
          <p className="text-xs text-slate-400">
            Sync your e-tickets and unlock faster checkout.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#192236]">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
              mode === 'login' ? 'bg-[#f84464] text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
              mode === 'register' ? 'bg-[#f84464] text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Full Name"
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#192236] border border-white/10 text-sm text-white placeholder:text-slate-500"
                />
              </div>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="Phone Number (optional)"
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#192236] border border-white/10 text-sm text-white placeholder:text-slate-500"
                />
              </div>
            </>
          )}

          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              placeholder="Email Address"
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#192236] border border-white/10 text-sm text-white placeholder:text-slate-500"
            />
          </div>

          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              placeholder="Password (min 8 characters)"
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#192236] border border-white/10 text-sm text-white placeholder:text-slate-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#f84464] hover:bg-[#e11d48] disabled:opacity-50 text-sm font-extrabold text-white shadow-lg shadow-rose-500/25 transition cursor-pointer"
          >
            {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
