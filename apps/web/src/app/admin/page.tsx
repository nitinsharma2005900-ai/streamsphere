'use client';

import { useQuery } from '@tanstack/react-query';
import { Activity, BarChart3, Crown, Film, Users } from 'lucide-react';
import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { ADMIN_NAV } from '@/components/roleNavConfigs';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, formatINR } from '@/lib/api';

const CHART_COLORS = ['#E11D48', '#7C3AED', '#F59E0B', '#F97316', '#A78BFA', '#FB7185'];

export default function AdminOverviewPage() {
  const { user } = useAuth();
  const [days, setDays] = useState(30);
  const allowed = Boolean(user?.role === 'admin');

  const { data: analytics } = useQuery({
    queryKey: ['admin-analytics', days],
    enabled: allowed,
    queryFn: () =>
      apiFetch<{
        data: {
          summary: {
            total_users: number;
            active_subs: number;
            total_content: number;
            total_views: number;
            total_revenue_cents: number;
            active_sessions: number;
          };
          planDistribution: Array<{ name: string; count: number }>;
          topContent: Array<{ id: string; title: string; view_count: number; imdb_rating: number }>;
          categoryViews: Array<{ name: string; views: number }>;
          processingJobsByStatus: Array<{ status: string; count: number }>;
          deviceDistribution: Array<{ device_type: string; count: number }>;
          viewingTrends: Array<{ day: string; watch_minutes: number; sessions: number }>;
        };
      }>(`/admin/analytics?days=${days}`),
  });

  const summary = analytics?.data.summary;

  return (
    <RoleDashboardShell
      title="Administrator Studio"
      subtitle="Platform-wide revenue, audience analytics, RBAC governance, audit logs, and system infrastructure."
      badgeLabel="Administrator"
      allowedRoles={['admin']}
      navItems={ADMIN_NAV}
    >
      <div className="mb-6 flex items-center justify-end gap-2">
        <span className="text-xs text-stone-400">Date Range:</span>
        {[7, 30, 90].map((d) => (
          <button
            key={d}
            onClick={() => setDays(d)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${days === d ? 'bg-crimson-600 text-white' : 'bg-charcoal-900 text-stone-400'}`}
          >
            {d}d
          </button>
        ))}
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-charcoal-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-stone-400">
            <span>Total Users</span>
            <Users className="h-4 w-4 text-purple-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-pearl">{summary?.total_users ?? 0}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-charcoal-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-stone-400">
            <span>Active Subscribers</span>
            <Crown className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-amber-300">{summary?.active_subs ?? 0}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-charcoal-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-stone-400">
            <span>Revenue (INR)</span>
            <BarChart3 className="h-4 w-4 text-crimson-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-pearl">
            {formatINR(summary?.total_revenue_cents ?? 0)}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-charcoal-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-stone-400">
            <span>Catalog & Views</span>
            <Activity className="h-4 w-4 text-orange-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-pearl">
            {summary?.total_content ?? 0} <span className="text-sm font-normal text-stone-400">({summary?.total_views ?? 0} views)</span>
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-6">
          <h2 className="mb-4 font-display text-lg font-semibold text-pearl">Viewing Trends (Watch Minutes)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics?.data.viewingTrends || []}>
                <XAxis dataKey="day" stroke="#A8A29E" fontSize={11} />
                <YAxis stroke="#A8A29E" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#14141F', borderColor: '#333' }} />
                <Area type="monotone" dataKey="watch_minutes" stroke="#E11D48" fill="#E11D48" fillOpacity={0.25} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-6">
          <h2 className="mb-4 font-display text-lg font-semibold text-pearl">Subscription Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={analytics?.data.planDistribution || []} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={85} label>
                  {(analytics?.data.planDistribution || []).map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#14141F', borderColor: '#333' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-6">
          <h2 className="mb-4 font-display text-lg font-semibold text-pearl">Top Content Rankings</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={(analytics?.data.topContent || []).slice(0, 6)} layout="vertical">
                <XAxis type="number" stroke="#A8A29E" fontSize={11} />
                <YAxis type="category" dataKey="title" stroke="#A8A29E" fontSize={11} width={120} />
                <Tooltip contentStyle={{ backgroundColor: '#14141F', borderColor: '#333' }} />
                <Bar dataKey="view_count" fill="#7C3AED" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-6">
          <h2 className="mb-4 font-display text-lg font-semibold text-pearl">Playback by Device Type</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.data.deviceDistribution || []}>
                <XAxis dataKey="device_type" stroke="#A8A29E" fontSize={11} />
                <YAxis stroke="#A8A29E" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#14141F', borderColor: '#333' }} />
                <Bar dataKey="count" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </RoleDashboardShell>
  );
}
