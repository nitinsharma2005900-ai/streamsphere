'use client';

import { Check, Monitor, Settings, User } from 'lucide-react';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

export default function ProfilePage() {
  const { user, subscription, loading, refreshMe } = useAuth();
  const [fullName, setFullName] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (user) setFullName(user.fullName);
  }, [user]);

  if (!loading && !user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Sign In Required</h1>
        <Link href="/login" className="mt-5 inline-block rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold">
          Sign In
        </Link>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ fullName }),
    });
    await refreshMe();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-10 sm:px-6">
      <div className="border-b border-white/10 pb-5">
        <h1 className="flex items-center gap-2 text-3xl font-black text-[#faf8f5]">
          <User className="h-7 w-7 text-rose-500" /> Account Profile
        </h1>
        <p className="mt-1 text-sm text-stone-400">Manage your identity, membership tier, and linked devices.</p>
      </div>

      {user && (
        <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-white/10 bg-[#14141f] p-6">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-stone-400">Email</label>
            <input
              type="email"
              disabled
              value={user.email}
              className="w-full rounded-xl border border-white/10 bg-[#0d0d14] px-3.5 py-2.5 text-sm text-stone-400"
            />
          </div>
          <div>
            <label htmlFor="profile-name" className="mb-1 block text-xs font-semibold uppercase text-stone-400">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0d0d14] px-3.5 py-2.5 text-sm text-[#faf8f5]"
            />
          </div>
          <div className="flex items-center justify-between pt-2">
            <span className="rounded-lg bg-purple-950/50 px-3 py-1 text-xs font-semibold uppercase text-purple-300">
              Role: {user.role.replace('_', ' ')}
            </span>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-[#faf8f5]"
            >
              {saved && <Check className="h-4 w-4 text-amber-300" />}
              {saved ? 'Saved' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/devices" className="rounded-2xl border border-white/10 bg-[#14141f] p-5 hover:border-rose-500/40">
          <Monitor className="mb-2 h-5 w-5 text-amber-400" />
          <h2 className="font-bold text-[#faf8f5]">Device Management</h2>
          <p className="mt-1 text-xs text-stone-400">Inspect active sessions and revoke old devices.</p>
        </Link>
        <Link href="/settings" className="rounded-2xl border border-white/10 bg-[#14141f] p-5 hover:border-purple-500/40">
          <Settings className="mb-2 h-5 w-5 text-purple-400" />
          <h2 className="font-bold text-[#faf8f5]">Playback Settings</h2>
          <p className="mt-1 text-xs text-stone-400">
            Current tier: {subscription?.plan_name ?? 'No active plan'}
          </p>
        </Link>
      </div>
    </div>
  );
}
