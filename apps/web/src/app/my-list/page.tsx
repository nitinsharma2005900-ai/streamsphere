'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ListVideo, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

interface Playlist {
  id: string;
  name: string;
  description: string;
  is_public: boolean;
  items: Array<{
    id: string;
    title: string;
    slug: string;
    poster_url: string;
    release_year: number;
  }>;
}

export default function PlaylistsManagerPage() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['playlists', user?.id],
    enabled: Boolean(user),
    queryFn: () => apiFetch<{ data: Playlist[] }>('/playlists'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/playlists', {
        method: 'POST',
        body: JSON.stringify({ name, description: desc }),
      }),
    onSuccess: () => {
      setName('');
      setDesc('');
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
    },
  });

  const deletePlaylistMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/playlists/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['playlists'] }),
  });

  const removeItemMutation = useMutation({
    mutationFn: ({ playlistId, contentId }: { playlistId: string; contentId: string }) =>
      apiFetch(`/playlists/${playlistId}/items/${contentId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['playlists'] }),
  });

  if (!loading && !user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Sign In to Manage Your Lists</h1>
        <Link href="/login" className="mt-5 inline-block rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <div className="border-b border-white/10 pb-5">
        <h1 className="flex items-center gap-2 text-3xl font-black text-[#faf8f5]">
          <ListVideo className="h-7 w-7 text-rose-500" /> My List & Playlists
        </h1>
        <p className="mt-1 text-sm text-stone-400">Create custom watchlists and organize your cinema marathons.</p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) createMutation.mutate();
        }}
        className="grid gap-3 rounded-2xl border border-white/10 bg-[#14141f] p-5 sm:grid-cols-[1fr_1.5fr_auto]"
      >
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New playlist name..."
          className="rounded-xl border border-white/10 bg-[#0d0d14] px-3.5 py-2.5 text-sm text-[#faf8f5]"
        />
        <input
          type="text"
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder="Short description (optional)"
          className="rounded-xl border border-white/10 bg-[#0d0d14] px-3.5 py-2.5 text-sm text-[#faf8f5]"
        />
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-purple-600 px-5 py-2.5 text-sm font-bold text-[#faf8f5]"
        >
          <Plus className="h-4 w-4" /> Create List
        </button>
      </form>

      {isLoading ? (
        <p className="text-sm text-stone-400">Loading playlists...</p>
      ) : (
        <div className="space-y-6">
          {(data?.data ?? []).map((pl) => (
            <div key={pl.id} className="rounded-2xl border border-white/10 bg-[#14141f] p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-[#faf8f5]">{pl.name}</h2>
                  <p className="text-sm text-stone-400">{pl.description || 'Personal StreamSphere collection'}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deletePlaylistMutation.mutate(pl.id)}
                  className="rounded-lg border border-white/10 p-2 text-stone-400 hover:border-rose-500/40 hover:text-rose-400"
                  aria-label={`Delete ${pl.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {pl.items.length === 0 ? (
                <p className="mt-4 text-xs text-stone-500">
                  No titles yet. Open any movie or series and click &ldquo;Add&rdquo; to populate this list.
                </p>
              ) : (
                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-5">
                  {pl.items.map((item) => (
                    <div key={item.id} className="group relative overflow-hidden rounded-xl border border-white/10 bg-[#0d0d14]">
                      <Link href={`/title/${item.slug}`}>
                        <img src={item.poster_url} alt={item.title} className="aspect-[2/3] w-full object-cover" />
                      </Link>
                      <div className="flex items-center justify-between gap-1 p-2">
                        <Link href={`/title/${item.slug}`} className="truncate text-xs font-semibold text-[#faf8f5]">
                          {item.title}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeItemMutation.mutate({ playlistId: pl.id, contentId: item.id })}
                          className="text-stone-500 hover:text-rose-400"
                          aria-label={`Remove ${item.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
