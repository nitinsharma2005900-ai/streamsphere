'use client';

import { useQuery } from '@tanstack/react-query';
import { BarChart3, Film, FolderPlus, Layers } from 'lucide-react';
import Link from 'next/link';
import React from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { EDITOR_NAV } from '@/components/roleNavConfigs';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

export default function ContentEditorOverviewPage() {
  const { user } = useAuth();
  const allowed = Boolean(user && ['content_editor', 'admin'].includes(user.role));

  const { data: contentData } = useQuery({
    queryKey: ['editor-content'],
    enabled: allowed,
    queryFn: () => apiFetch<{ data: Array<{ id: string; title: string; status: string; type: string; view_count: number }> }>('/admin/content'),
  });

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    enabled: allowed,
    queryFn: () => apiFetch<{ data: Array<{ id: string; name: string }> }>('/catalog/categories', { auth: false }),
  });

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

  const items = contentData?.data || [];
  const publishedCount = items.filter((c) => c.status === 'published').length;
  const draftCount = items.filter((c) => c.status === 'draft').length;

  return (
    <RoleDashboardShell
      title="Content Editor Studio"
      subtitle="Manage movies, web series, metadata, posters, trailers, categories, and editorial analytics."
      badgeLabel="Content Editor"
      allowedRoles={['content_editor', 'admin']}
      navItems={EDITOR_NAV}
    >
      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-charcoal-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-stone-400">
            <span>Total Catalog Titles</span>
            <Film className="h-4 w-4 text-crimson-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-pearl">{items.length}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-charcoal-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-stone-400">
            <span>Published</span>
            <Layers className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-amber-300">{publishedCount}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-charcoal-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-stone-400">
            <span>Drafts</span>
            <BarChart3 className="h-4 w-4 text-purple-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-purple-300">{draftCount}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-charcoal-900/90 p-5">
          <div className="flex items-center justify-between text-xs text-stone-400">
            <span>Genres & Categories</span>
            <FolderPlus className="h-4 w-4 text-orange-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-pearl">{categoriesData?.data.length ?? 0}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-pearl">Top Content by Views</h2>
            <Link href="/editor/analytics" className="text-xs font-medium text-crimson-400 hover:underline">
              Full Analytics →
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={(analyticsData?.data.topContent || []).slice(0, 6)} layout="vertical">
                <XAxis type="number" stroke="#A8A29E" fontSize={11} />
                <YAxis type="category" dataKey="title" stroke="#A8A29E" fontSize={11} width={120} />
                <Tooltip contentStyle={{ backgroundColor: '#14141F', borderColor: '#333' }} />
                <Bar dataKey="view_count" fill="#E11D48" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-pearl">Views by Category</h2>
            <Link href="/editor/categories" className="text-xs font-medium text-amber-400 hover:underline">
              Manage Categories →
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analyticsData?.data.categoryViews || []}>
                <XAxis dataKey="name" stroke="#A8A29E" fontSize={11} />
                <YAxis stroke="#A8A29E" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#14141F', borderColor: '#333' }} />
                <Bar dataKey="views" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/editor/catalog" className="rounded-lg bg-crimson-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-crimson-500">
          Add or Edit Movies & Web Series
        </Link>
        <Link href="/editor/categories" className="rounded-lg border border-white/15 bg-charcoal-900 px-4 py-2.5 text-sm font-semibold text-pearl hover:bg-white/5">
          Manage Genres & Categories
        </Link>
      </div>
    </RoleDashboardShell>
  );
}
