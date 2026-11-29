'use client';

import { CreditCard, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { Suspense, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { ApiError, apiFetch } from '@/lib/api';

function CheckoutClient() {
  const searchParams = useSearchParams();
  const initialPlan = (searchParams.get('plan') || 'standard') as 'basic' | 'standard' | 'ultra';
  const [planCode, setPlanCode] = useState<'basic' | 'standard' | 'ultra'>(initialPlan);
  const [cardLast4, setCardLast4] = useState('4242');
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { user, refreshMe } = useAuth();
  const router = useRouter();

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Sign In to Complete Checkout</h1>
        <Link href="/login" className="mt-5 inline-block rounded-xl bg-rose-600 px-6 py-3 text-sm font-bold">
          Sign In
        </Link>
      </div>
    );
  }

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiFetch('/subscriptions/checkout', {
        method: 'POST',
        body: JSON.stringify({
          planCode,
          cardLast4,
          simulateFailure,
          idempotencyKey: `ui-${user.id}-${planCode}-${Date.now()}`,
        }),
      });
      await refreshMe();
      router.push('/billing');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Checkout failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <div className="gradient-border-card rounded-3xl p-8">
        <div className="flex items-center gap-2 text-amber-400">
          <CreditCard className="h-5 w-5" />
          <span className="text-xs font-bold uppercase tracking-wider">Sandbox Payment Gateway</span>
        </div>
        <h1 className="mt-2 text-2xl font-black text-[#faf8f5]">Activate Membership</h1>
        <p className="mt-1 text-sm text-stone-400">
          Simulated payment sandbox — no real card charges are processed.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleCheckout} className="mt-6 space-y-4">
          <div>
            <label htmlFor="plan-select" className="mb-1.5 block text-xs font-semibold uppercase text-stone-300">
              Selected Plan
            </label>
            <select
              id="plan-select"
              value={planCode}
              onChange={(e) => setPlanCode(e.target.value as 'basic' | 'standard' | 'ultra')}
              className="w-full rounded-xl border border-white/10 bg-[#0d0d14] px-3.5 py-2.5 text-sm text-[#faf8f5]"
            >
              <option value="basic">StreamSphere Basic (₹149/month)</option>
              <option value="standard">StreamSphere Standard (₹299/month)</option>
              <option value="ultra">StreamSphere Ultra 4K (₹499/month)</option>
            </select>
          </div>

          <div>
            <label htmlFor="card-last4" className="mb-1.5 block text-xs font-semibold uppercase text-stone-300">
              Sandbox Card Last 4 Digits (use 0000 to test decline)
            </label>
            <input
              id="card-last4"
              type="text"
              maxLength={4}
              minLength={4}
              required
              value={cardLast4}
              onChange={(e) => setCardLast4(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0d0d14] px-3.5 py-2.5 text-sm text-[#faf8f5]"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-stone-400">
            <input
              type="checkbox"
              checked={simulateFailure}
              onChange={(e) => setSimulateFailure(e.target.checked)}
              className="accent-rose-600"
            />
            Simulate payment gateway decline (for QA testing)
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-purple-600 py-3 text-sm font-bold text-[#faf8f5] shadow-lg transition hover:brightness-110 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {submitting ? 'Processing...' : 'Confirm & Activate Plan'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-xl px-4 py-12 text-stone-400">Loading checkout...</div>}>
      <CheckoutClient />
    </Suspense>
  );
}
