'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderPlus } from 'lucide-react';
import React, { useState } from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { EDITOR_NAV } from '@/components/roleNavConfigs';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

export default function EditorCategoriesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  const allowed = Boolean(user && ['content_editor', 'admin'].includes(user.role));

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    enabled: allowed,
    queryFn: () =>
      apiFetch<{ data: Array<{ id: string; name: string; slug: string; description: string; content_count: number }> }>(
        '/catalog/categories',
        { auth: false }
      ),
  });

  const createCategoryMutation = useMutation({
    mutationFn: () =>
      apiFetch('/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name: catName, description: catDesc }),
      }),
    onSuccess: () => {
      setCatName('');
      setCatDesc('');
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
  });

  return (
    <RoleDashboardShell
      title="Categories & Genres"
      subtitle="Create and curate discovery genres across Bollywood, South Indian, Hollywood, and Web Series."
      badgeLabel="Content Editor"
      allowedRoles={['content_editor', 'admin']}
      navItems={EDITOR_NAV}
    >
      <div className="space-y-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createCategoryMutation.mutate();
          }}
          className="flex flex-wrap gap-3 rounded-xl border border-white/10 bg-charcoal-900/90 p-5"
        >
          <input required value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="Genre / Category Name" className="min-w-48 flex-1 rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl" />
          <input value={catDesc} onChange={(e) => setCatDesc(e.target.value)} placeholder="Description" className="min-w-64 flex-1 rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl" />
          <button type="submit" disabled={createCategoryMutation.isPending} className="inline-flex items-center gap-2 rounded-lg bg-crimson-600 px-4 py-2 text-sm font-semibold text-white hover:bg-crimson-500">
            <FolderPlus className="h-4 w-4" /> Add Category
          </button>
        </form>

        <div className="grid gap-4 md:grid-cols-3">
          {(categoriesData?.data || []).map((cat) => (
            <div key={cat.id} className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-pearl">{cat.name}</h3>
                <span className="rounded bg-purple-600/20 px-2 py-0.5 text-xs text-purple-300">
                  {cat.content_count} titles
                </span>
              </div>
              <p className="mt-2 text-xs text-stone-400">{cat.description || cat.slug}</p>
            </div>
          ))}
        </div>
      </div>
    </RoleDashboardShell>
  );
}
