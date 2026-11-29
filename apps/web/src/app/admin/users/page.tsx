'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { ADMIN_NAV } from '@/components/roleNavConfigs';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

const RBAC_MATRIX = [
  { role: 'viewer', access: 'Catalog, Playback, Watch History, My List, Playlists, Subscriptions, Billing, Devices' },
  { role: 'content_editor', access: 'Content CRUD, Metadata, Posters/Trailers, Categories/Genres, Publishing, Content Analytics' },
  { role: 'media_ops', access: 'Media Upload, Asset Management, Transcode Jobs, Thumbnails, Failed Job Recovery, Playback Monitoring' },
  { role: 'subscription_support', access: 'Customer Subscriptions, Renewals/Upgrades/Cancellations, INR Payments & Refunds, Tickets, Customer Devices' },
  { role: 'admin', access: 'Full Platform Governance, User & Role Management, Audit Logs, System Health, Backups & Platform Settings' },
];

export default function AdminUsersPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const allowed = Boolean(user?.role === 'admin');

  const { data: usersList } = useQuery({
    queryKey: ['admin-users'],
    enabled: allowed,
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          email: string;
          full_name: string;
          role: string;
          is_active: boolean;
          plan_name?: string;
        }>;
      }>('/admin/users'),
  });

  const roleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: string }) =>
      apiFetch(`/admin/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
  });

  return (
    <RoleDashboardShell
      title="Users, Roles & RBAC Permissions"
      subtitle="Manage platform accounts, assign roles, and audit resource-level permissions."
      badgeLabel="Administrator"
      allowedRoles={['admin']}
      navItems={ADMIN_NAV}
    >
      <div className="space-y-8">
        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
          <h2 className="mb-4 font-display text-lg font-semibold text-pearl">Registered Accounts ({usersList?.data.length || 0})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 text-xs text-stone-400">
                <tr>
                  <th className="py-2">Name</th>
                  <th>Email</th>
                  <th>Plan</th>
                  <th>Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(usersList?.data || []).map((u) => (
                  <tr key={u.id} className="text-stone-200">
                    <td className="py-2.5 font-medium text-pearl">{u.full_name}</td>
                    <td className="text-xs text-stone-400">{u.email}</td>
                    <td className="text-xs text-amber-300">{u.plan_name || 'None'}</td>
                    <td>
                      <select
                        value={u.role}
                        onChange={(e) => roleMutation.mutate({ userId: u.id, role: e.target.value })}
                        className="rounded-lg border border-white/10 bg-obsidian-950 px-2.5 py-1 text-xs text-pearl"
                      >
                        <option value="viewer">viewer</option>
                        <option value="content_editor">content_editor</option>
                        <option value="media_ops">media_ops</option>
                        <option value="subscription_support">subscription_support</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
          <h2 className="mb-4 font-display text-lg font-semibold text-pearl">5-Role RBAC Permission Matrix</h2>
          <div className="space-y-3">
            {RBAC_MATRIX.map((r) => (
              <div key={r.role} className="flex flex-col gap-1 rounded-lg bg-obsidian-950/80 p-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="font-mono text-xs font-semibold uppercase text-crimson-400">{r.role}</span>
                <span className="text-xs text-stone-300">{r.access}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </RoleDashboardShell>
  );
}
