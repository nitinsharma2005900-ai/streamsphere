'use client';

import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { MEDIA_OPS_NAV } from '@/components/roleNavConfigs';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

export default function MediaOpsIncidentsPage() {
  const { user } = useAuth();
  const allowed = Boolean(user && ['media_ops', 'admin'].includes(user.role));

  const { data: playbackData } = useQuery({
    queryKey: ['media-ops-playback'],
    enabled: allowed,
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          quality: string;
          status: string;
          user_email: string;
          content_title: string;
          device_name: string;
          started_at: string;
        }>;
      }>('/admin/playback-monitoring'),
  });

  const { data: healthData } = useQuery({
    queryKey: ['media-ops-health'],
    enabled: allowed,
    queryFn: () =>
      apiFetch<{
        data: {
          api: { ok: boolean; uptimeSeconds: number };
          database: { ok: boolean; engine: string; latencyMs: number };
          queueMode: string;
          mediaService: { ok: boolean; status: string };
        };
      }>('/admin/system-health'),
  });

  return (
    <RoleDashboardShell
      title="Storage, CDN & Incident Monitoring"
      subtitle="Inspect live signed playback streams, infrastructure health, and media worker diagnostics."
      badgeLabel="Media Operations"
      allowedRoles={['media_ops', 'admin']}
      navItems={MEDIA_OPS_NAV}
    >
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
            <p className="text-xs text-stone-400">Database Engine</p>
            <p className="mt-1 font-display text-xl font-bold text-pearl">
              {healthData?.data.database.engine || 'PostgreSQL'} ({healthData?.data.database.latencyMs ?? 0}ms)
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
            <p className="text-xs text-stone-400">Queue Engine</p>
            <p className="mt-1 font-display text-xl font-bold text-purple-300">
              {healthData?.data.queueMode || 'in-process'}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
            <p className="text-xs text-stone-400">FFmpeg / FastAPI Worker</p>
            <p className="mt-1 font-display text-xl font-bold text-amber-300">
              {healthData?.data.mediaService.ok ? 'Operational' : 'Degraded'}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
          <h2 className="mb-4 font-display text-lg font-semibold text-pearl">Active & Recent Playback Sessions</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 text-xs text-stone-400">
                <tr>
                  <th className="py-2">User</th>
                  <th>Content</th>
                  <th>Device</th>
                  <th>Quality</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(playbackData?.data || []).map((p) => (
                  <tr key={p.id} className="text-stone-200">
                    <td className="py-2.5 text-xs">{p.user_email}</td>
                    <td className="font-medium text-pearl">{p.content_title}</td>
                    <td className="text-xs text-stone-400">{p.device_name || 'Web Player'}</td>
                    <td className="text-xs text-amber-300">{p.quality}</td>
                    <td><span className="rounded bg-purple-500/20 px-2 py-0.5 text-xs text-purple-300">{p.status}</span></td>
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
