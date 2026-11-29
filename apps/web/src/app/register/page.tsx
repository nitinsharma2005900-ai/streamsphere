'use client';

import { Lock, Mail, User } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(email, password, fullName);
      router.replace('/viewer');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to create account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center px-4 py-12">
      <div className="gradient-border-card w-full rounded-3xl p-8">
        <h1 className="text-2xl font-black text-[#faf8f5]">Create Your Account</h1>
        <p className="mt-1 text-sm text-stone-400">Create a Viewer account and discover the StreamSphere movie and series catalog.</p>

        <div className="mt-5 rounded-2xl border border-amber-500/25 bg-amber-950/10 p-4 text-xs leading-relaxed text-stone-300">
          <p className="font-bold text-amber-300">Account type: Viewer</p>
          <p className="mt-1">Browse movies, watch subscribed content, create playlists and manage your profile.</p>
          <p className="mt-2">Content Editor, Media Operations Engineer, Subscription Support and Administrator are assigned staff roles. Already assigned a staff account? <Link href="/login" className="font-semibold text-amber-400 hover:underline">Choose your workspace and sign in.</Link></p>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="reg-name" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-stone-300">
              Full Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <input
                id="reg-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Avery Chen"
                className="w-full rounded-xl border border-white/10 bg-[#0d0d14] py-2.5 pl-10 pr-3 text-sm text-[#faf8f5] outline-none focus:border-rose-500/60"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-stone-300">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="avery@example.com"
                className="w-full rounded-xl border border-white/10 bg-[#0d0d14] py-2.5 pl-10 pr-3 text-sm text-[#faf8f5] outline-none focus:border-rose-500/60"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-stone-300">
              Password (min 8 chars)
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-white/10 bg-[#0d0d14] py-2.5 pl-10 pr-3 text-sm text-[#faf8f5] outline-none focus:border-rose-500/60"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-gradient-to-r from-rose-600 to-purple-600 py-3 text-sm font-bold text-[#faf8f5] shadow-lg transition hover:brightness-110 disabled:opacity-50"
          >
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-400">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-amber-400 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
