'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import React from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { MEDIA_OPS_NAV } from '@/components/roleNavConfigs';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

export default function MediaOpsJobsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const allowed = Boolean(user && ['media_ops', 'admin'].includes(user.role));

  const { data: jobsData } = useQuery({
    queryKey: ['media-ops-jobs'],
    enabled: allowed,
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          job_type: string;
          status: string;
          attempt_count: number;
          max_attempts: number;
          error_message: string | null;
          original_filename: string;
          content_title: string;
        }>;
      }>('/admin/jobs'),
  });

  const retryJobMutation = useMutation({
    mutationFn: (jobId: string) => apiFetch(`/admin/jobs/${jobId}/retry`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media-ops-jobs'] });
      queryClient.invalidateQueries({ queryKey: ['media-ops-assets'] });
    },
  });

  return (
    <RoleDashboardShell
      title="Transcoding Jobs & Processing Queues"
      subtitle="Inspect FFmpeg transcoding & thumbnail generation queues and recover failed jobs."
      badgeLabel="Media Operations"
      allowedRoles={['media_ops', 'admin']}
      navItems={MEDIA_OPS_NAV}
    >
      <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
        <h2 className="mb-4 font-display text-lg font-semibold text-pearl">Processing Queue & Job Status</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-xs text-stone-400">
              <tr>
                <th className="py-2">Content / File</th>
                <th>Job Type</th>
                <th>Status</th>
                <th>Attempts</th>
                <th>Error</th>
                <th>Recovery</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(jobsData?.data || []).map((j) => (
                <tr key={j.id} className="text-stone-200">
                  <td className="py-2.5">
                    <div className="font-medium text-pearl">{j.content_title || 'Media Asset'}</div>
                    <div className="text-xs text-stone-400">{j.original_filename}</div>
                  </td>
                  <td className="text-xs uppercase">{j.job_type}</td>
                  <td>
                    <span className={`rounded px-2 py-0.5 text-xs ${j.status === 'failed' ? 'bg-crimson-600/30 text-crimson-300' : 'bg-purple-500/20 text-purple-300'}`}>
                      {j.status}
                    </span>
                  </td>
                  <td className="text-xs">{j.attempt_count}/{j.max_attempts}</td>
                  <td className="max-w-xs truncate text-xs text-stone-400">{j.error_message || '—'}</td>
                  <td>
                    {j.status === 'failed' && (
                      <button
                        onClick={() => retryJobMutation.mutate(j.id)}
                        className="inline-flex items-center gap-1 rounded bg-crimson-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-crimson-500"
                      >
                        <RefreshCw className="h-3 w-3" /> Retry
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
