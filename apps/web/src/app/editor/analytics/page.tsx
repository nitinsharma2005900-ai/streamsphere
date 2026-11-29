'use client';

import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { EDITOR_NAV } from '@/components/roleNavConfigs';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

export default function EditorAnalyticsPage() {
  const { user } = useAuth();
  const allowed = Boolean(user && ['content_editor', 'admin'].includes(user.role));

  const { data: analyticsData } = useQuery({
    queryKey: ['editor-analytics'],
    enabled: allowed,
    queryFn: () =>
      apiFetch<{
        data: {
          topContent: Array<{ title: string; view_count: number; imdb_rating: number }>;
          categoryViews: Array<{ name: string; views: number }>;
        };
      }>('/admin/analytics?days=30'),
  });

  return (
    <RoleDashboardShell
      title="Content Performance Analytics"
      subtitle="Database-driven view counts, IMDb ratings, and genre engagement metrics."
      badgeLabel="Content Editor"
      allowedRoles={['content_editor', 'admin']}
      navItems={EDITOR_NAV}
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-6">
          <h2 className="mb-4 font-display text-lg font-semibold text-pearl">Top Performing Titles (Views)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analyticsData?.data.topContent || []} layout="vertical">
                <XAxis type="number" stroke="#A8A29E" fontSize={11} />
                <YAxis type="category" dataKey="title" stroke="#A8A29E" fontSize={11} width={130} />
                <Tooltip contentStyle={{ backgroundColor: '#14141F', borderColor: '#333' }} />
                <Bar dataKey="view_count" fill="#E11D48" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-6">
          <h2 className="mb-4 font-display text-lg font-semibold text-pearl">Views by Category</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analyticsData?.data.categoryViews || []}>
                <XAxis dataKey="name" stroke="#A8A29E" fontSize={11} />
                <YAxis stroke="#A8A29E" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#14141F', borderColor: '#333' }} />
                <Bar dataKey="views" fill="#7C3AED" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-white/10 bg-charcoal-900/80 p-6">
        <h2 className="mb-4 font-display text-lg font-semibold text-pearl">Top Content Leaderboard</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-xs text-stone-400">
              <tr>
                <th className="py-2">Title</th>
                <th>Total Views</th>
                <th>IMDb Rating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {(analyticsData?.data.topContent || []).map((row) => (
                <tr key={row.title} className="text-stone-200">
                  <td className="py-2.5 font-medium text-pearl">{row.title}</td>
                  <td className="text-amber-300">{row.view_count}</td>
                  <td>{row.imdb_rating}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </RoleDashboardShell>
  );
}
