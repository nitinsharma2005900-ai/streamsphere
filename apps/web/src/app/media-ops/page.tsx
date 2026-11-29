'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Cpu, Film, Server } from 'lucide-react';
import Link from 'next/link';
import React from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { MEDIA_OPS_NAV } from '@/components/roleNavConfigs';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

export default function MediaOpsOverviewPage() {
  const { user } = useAuth();
  const allowed = Boolean(user && ['media_ops', 'admin'].includes(user.role));

  const { data: assetsData } = useQuery({
    queryKey: ['media-ops-assets'],
    enabled: allowed,
    queryFn: () => apiFetch<{ data: Array<{ id: string; status: string; rendition_count: number }> }>('/admin/assets'),
  });

  const { data: jobsData } = useQuery({
    queryKey: ['media-ops-jobs'],
    enabled: allowed,
    queryFn: () => apiFetch<{ data: Array<{ id: string; status: string; job_type: string }> }>('/admin/jobs'),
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

  const assets = assetsData?.data || [];
  const jobs = jobsData?.data || [];
  const failedJobs = jobs.filter((j) => j.status === 'failed').length;
  const completedJobs = jobs.filter((j) => j.status === 'completed').length;

  const jobBreakdown = [
    { status: 'Completed', count: completedJobs },
    { status: 'Queued/Processing', count: jobs.filter((j) => j.status === 'queued' || j.status === 'processing').length },
    { status: 'Failed', count: failedJobs },
  ];

  return (
    <RoleDashboardShell
      title="Media Operations Console"
      subtitle="Monitor media ingestion, FFmpeg transcoding queues, thumbnail generation, CDN assets, and incident recovery."
      badgeLabel="Media Operations"
      allowedRoles={['media_ops', 'admin']}
      navItems={MEDIA_OPS_NAV}
    >
      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-charcoal-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-stone-400">
            <span>Total Media Assets</span>
            <Film className="h-4 w-4 text-crimson-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-pearl">{assets.length}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-charcoal-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-stone-400">
            <span>Completed Jobs</span>
            <Cpu className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-amber-300">{completedJobs}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-charcoal-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-stone-400">
            <span>Failed Jobs</span>
            <AlertTriangle className="h-4 w-4 text-crimson-500" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-crimson-400">{failedJobs}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-charcoal-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-stone-400">
            <span>FFmpeg Media Service</span>
            <Server className="h-4 w-4 text-purple-400" />
          </div>
          <p className="mt-2 font-display text-xl font-bold text-pearl">
            {healthData?.data.mediaService.ok ? 'Online' : 'Offline'}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-pearl">Transcode Job Queue Status</h2>
            <Link href="/media-ops/jobs" className="text-xs font-medium text-crimson-400 hover:underline">
              Manage Queue →
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={jobBreakdown}>
                <XAxis dataKey="status" stroke="#A8A29E" fontSize={12} />
                <YAxis stroke="#A8A29E" fontSize={12} />
                <Tooltip contentStyle={{ backgroundColor: '#14141F', borderColor: '#333' }} />
                <Bar dataKey="count" fill="#7C3AED" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-6">
          <h2 className="mb-4 font-display text-lg font-semibold text-pearl">Infrastructure & Pipeline Health</h2>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-lg bg-obsidian-950/70 p-3">
              <span className="text-stone-400">API Runtime</span>
              <span className="font-semibold text-amber-300">
                {healthData?.data.api.ok ? `Healthy (${healthData.data.api.uptimeSeconds}s)` : 'Checking...'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-obsidian-950/70 p-3">
              <span className="text-stone-400">PostgreSQL Latency</span>
              <span className="font-semibold text-pearl">
                {healthData ? `${healthData.data.database.latencyMs} ms` : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-obsidian-950/70 p-3">
              <span className="text-stone-400">Queue Mode</span>
              <span className="font-semibold text-purple-300">{healthData?.data.queueMode || 'in-process'}</span>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/media-ops/upload" className="rounded-lg bg-crimson-600 px-4 py-2 text-xs font-semibold text-white hover:bg-crimson-500">
              Upload Media Asset
            </Link>
            <Link href="/media-ops/incidents" className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-pearl hover:bg-white/5">
              Playback & Incident Monitor
            </Link>
          </div>
        </div>
      </div>
    </RoleDashboardShell>
  );
}
