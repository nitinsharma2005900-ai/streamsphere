'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import React, { Suspense, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { ApiError, apiFetch, formatINR } from '@/lib/api';

function CheckoutClient() {
  const searchParams = useSearchParams();
  const requestedPlan = searchParams.get('plan');
  const initialPlan = requestedPlan === 'basic' || requestedPlan === 'ultra' ? requestedPlan : 'standard';
  const [planCode, setPlanCode] = useState<'basic' | 'standard' | 'ultra'>(initialPlan);
  const attempt = useRef<string | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { user, loading, refreshMe } = useAuth();
  const queryClient = useQueryClient();
  const plans = useQuery({ queryKey: ['plans'], queryFn: () => apiFetch<{data: {code: 'basic'|'standard'|'ultra'; name: string; price_cents: number}[]}>('/subscriptions/plans', {auth: false}) });
  const selected = plans.data?.data.find(p => p.code === planCode);

  if (loading) return <p className="mx-auto max-w-xl px-4 py-12 text-stone-400">Verifying your session...</p>;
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
      if (!attempt.current) attempt.current = crypto.randomUUID();
      const response = await apiFetch<{data: {receiptId: string; status: string}}>('/subscriptions/checkout', {
        method: 'POST',
        body: JSON.stringify({
          planCode,
          cardLast4: simulateFailure ? '0000' : '4242',
          simulateFailure,
          idempotencyKey: `ui-${user.id}-${attempt.current}`,
        }),
      });
      setReceiptId(response.data.receiptId);
      await queryClient.invalidateQueries({queryKey: ['billing']});
      await refreshMe().catch(() => {});
    } catch (err) {
      if (err instanceof ApiError && [400,402,409].includes(err.status)) attempt.current = null;
      setError(err instanceof ApiError ? err.message : 'Checkout failed. Retry the same attempt safely.');
    } finally {
      setSubmitting(false);
    }
  };

  if (receiptId) return <div className="mx-auto max-w-xl px-4 py-12"><div className="gradient-border-card rounded-3xl p-8"><ShieldCheck className="h-10 w-10 text-amber-400"/><h1 className="mt-4 text-3xl font-black">Test payment recorded</h1><p className="mt-2 text-sm text-stone-300">Your sandbox transaction is recorded. No real money was charged.</p><div className="mt-6 flex flex-wrap gap-3"><Link href={`/receipts/${receiptId}`} className="rounded-xl bg-rose-600 px-4 py-3 font-bold">View receipt</Link><Link href="/billing" className="rounded-xl border border-white/15 px-4 py-3 font-bold">Billing & subscription</Link><Link href="/viewer" className="rounded-xl border border-white/15 px-4 py-3 font-bold">My dashboard</Link></div></div></div>;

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
              disabled={submitting}
              onChange={(e) => { setPlanCode(e.target.value as 'basic' | 'standard' | 'ultra'); attempt.current = null; setError(''); }}
              className="w-full rounded-xl border border-white/10 bg-[#0d0d14] px-3.5 py-2.5 text-sm text-[#faf8f5]"
            >
              {(plans.data?.data ?? []).map(p => <option key={p.code} value={p.code}>{p.name} ({formatINR(p.price_cents)}/month)</option>)}
            </select>
          </div>

          <fieldset className="space-y-3">
            <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-stone-300">Choose test payment result</legend>
            <label className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-950/10 p-4">
              <input type="radio" name="test-result" checked={!simulateFailure} disabled={submitting} onChange={() => { setSimulateFailure(false); attempt.current = null; setError(''); }} className="accent-amber-500" />
              <span><strong className="block text-sm">Successful test payment</strong><span className="text-xs text-stone-400">Test card ending 4242 · activates membership</span></span>
            </label>
            <label className="flex items-center gap-3 rounded-xl border border-white/10 p-4">
              <input type="radio" name="test-result" checked={simulateFailure} disabled={submitting} onChange={() => { setSimulateFailure(true); attempt.current = null; setError(''); }} className="accent-rose-500" />
              <span><strong className="block text-sm">Simulate declined payment</strong><span className="text-xs text-stone-400">Test card ending 0000 · QA failure path only</span></span>
            </label>
          </fieldset>
          {plans.isError && <p role="alert" className="text-sm text-rose-300">Plan prices unavailable. <button type="button" onClick={() => void plans.refetch()} className="underline">Retry</button></p>}
          {selected && <div className="flex justify-between rounded-xl bg-white/5 p-4"><span>Sandbox total</span><strong>{formatINR(selected.price_cents)}</strong></div>}
          <button
            type="submit"
            disabled={submitting || !selected}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-purple-600 py-3 text-sm font-bold text-[#faf8f5] shadow-lg transition hover:brightness-110 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {submitting ? 'Processing...' : simulateFailure ? 'Run decline test' : 'Confirm test payment & activate'}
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
