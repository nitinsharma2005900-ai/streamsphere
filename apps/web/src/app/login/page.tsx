'use client';

import { Lock, Mail, Film, Clapperboard, Cpu, LifeBuoy, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';

const WORKSPACES = [
  { title: 'Viewer', icon: Film, email: 'viewer@streamsphere.local', detail: 'Movies, series, playback, watch history, playlists, billing and profile.' },
  { title: 'Content Editor', icon: Clapperboard, email: 'editor@streamsphere.local', detail: 'Catalog management, genres, metadata, publishing and content analytics.' },
  { title: 'Media Operations Engineer', icon: Cpu, email: 'mediaops@streamsphere.local', detail: 'Media uploads, assets, processing queues, thumbnails, jobs and incident monitoring.' },
  { title: 'Subscription Support', icon: LifeBuoy, email: 'support@streamsphere.local', detail: 'Subscriptions, payments, sandbox refunds, tickets and devices.' },
  { title: 'Administrator', icon: ShieldCheck, email: 'admin@streamsphere.local', detail: 'User management, permissions, content, analytics, audit logs and system settings.' },
] as const;

const ROLE_HOME: Record<string, string> = { admin: '/admin', content_editor: '/editor', media_ops: '/media-ops', subscription_support: '/support', viewer: '/viewer' };

export default function LoginPage() {
  const { login, user: signedInUser, loading } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [workspace, setWorkspace] = useState('Viewer');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && signedInUser && !submitting) router.replace(ROLE_HOME[signedInUser.role] ?? '/viewer');
  }, [loading, signedInUser, submitting, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      router.replace(ROLE_HOME[user.role] ?? '/viewer');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto grid min-h-[75vh] max-w-6xl items-center gap-8 px-4 py-12 lg:grid-cols-[1.2fr_1fr]">
      <section aria-label="Available workspaces" className="space-y-4">
        <p className="text-xs font-bold uppercase tracking-widest text-rose-400">StreamSphere Workspaces</p>
        <h2 className="text-3xl font-black text-[#faf8f5]">Choose your workspace</h2>
        <p className="text-sm text-stone-400">Choose your account type, then enter your authorized credentials. Access is determined by your account permissions, not your selection.</p>
        <div className="grid gap-3">
          {WORKSPACES.map(({title, icon: Icon, email: account, detail}) => (
            <button key={title} type="button" aria-pressed={workspace === title} onClick={() => { setWorkspace(title); setEmail(account); setPassword(''); setError(''); }} className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition hover:border-amber-400/50 ${workspace === title ? 'border-rose-500/60 bg-rose-950/20' : 'border-white/10 bg-[#14141f]'}`}>
              <Icon className="mt-1 h-6 w-6 shrink-0 text-amber-400" />
              <span><span className="block font-bold text-[#faf8f5]">{title}</span><span className="mt-1 block text-xs text-stone-400">{detail}</span></span>
            </button>
          ))}
        </div>
        <p className="text-xs text-stone-400">Staff access requires an assigned account. Selecting a workspace never grants elevated permissions.</p>
      </section>
      <div className="gradient-border-card w-full rounded-3xl p-8">
        <h1 className="text-2xl font-black text-[#faf8f5]">Sign In to StreamSphere</h1>
        <p className="mt-1 text-sm text-stone-400">Sign in with your assigned account to open your dashboard.</p>

        <p className="mt-4 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-amber-300">Selected workspace: {workspace}</p>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-stone-300">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-white/10 bg-[#0d0d14] py-2.5 pl-10 pr-3 text-sm text-[#faf8f5] outline-none focus:border-rose-500/60"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-stone-300">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <input
                id="login-password"
                type="password"
                required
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
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-400">
          New to StreamSphere?{' '}
          <Link href="/register" className="font-semibold text-amber-400 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
