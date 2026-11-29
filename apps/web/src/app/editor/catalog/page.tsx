'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { EDITOR_NAV } from '@/components/roleNavConfigs';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

interface EditorContent {
  id: string;
  title: string;
  slug: string;
  type: 'movie' | 'series';
  synopsis: string;
  release_year: number;
  duration_seconds: number;
  director: string;
  language: string;
  industry: string;
  poster_url: string;
  trailer_url?: string;
  cast_members: string[];
  required_plan_code: 'basic' | 'standard' | 'ultra';
  status: 'draft' | 'processing' | 'published' | 'archived';
  view_count: number;
}

export default function EditorCatalogPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<'movie' | 'series'>('movie');
  const [year, setYear] = useState(2026);
  const [duration, setDuration] = useState(7200);
  const [director, setDirector] = useState('');
  const [language, setLanguage] = useState('Hindi');
  const [industry, setIndustry] = useState('Bollywood');
  const [plan, setPlan] = useState<'basic' | 'standard' | 'ultra'>('standard');
  const [status, setStatus] = useState<'draft' | 'published' | 'archived'>('published');
  const [castInput, setCastInput] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [trailerUrl, setTrailerUrl] = useState('');
  const [synopsis, setSynopsis] = useState('');

  const allowed = Boolean(user && ['content_editor', 'admin'].includes(user.role));

  const { data: contentData } = useQuery({
    queryKey: ['editor-content'],
    enabled: allowed,
    queryFn: () => apiFetch<{ data: EditorContent[] }>('/admin/content'),
  });

  const saveContentMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title,
        type,
        releaseYear: year,
        durationSeconds: duration,
        director: director || 'StreamSphere Studios',
        language,
        industry,
        requiredPlanCode: plan,
        status,
        synopsis,
        castMembers: castInput.split(',').map((s) => s.trim()).filter(Boolean),
        ...(posterUrl.trim() ? { posterUrl: posterUrl.trim() } : {}),
        ...(trailerUrl.trim() ? { trailerUrl: trailerUrl.trim() } : {}),
      };
      if (editingId) {
        return apiFetch(`/admin/content/${editingId}`, { method: 'PATCH', body: JSON.stringify(payload) });
      }
      return apiFetch('/admin/content', { method: 'POST', body: JSON.stringify({ ...payload, categorySlugs: ['bollywood'] }) });
    },
    onSuccess: () => {
      setEditingId(null);
      setTitle('');
      setDirector('');
      setCastInput('');
      setPosterUrl('');
      setTrailerUrl('');
      setSynopsis('');
      queryClient.invalidateQueries({ queryKey: ['editor-content'] });
    },
  });

  const deleteContentMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/admin/content/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['editor-content'] }),
  });

  const filteredContent = (contentData?.data || []).filter((item) =>
    statusFilter === 'all' ? true : item.status === statusFilter
  );

  const startEdit = (item: EditorContent) => {
    setEditingId(item.id);
    setTitle(item.title);
    setType(item.type);
    setYear(item.release_year);
    setDuration(item.duration_seconds);
    setDirector(item.director || '');
    setLanguage(item.language || 'Hindi');
    setIndustry(item.industry || 'Bollywood');
    setPlan(item.required_plan_code);
    setStatus(item.status === 'processing' ? 'published' : item.status);
    setCastInput((item.cast_members || []).join(', '));
    setPosterUrl(item.poster_url || '');
    setTrailerUrl(item.trailer_url || '');
    setSynopsis(item.synopsis || '');
  };

  return (
    <RoleDashboardShell
      title="Catalog CRUD & Publishing"
      subtitle="Add, edit, publish, draft, or delete movies and web series with posters, trailers, and cast metadata."
      badgeLabel="Content Editor"
      allowedRoles={['content_editor', 'admin']}
      navItems={EDITOR_NAV}
    >
      <div className="space-y-8">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveContentMutation.mutate();
          }}
          className="rounded-xl border border-white/10 bg-charcoal-900/90 p-6"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-pearl">
              {editingId ? 'Edit Content Title' : 'Add New Movie or Web Series'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="text-xs text-stone-400 hover:text-pearl"
              >
                Cancel Edit
              </button>
            )}
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className="rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl" />
            <select value={type} onChange={(e) => setType(e.target.value as 'movie' | 'series')} className="rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl">
              <option value="movie">Movie</option>
              <option value="series">Web Series</option>
            </select>
            <select value={status} onChange={(e) => setStatus(e.target.value as 'draft' | 'published' | 'archived')} className="rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl">
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
            <input value={director} onChange={(e) => setDirector(e.target.value)} placeholder="Director" className="rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl" />
            <input value={language} onChange={(e) => setLanguage(e.target.value)} placeholder="Language (e.g. Hindi)" className="rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl" />
            <input value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="Industry (e.g. Bollywood)" className="rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl" />
            <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} placeholder="Release Year" className="rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl" />
            <input type="number" value={duration} onChange={(e) => setDuration(Number(e.target.value))} placeholder="Duration (sec)" className="rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl" />
            <select value={plan} onChange={(e) => setPlan(e.target.value as 'basic' | 'standard' | 'ultra')} className="rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl">
              <option value="basic">Basic (₹149)</option>
              <option value="standard">Standard (₹299)</option>
              <option value="ultra">Ultra (₹499)</option>
            </select>
            <input value={posterUrl} onChange={(e) => setPosterUrl(e.target.value)} placeholder="Poster URL (optional)" className="rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl" />
            <input value={trailerUrl} onChange={(e) => setTrailerUrl(e.target.value)} placeholder="Trailer URL (optional)" className="rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl" />
            <input value={castInput} onChange={(e) => setCastInput(e.target.value)} placeholder="Cast (comma separated)" className="rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl" />
          </div>
          <textarea required value={synopsis} onChange={(e) => setSynopsis(e.target.value)} placeholder="Synopsis..." rows={2} className="mt-3 w-full rounded-lg border border-white/10 bg-obsidian-950 px-3 py-2 text-sm text-pearl" />
          <button type="submit" disabled={saveContentMutation.isPending} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-crimson-600 px-4 py-2 text-sm font-semibold text-white hover:bg-crimson-500">
            <Plus className="h-4 w-4" />
            {editingId ? 'Save Changes' : 'Create Title'}
          </button>
        </form>

        <div className="rounded-xl border border-white/10 bg-charcoal-900/80 p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-pearl">Catalog Titles ({filteredContent.length})</h2>
            <div className="flex gap-2">
              {['all', 'published', 'draft', 'archived'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-md px-3 py-1 text-xs capitalize ${statusFilter === st ? 'bg-crimson-600 text-white' : 'bg-white/5 text-stone-400'}`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 text-xs text-stone-400">
                <tr>
                  <th className="py-2">Title</th>
                  <th>Type</th>
                  <th>Industry</th>
                  <th>Status</th>
                  <th>Plan</th>
                  <th>Views</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredContent.map((c) => (
                  <tr key={c.id} className="text-stone-200">
                    <td className="py-2.5 font-medium text-pearl">{c.title}</td>
                    <td className="uppercase text-xs">{c.type}</td>
                    <td className="text-xs text-stone-400">{c.industry}</td>
                    <td>
                      <span className={`rounded px-2 py-0.5 text-xs ${c.status === 'published' ? 'bg-amber-500/20 text-amber-300' : 'bg-purple-500/20 text-purple-300'}`}>
                        {c.status}
                      </span>
                    </td>
                    <td className="uppercase text-xs text-amber-400">{c.required_plan_code}</td>
                    <td className="text-xs">{c.view_count}</td>
                    <td className="flex gap-2 py-2.5">
                      <button onClick={() => startEdit(c)} className="rounded bg-white/10 p-1.5 text-stone-200 hover:bg-purple-600" title="Edit">
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => deleteContentMutation.mutate(c.id)} className="rounded bg-crimson-600/20 p-1.5 text-crimson-400 hover:bg-crimson-600 hover:text-white" title="Delete">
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
