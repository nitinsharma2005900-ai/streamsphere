'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { SUPPORT_NAV } from '@/components/roleNavConfigs';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

export default function SupportTicketsAndDevicesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [ticketNotes, setTicketNotes] = useState<Record<string, string>>({});
  const allowed = Boolean(user && ['subscription_support', 'admin'].includes(user.role));

  const { data: ticketsData } = useQuery({
    queryKey: ['support-tickets'],
    enabled: allowed,
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          customer_email: string;
          subject: string;
          category: string;
          priority: string;
          status: string;
          description: string;
          resolution_note: string | null;
        }>;
      }>('/admin/tickets'),
  });

  const { data: devicesData } = useQuery({
    queryKey: ['support-devices'],
    enabled: allowed,
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          user_email: string;
          device_name: string;
          device_type: string;
          os_name: string;
          browser_name: string;
          is_revoked: boolean;
        }>;
      }>('/admin/devices'),
  });

  const ticketMutation = useMutation({
    mutationFn: ({ ticketId, status, resolutionNote }: { ticketId: string; status: string; resolutionNote?: string }) =>
      apiFetch(`/admin/tickets/${ticketId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, resolutionNote }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['support-tickets'] }),
  });

  const revokeDeviceMutation = useMutation({
    mutationFn: (deviceId: string) => apiFetch(`/admin/devices/${deviceId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['support-devices'] }),
  });

  return (
    <RoleDashboardShell
      title="Support Tickets & Customer Devices"
      subtitle="Resolve customer billing/playback tickets and revoke unauthorized or stale customer devices."
      badgeLabel="Subscription Support"
      allowedRoles={['subscription_support', 'admin']}
      navItems={SUPPORT_NAV}
    >
      <div className="space-y-8">
        <div className="space-y-4">
          <h2 className="font-display text-lg font-semibold text-pearl">Support Tickets</h2>
          {(ticketsData?.data || []).map((t) => (
            <div key={t.id} className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="rounded bg-crimson-600/20 px-2 py-0.5 text-xs uppercase text-crimson-300">{t.priority}</span>
                  <h3 className="mt-1 font-semibold text-pearl">{t.subject}</h3>
                  <p className="text-xs text-stone-400">{t.customer_email} • {t.category}</p>
                </div>
                <span className="rounded bg-purple-600/20 px-2.5 py-1 text-xs uppercase text-purple-200">{t.status}</span>
              </div>
              <p className="mt-3 text-sm text-stone-300">{t.description}</p>
              {t.resolution_note && <p className="mt-2 text-xs text-amber-300">Note: {t.resolution_note}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                <input
                  value={ticketNotes[t.id] || ''}
                  onChange={(e) => setTicketNotes((prev) => ({ ...prev, [t.id]: e.target.value }))}
                  placeholder="Resolution note..."
                  className="min-w-60 flex-1 rounded-lg border border-white/10 bg-obsidian-950 px-3 py-1.5 text-xs text-pearl"
                />
                <button
                  onClick={() => ticketMutation.mutate({ ticketId: t.id, status: 'in_progress', resolutionNote: ticketNotes[t.id] })}
                  className="rounded bg-purple-600/30 px-3 py-1.5 text-xs text-purple-200 hover:bg-purple-600"
                >
                  Mark In Progress
                </button>
                <button
                  onClick={() => ticketMutation.mutate({ ticketId: t.id, status: 'resolved', resolutionNote: ticketNotes[t.id] || 'Resolved by support' })}
                  className="rounded bg-crimson-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-crimson-500"
                >
                  Resolve Ticket
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
          <h2 className="mb-4 font-display text-lg font-semibold text-pearl">Customer Registered Devices</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 text-xs text-stone-400">
                <tr>
                  <th className="py-2">Customer</th>
                  <th>Device</th>
                  <th>OS / Browser</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(devicesData?.data || []).map((d) => (
                  <tr key={d.id} className="text-stone-200">
                    <td className="py-2.5 text-xs">{d.user_email}</td>
                    <td className="font-medium text-pearl">{d.device_name}</td>
                    <td className="text-xs text-stone-400">{d.os_name} / {d.browser_name}</td>
                    <td>
                      <span className={`rounded px-2 py-0.5 text-xs ${d.is_revoked ? 'bg-crimson-600/30 text-crimson-300' : 'bg-amber-500/20 text-amber-300'}`}>
                        {d.is_revoked ? 'Revoked' : 'Active'}
                      </span>
                    </td>
                    <td>
                      {!d.is_revoked && (
                        <button
                          onClick={() => revokeDeviceMutation.mutate(d.id)}
                          className="inline-flex items-center gap-1 rounded bg-crimson-600/20 px-2.5 py-1 text-xs text-crimson-300 hover:bg-crimson-600 hover:text-white"
                        >
                          <Trash2 className="h-3 w-3" /> Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </RoleDashboardShell>
  );
}
