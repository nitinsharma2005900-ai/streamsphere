'use client';

import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { ADMIN_NAV } from '@/components/roleNavConfigs';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

export default function AdminAuditPage() {
  const { user } = useAuth();
  const allowed = Boolean(user?.role === 'admin');

  const { data: auditData } = useQuery({
    queryKey: ['admin-audit'],
    enabled: allowed,
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          action: string;
          resource_type: string;
          resource_id: string | null;
          actor_email: string | null;
          ip_address: string | null;
          created_at: string;
        }>;
      }>('/admin/audit-logs'),
  });

  return (
    <RoleDashboardShell
      title="Security Monitoring & Audit Logs"
      subtitle="Immutable trail of authentication, RBAC changes, content edits, refunds, and system backups."
      badgeLabel="Administrator"
      allowedRoles={['admin']}
      navItems={ADMIN_NAV}
    >
      <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
        <h2 className="mb-4 font-display text-lg font-semibold text-pearl">Recent Audit Events</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-xs text-stone-400">
              <tr>
                <th className="py-2">Action</th>
                <th>Actor</th>
                <th>Resource</th>
                <th>IP</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(auditData?.data || []).map((a) => (
                <tr key={a.id} className="text-stone-200">
                  <td className="py-2.5 font-mono text-xs text-amber-300">{a.action}</td>
                  <td className="text-xs">{a.actor_email || 'system'}</td>
                  <td className="text-xs text-stone-400">{a.resource_type}</td>
                  <td className="font-mono text-xs text-stone-400">{a.ip_address || '127.0.0.1'}</td>
                  <td className="text-xs text-stone-400">{new Date(a.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </RoleDashboardShell>
  );
}
