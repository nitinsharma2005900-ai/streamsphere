'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { ADMIN_NAV } from '@/components/roleNavConfigs';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

export default function AdminContentPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<'movie' | 'series'>('movie');
  const [newYear, setNewYear] = useState(2026);
  const [newPlan, setNewPlan] = useState<'basic' | 'standard' | 'ultra'>('standard');
  const [newSynopsis, setNewSynopsis] = useState('');

  const allowed = Boolean(user?.role === 'admin');

  const { data: contentList } = useQuery({
    queryKey: ['admin-content'],
    enabled: allowed,
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          title: string;
          type: string;
          release_year: number;
          required_plan_code: string;
          status: string;
          view_count: number;
        }>;
      }>('/admin/content'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/admin/content', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle,
          type: newType,
          releaseYear: newYear,
          requiredPlanCode: newPlan,
          synopsis: newSynopsis,
          status: 'published',
          categorySlugs: ['bollywood'],
        }),
      }),
    onSuccess: () => {
      setNewTitle('');
      setNewSynopsis('');
      queryClient.invalidateQueries({ queryKey: ['admin-content'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/admin/content/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-content'] }),
  });

  return (
    <RoleDashboardShell
      title="Admin Content Management"
      subtitle="Create, moderate, and manage catalog titles across all subscription tiers."
      badgeLabel="Administrator"
      allowedRoles={['admin']}
      navItems={ADMIN_NAV}
    >
      <div className="space-y-8">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="rounded-xl border border-white/10 bg-charcoal-900/90 p-5"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-pearl">Quick Publish Title</h2>
            <Link href="/editor/catalog" className="text-xs font-medium text-crimson-400 hover:underline">
              Open Full Editor Studio →
            </Link>
          </div>
          <div className="grid gap-3 md:grid-cols-4">
            <input required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Title" className="rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl" />
            <select value={newType} onChange={(e) => setNewType(e.target.value as 'movie' | 'series')} className="rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl">
              <option value="movie">Movie</option>
              <option value="series">Series</option>
            </select>
            <input type="number" value={newYear} onChange={(e) => setNewYear(Number(e.target.value))} className="rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl" />
            <select value={newPlan} onChange={(e) => setNewPlan(e.target.value as 'basic' | 'standard' | 'ultra')} className="rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl">
              <option value="basic">Basic (₹149)</option>
              <option value="standard">Standard (₹299)</option>
              <option value="ultra">Ultra (₹499)</option>
            </select>
          </div>
          <textarea required value={newSynopsis} onChange={(e) => setNewSynopsis(e.target.value)} placeholder="Synopsis" rows={2} className="mt-3 w-full rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl" />
          <button type="submit" className="mt-3 inline-flex items-center gap-2 rounded-lg bg-crimson-600 px-4 py-2 text-sm font-semibold text-white hover:bg-crimson-500">
            <Plus className="h-4 w-4" /> Publish Title
          </button>
        </form>

        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
          <h2 className="mb-4 font-display text-lg font-semibold text-pearl">Catalog ({contentList?.data.length || 0})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 text-xs text-stone-400">
                <tr>
                  <th className="py-2">Title</th>
                  <th>Type</th>
                  <th>Year</th>
                  <th>Tier</th>
                  <th>Views</th>
                  <th>Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(contentList?.data || []).map((c) => (
                  <tr key={c.id} className="text-stone-200">
                    <td className="py-2.5 font-medium text-pearl">{c.title}</td>
                    <td className="text-xs uppercase">{c.type}</td>
                    <td className="text-xs">{c.release_year}</td>
                    <td className="text-xs uppercase text-amber-300">{c.required_plan_code}</td>
                    <td className="text-xs">{c.view_count}</td>
                    <td>
                      <button onClick={() => deleteMutation.mutate(c.id)} className="rounded bg-crimson-600/20 p-1.5 text-crimson-400 hover:bg-crimson-600 hover:text-white">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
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
