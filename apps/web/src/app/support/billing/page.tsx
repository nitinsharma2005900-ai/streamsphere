'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import React from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { SUPPORT_NAV } from '@/components/roleNavConfigs';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, formatINR } from '@/lib/api';

export default function SupportBillingPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const allowed = Boolean(user && ['subscription_support', 'admin'].includes(user.role));

  const { data: paymentsData } = useQuery({
    queryKey: ['support-payments'],
    enabled: allowed,
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          user_email: string;
          amount_cents: number;
          currency: string;
          status: string;
          provider_tx_id: string;
          created_at: string;
        }>;
      }>('/admin/payments'),
  });

  const refundMutation = useMutation({
    mutationFn: (txId: string) => apiFetch(`/admin/payments/${txId}/refund`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['support-payments'] }),
  });

  return (
    <RoleDashboardShell
      title="Payment History & Sandbox Refunds"
      subtitle="Review customer INR billing transactions and issue sandbox refunds."
      badgeLabel="Subscription Support"
      allowedRoles={['subscription_support', 'admin']}
      navItems={SUPPORT_NAV}
    >
      <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
        <h2 className="mb-4 font-display text-lg font-semibold text-pearl">INR Payment Transactions</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-xs text-stone-400">
              <tr>
                <th className="py-2">Customer</th>
                <th>Transaction ID</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Refund</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(paymentsData?.data || []).map((p) => (
                <tr key={p.id} className="text-stone-200">
                  <td className="py-2.5 text-xs">{p.user_email}</td>
                  <td className="font-mono text-xs text-stone-400">{p.provider_tx_id}</td>
                  <td className="font-semibold text-amber-300">{formatINR(p.amount_cents)}</td>
                  <td>
                    <span className={`rounded px-2 py-0.5 text-xs ${p.status === 'refunded' ? 'bg-purple-500/20 text-purple-300' : 'bg-amber-500/20 text-amber-300'}`}>
                      {p.status}
                    </span>
                  </td>
                  <td>
                    {p.status === 'succeeded' && (
                      <button
                        onClick={() => refundMutation.mutate(p.id)}
                        className="inline-flex items-center gap-1 rounded bg-crimson-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-crimson-500"
                      >
                        <RefreshCw className="h-3 w-3" /> Sandbox Refund
                      </button>
                    )}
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
