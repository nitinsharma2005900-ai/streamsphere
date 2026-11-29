'use client';

import { useQuery } from '@tanstack/react-query';
import { Check, Crown } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, formatINR } from '@/lib/api';

interface Plan {
  id: string;
  code: string;
  name: string;
  description: string;
  price_cents: number;
  max_concurrent_devices: number;
  max_quality: string;
  features: string[];
}

export default function PlansPage() {
  const { subscription } = useAuth();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['plans'],
    queryFn: () => apiFetch<{ data: Plan[] }>('/subscriptions/plans', { auth: false }),
  });

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-12 sm:px-6">
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-amber-300">
          <Crown className="h-3.5 w-3.5" /> Flexible Memberships
        </span>
        <h1 className="mt-3 text-4xl font-black text-[#faf8f5]">StreamSphere Subscription Plans</h1>
        <p className="mt-2 text-sm text-stone-400">
          Upgrade, downgrade, or cancel anytime. Every tier includes full entitlement protection.
        </p>
      </div>

      <p className="text-center text-sm text-amber-300">Assessment sandbox · No real payments are charged. <Link href="/billing" className="underline">Payment history & receipts</Link></p>
      {isError ? <p role="alert" className="text-center text-rose-300">Plans unavailable. <button onClick={() => void refetch()} className="underline">Retry</button></p> : isLoading ? (
        <p className="text-center text-stone-400">Loading membership plans...</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-3">
          {(data?.data ?? []).map((plan) => {
            const isCurrent = subscription?.status === 'active' && subscription.plan_code === plan.code;
            return (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-3xl p-7 ${
                  plan.code === 'ultra'
                    ? 'border-2 border-amber-500/70 bg-gradient-to-b from-[#25180c] to-[#11111a]'
                    : 'border border-white/10 bg-[#14141f]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold text-[#faf8f5]">{plan.name}</h2>
                    {isCurrent && (
                      <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                        Current
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-stone-400">{plan.description}</p>
                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="text-4xl font-black text-[#faf8f5]">
                      {formatINR(plan.price_cents)}
                    </span>
                    <span className="text-sm text-stone-400">/ month</span>
                  </div>
                  <ul className="mt-6 space-y-3">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-center gap-2 text-sm text-stone-200">
                        <Check className="h-4 w-4 shrink-0 text-amber-400" /> {f}
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={`/checkout?plan=${plan.code}`}
                  className="mt-8 block w-full rounded-xl bg-gradient-to-r from-rose-600 to-purple-600 py-3 text-center text-sm font-bold text-[#faf8f5] transition hover:brightness-110"
                >
                  {isCurrent ? 'Renew Plan' : `Choose ${plan.code.toUpperCase()}`}
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
