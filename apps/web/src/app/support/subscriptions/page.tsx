'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { SUPPORT_NAV } from '@/components/roleNavConfigs';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, formatINR } from '@/lib/api';

export default function SupportSubscriptionsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [subFilter, setSubFilter] = useState('all');

  const allowed = Boolean(user && ['subscription_support', 'admin'].includes(user.role));

  const { data: subsData } = useQuery({
    queryKey: ['support-subs'],
    enabled: allowed,
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          email: string;
          full_name: string;
          plan_code: string;
          plan_name: string;
          price_cents: number;
          status: string;
          current_period_end: string;
        }>;
      }>('/admin/subscriptions'),
  });

  const subActionMutation = useMutation({
    mutationFn: ({ subId, action, planCode }: { subId: string; action: 'renew' | 'upgrade' | 'cancel'; planCode?: string }) =>
      apiFetch(`/admin/subscriptions/${subId}/action`, {
        method: 'POST',
        body: JSON.stringify({ action, planCode }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['support-subs'] }),
  });

  const filteredSubs = (subsData?.data || []).filter((s) => (subFilter === 'all' ? true : s.status === subFilter));

  return (
    <RoleDashboardShell
      title="Customer Subscriptions"
      subtitle="Inspect active, expired, and cancelled plans and perform instant renewals, upgrades, or cancellations."
      badgeLabel="Subscription Support"
      allowedRoles={['subscription_support', 'admin']}
      navItems={SUPPORT_NAV}
    >
      <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-pearl">Subscriptions ({filteredSubs.length})</h2>
          <div className="flex gap-2">
            {['all', 'active', 'expired', 'cancelled'].map((st) => (
              <button
                key={st}
                onClick={() => setSubFilter(st)}
                className={`rounded-md px-3 py-1 text-xs capitalize ${subFilter === st ? 'bg-crimson-600 text-white' : 'bg-white/5 text-stone-400'}`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-xs text-stone-400">
              <tr>
                <th className="py-2">Customer</th>
                <th>Plan</th>
                <th>Status</th>
                <th>Period End</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredSubs.map((s) => (
                <tr key={s.id} className="text-stone-200">
                  <td className="py-2.5">
                    <div className="font-medium text-pearl">{s.full_name}</div>
                    <div className="text-xs text-stone-400">{s.email}</div>
                  </td>
                  <td className="text-xs">{s.plan_name} ({formatINR(s.price_cents)})</td>
                  <td>
                    <span className={`rounded px-2 py-0.5 text-xs ${s.status === 'active' ? 'bg-amber-500/20 text-amber-300' : 'bg-crimson-600/30 text-crimson-300'}`}>
                      {s.status}
                    </span>
                  </td>
                  <td className="text-xs text-stone-400">{new Date(s.current_period_end).toLocaleDateString()}</td>
                  <td className="flex flex-wrap gap-1.5 py-2.5">
                    <button onClick={() => subActionMutation.mutate({ subId: s.id, action: 'renew' })} className="rounded bg-purple-600/30 px-2.5 py-1 text-xs text-purple-200 hover:bg-purple-600">
                      Renew
                    </button>
                    <button onClick={() => subActionMutation.mutate({ subId: s.id, action: 'upgrade', planCode: 'ultra' })} className="rounded bg-amber-600/30 px-2.5 py-1 text-xs text-amber-200 hover:bg-amber-600">
                      Upgrade Ultra
                    </button>
                    <button onClick={() => subActionMutation.mutate({ subId: s.id, action: 'cancel' })} className="rounded bg-crimson-600/30 px-2.5 py-1 text-xs text-crimson-200 hover:bg-crimson-600">
                      Cancel
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </RoleDashboardShell>
  );
}
