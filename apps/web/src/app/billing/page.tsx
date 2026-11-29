'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Crown, Receipt } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, formatINR } from '@/lib/api';

interface BillingResponse {
  subscription: {
    id: string;
    status: string;
    plan_name: string;
    plan_code: string;
    price_cents: number;
    current_period_end: string;
    cancel_at_period_end: boolean;
    max_concurrent_devices: number;
    max_quality: string;
  } | null;
  transactions: Array<{
    id: string;
    amount_cents: number;
    currency: string;
    status: string;
    provider_tx_id: string;
    created_at: string;
  }>;
}

export default function BillingPage() {
  const { user, loading, refreshMe } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['billing', user?.id],
    enabled: Boolean(user),
    queryFn: () => apiFetch<{ data: BillingResponse }>('/subscriptions/current'),
  });

  const cancelMutation = useMutation({
    mutationFn: (immediate: boolean) =>
      apiFetch('/subscriptions/cancel', {
        method: 'POST',
        body: JSON.stringify({ immediate }),
      }),
    onSuccess: async () => {
      await refreshMe().catch(() => {});
      queryClient.invalidateQueries({ queryKey: ['billing'] });
    },
  });

  if (loading) return <p className="p-10 text-stone-400">Verifying your account...</p>;
  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Sign In Required</h1>
        <Link href="/login" className="mt-5 inline-block rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold">
          Sign In
        </Link>
      </div>
    );
  }

  const sub = data?.data?.subscription;

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6">
      <div className="flex flex-wrap gap-4 text-sm font-semibold text-amber-300"><Link href="/viewer">← My dashboard</Link><Link href="/plans">Membership plans</Link><Link href="/viewer/requests">Billing support</Link></div>
      <div className="border-b border-white/10 pb-5">
        <h1 className="flex items-center gap-2 text-3xl font-black text-[#faf8f5]">
          <Crown className="h-7 w-7 text-amber-400" /> Billing & Subscription
        </h1>
        <p className="mt-1 text-sm text-stone-400">Manage your active tier, renewals, and payment receipts.</p>
      </div>

      {cancelMutation.isError && <p role="alert" className="text-sm text-rose-300">{cancelMutation.error.message}</p>}
      {cancelMutation.isSuccess && <p role="status" className="text-sm text-amber-300">Your subscription has been updated.</p>}
      {isError ? <div role="alert" className="rounded-2xl border border-rose-500/30 p-5">Billing details unavailable. <button onClick={() => void refetch()} className="underline">Retry</button></div> : isLoading ? (
        <p className="text-sm text-stone-400">Loading billing details...</p>
      ) : sub ? (
        <div className="gradient-border-card rounded-2xl p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="rounded-full bg-amber-500/20 px-3 py-1 text-xs font-bold uppercase text-amber-300">
                {sub.status}
              </span>
              <h2 className="mt-3 text-2xl font-extrabold text-[#faf8f5]">{sub.plan_name}</h2>
              <p className="mt-1 text-sm text-stone-400">
                {formatINR(sub.price_cents)}/month • {sub.max_quality} • {sub.max_concurrent_devices} devices
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Period ends: {new Date(sub.current_period_end).toLocaleDateString()}
                {sub.cancel_at_period_end ? ' (Cancellation scheduled)' : ''}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/plans"
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-[#faf8f5] hover:bg-white/10"
              >
                Change Plan
              </Link>
              {sub.status === 'active' && !sub.cancel_at_period_end && <button type="button" disabled={cancelMutation.isPending} onClick={() => cancelMutation.mutate(false)} className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold">Cancel at period end</button>}
              {sub.status === 'active' && (
                <button
                  type="button"
                  onClick={() => { if (window.confirm('Cancel now? Authorized playback will end immediately.')) cancelMutation.mutate(true); }}
                  disabled={cancelMutation.isPending}
                  className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900/50"
                >
                  Cancel Immediately
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-white/10 bg-[#14141f] p-8 text-center">
          <p className="text-stone-300">No active subscription found.</p>
          <Link href="/plans" className="mt-4 inline-block rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold">
            Explore Plans
          </Link>
        </div>
      )}

      <div className="rounded-2xl border border-white/10 bg-[#14141f] p-6">
        <h3 className="mb-4 flex items-center gap-2 text-lg font-bold text-[#faf8f5]">
          <Receipt className="h-5 w-5 text-purple-400" /> Payment History
        </h3>
        {isError ? <p className="text-sm text-rose-300">Payment history unavailable.</p> : isLoading ? <p>Loading payments...</p> : (data?.data?.transactions?.length ?? 0) === 0 ? (
          <p className="text-sm text-stone-500">No transactions recorded.</p>
        ) : (
          <div className="divide-y divide-white/10">
            {data!.data.transactions.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-semibold text-[#faf8f5]">{tx.provider_tx_id}</p>
                  <p className="text-xs text-stone-400">{new Date(tx.created_at).toLocaleString()}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-[#faf8f5]">{formatINR(tx.amount_cents)}</p>
                  <span
                    className={`text-xs font-semibold uppercase ${
                      tx.status === 'succeeded' ? 'text-amber-400' : 'text-rose-400'
                    }`}
                  >
                    {tx.status}
                  </span>
                  {['succeeded','refunded'].includes(tx.status) && <Link href={`/receipts/${tx.id}`} className="mt-2 block text-xs font-bold text-amber-300 hover:underline">View / print receipt</Link>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
