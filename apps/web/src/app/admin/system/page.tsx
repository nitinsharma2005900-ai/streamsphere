'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { ADMIN_NAV } from '@/components/roleNavConfigs';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

export default function AdminSystemPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [backupMsg, setBackupMsg] = useState('');
  const [settingValues, setSettingValues] = useState<Record<string, string>>({});
  const allowed = Boolean(user?.role === 'admin');

  const { data: healthData } = useQuery({
    queryKey: ['admin-health'],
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

  const { data: settingsData } = useQuery({
    queryKey: ['admin-settings'],
    enabled: allowed,
    queryFn: () =>
      apiFetch<{
        data: Array<{ key: string; value: string; description: string | null }>;
      }>('/admin/settings'),
  });

  const backupMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ data: { snapshotId: string; status: string } }>('/admin/backups/trigger', {
        method: 'POST',
      }),
    onSuccess: (res) => setBackupMsg(`Backup snapshot created: ${res.data.snapshotId}`),
  });

  const settingMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      apiFetch(`/admin/settings/${key}`, {
        method: 'PATCH',
        body: JSON.stringify({ value }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-settings'] }),
  });

  return (
    <RoleDashboardShell
      title="System Health, Backups & Platform Settings"
      subtitle="Monitor infrastructure telemetry, trigger PostgreSQL backup snapshots, and update platform configuration."
      badgeLabel="Administrator"
      allowedRoles={['admin']}
      navItems={ADMIN_NAV}
    >
      <div className="space-y-8">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
            <p className="text-xs text-stone-400">API Uptime</p>
            <p className="mt-1 font-display text-2xl font-bold text-amber-300">
              {healthData ? `${healthData.data.api.uptimeSeconds}s` : '—'}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
            <p className="text-xs text-stone-400">Database Latency</p>
            <p className="mt-1 font-display text-2xl font-bold text-pearl">
              {healthData ? `${healthData.data.database.latencyMs} ms` : '—'}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
            <p className="text-xs text-stone-400">Media Service (FastAPI)</p>
            <p className="mt-1 font-display text-2xl font-bold text-purple-300">
              {healthData?.data.mediaService.ok ? 'Healthy' : 'Offline'}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-pearl">Database Backups</h2>
              <p className="text-xs text-stone-400">Trigger an on-demand verified PostgreSQL snapshot and audit entry.</p>
            </div>
            <button
              onClick={() => backupMutation.mutate()}
              className="rounded-lg bg-crimson-600 px-4 py-2 text-sm font-semibold text-white hover:bg-crimson-500"
            >
              Trigger Backup Snapshot
            </button>
          </div>
          {backupMsg && <p className="mt-3 text-xs text-amber-300">{backupMsg}</p>}
        </div>

        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-6">
          <h2 className="mb-4 font-display text-lg font-semibold text-pearl">Platform Settings</h2>
          <div className="space-y-4">
            {(settingsData?.data || []).map((s) => (
              <div key={s.key} className="flex flex-col gap-2 rounded-lg bg-obsidian-950/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-mono text-xs font-semibold text-amber-300">{s.key}</p>
                  <p className="text-xs text-stone-400">{s.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    value={settingValues[s.key] ?? s.value}
                    onChange={(e) => setSettingValues((prev) => ({ ...prev, [s.key]: e.target.value }))}
                    className="rounded-lg border border-white/10 bg-charcoal-900 px-3 py-1.5 text-xs text-pearl"
                  />
                  <button
                    onClick={() => settingMutation.mutate({ key: s.key, value: settingValues[s.key] ?? s.value })}
                    className="rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-purple-500"
                  >
                    Save
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </RoleDashboardShell>
  );
}
