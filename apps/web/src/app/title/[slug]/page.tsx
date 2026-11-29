'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Clock, Film, Globe, ListPlus, Play, Star, Tv, Users, X } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import React, { useState } from 'react';
import { ContentCard, ContentItem } from '@/components/ContentCard';
import { PosterImage } from '@/components/PosterImage';
import { useAuth } from '@/context/AuthContext';
import { API_BASE, apiFetch, formatDuration } from '@/lib/api';

interface TitleDetail {
  id: string;
  title: string;
  slug: string;
  type: 'movie' | 'series';
  synopsis: string;
  release_year: number;
  duration_seconds: number;
  maturity_rating: string;
  imdb_rating: number;
  poster_url: string;
  backdrop_url: string;
  trailer_url?: string;
  director: string;
  language: string;
  industry: string;
  cast_members: string[];
  tags: string[];
  required_plan_code: string;
  categories: Array<{ id: string; name: string; slug: string }>;
  renditions: Array<{ quality: string; bitrate_kbps: number; status: string }>;
  related?: ContentItem[];
}

interface Playlist {
  id: string;
  name: string;
  items: Array<{ id: string }>;
}

export default function TitleDetailPage() {
  const params = useParams<{ slug: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedPlaylist, setSelectedPlaylist] = useState('');
  const [addedMsg, setAddedMsg] = useState('');
  const [trailerOpen, setTrailerOpen] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ['title-detail', params.slug],
    queryFn: () => apiFetch<{ data: TitleDetail }>(`/catalog/content/${params.slug}`, { auth: false }),
  });

  const { data: playlistsData } = useQuery({
    queryKey: ['playlists', user?.id],
    enabled: Boolean(user),
    queryFn: () => apiFetch<{ data: Playlist[] }>('/playlists'),
  });

  const addMutation = useMutation({
    mutationFn: async (playlistId: string) => {
      await apiFetch(`/playlists/${playlistId}/items`, {
        method: 'POST',
        body: JSON.stringify({ contentId: data!.data.id }),
      });
    },
    onSuccess: () => {
      setAddedMsg('Added!');
      queryClient.invalidateQueries({ queryKey: ['playlists'] });
      setTimeout(() => setAddedMsg(''), 3000);
    },
  });

  if (isLoading) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-stone-400">Loading title details...</div>;
  }

  if (error || !data?.data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#faf8f5]">Title Not Found</h1>
        <p className="mt-2 text-sm text-stone-400">The requested content could not be located.</p>
        <Link href="/browse" className="mt-6 inline-block rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold">
          Back to Browse
        </Link>
      </div>
    );
  }

  const item = data.data;
  const playlists = playlistsData?.data ?? [];

  return (
    <div className="pb-20">
      <div className="relative min-h-[60vh] w-full overflow-hidden border-b border-white/10">
        <PosterImage
          src={item.backdrop_url || item.poster_url}
          fallbackSrc={`${API_BASE.replace('/api/v1', '')}/cdn/artwork/${item.slug}-backdrop.svg`}
          alt={item.title}
          className="absolute inset-0 h-full w-full object-cover opacity-50"
        />
        <div className="hero-vignette absolute inset-0" />

        <div className="relative z-10 mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <Link href="/browse" className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-stone-300 hover:text-[#faf8f5]">
            <ArrowLeft className="h-4 w-4" /> Back to Catalog
          </Link>

          <div className="grid gap-8 md:grid-cols-[240px_1fr] md:items-end">
            <PosterImage
              src={item.poster_url}
              fallbackSrc={`${API_BASE.replace('/api/v1', '')}/cdn/artwork/${item.slug}-poster.svg`}
              alt={item.title}
              className="hidden w-60 rounded-2xl border border-white/15 shadow-2xl md:block"
            />

            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-rose-600 px-2.5 py-0.5 text-xs font-bold uppercase text-[#faf8f5]">
                  {item.industry}
                </span>
                <span className="rounded-md border border-purple-500/40 bg-purple-950/60 px-2.5 py-0.5 text-xs font-bold uppercase text-purple-200">
                  {item.language}
                </span>
                <span className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold uppercase text-amber-300">
                  {item.required_plan_code} Plan
                </span>
                {item.categories.map((cat) => (
                  <span key={cat.id} className="rounded-md border border-white/15 bg-white/5 px-2.5 py-0.5 text-xs text-stone-200">
                    {cat.name}
                  </span>
                ))}
              </div>

              <h1 className="text-3xl font-black text-[#faf8f5] sm:text-5xl">{item.title}</h1>

              <div className="flex flex-wrap items-center gap-4 text-sm text-stone-300">
                <span className="flex items-center gap-1 font-bold text-amber-400">
                  <Star className="h-4 w-4 fill-amber-400" /> {item.imdb_rating.toFixed(1)}
                </span>
                <span>{item.release_year}</span>
                <span>{item.maturity_rating}</span>
                <span className="flex items-center gap-1">
                  <Clock className="h-4 w-4 text-stone-400" /> {formatDuration(item.duration_seconds)}
                </span>
                <span className="flex items-center gap-1">
                  <Globe className="h-4 w-4 text-stone-400" /> {item.language}
                </span>
              </div>

              <p className="max-w-2xl text-base leading-relaxed text-stone-200">{item.synopsis}</p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href={`/watch/${item.id}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-purple-600 px-6 py-3 text-sm font-bold text-[#faf8f5] shadow-lg shadow-rose-950/60 transition hover:brightness-110"
                >
                  <Play className="h-4 w-4 fill-current" /> Watch Now
                </Link>

                <button
                  type="button"
                  onClick={() => setTrailerOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-5 py-3 text-sm font-bold text-amber-300 transition hover:bg-amber-500/20"
                >
                  <Tv className="h-4 w-4" /> Watch Trailer
                </button>

                {user && playlists.length > 0 && (
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedPlaylist}
                      onChange={(e) => setSelectedPlaylist(e.target.value)}
                      aria-label="Choose playlist"
                      className="rounded-xl border border-white/15 bg-[#14141f] px-3 py-3 text-sm text-[#faf8f5]"
                    >
                      <option value="">Select playlist...</option>
                      {playlists.map((pl) => (
                        <option key={pl.id} value={pl.id}>
                          {pl.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!selectedPlaylist || addMutation.isPending}
                      onClick={() => selectedPlaylist && addMutation.mutate(selectedPlaylist)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm font-semibold text-[#faf8f5] hover:border-amber-400/50 disabled:opacity-40"
                    >
                      {addedMsg ? <Check className="h-4 w-4 text-amber-400" /> : <ListPlus className="h-4 w-4" />}
                      {addedMsg || 'Add'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Credits & Renditions */}
      <div className="mx-auto mt-10 grid max-w-6xl gap-6 px-4 sm:px-6 md:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#14141f] p-6">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-amber-400">
            <Film className="h-4 w-4" /> Cast &amp; Director
          </h2>
          <p className="text-sm text-stone-300">
            <span className="font-semibold text-[#faf8f5]">Director:</span> {item.director}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {item.cast_members.map((actor) => (
              <span key={actor} className="rounded-lg border border-white/10 bg-[#0d0d14] px-2.5 py-1 text-xs text-stone-200">
                {actor}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#14141f] p-6">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-purple-400">
            <Users className="h-4 w-4" /> Available Renditions
          </h2>
          <div className="flex flex-wrap gap-2">
            {item.renditions.map((r) => (
              <span key={r.quality} className="rounded-lg border border-purple-500/30 bg-purple-950/40 px-3 py-1.5 text-xs font-semibold text-purple-200">
                {r.quality} • {r.bitrate_kbps} kbps
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#14141f] p-6">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-rose-400">Tags</h2>
          <div className="flex flex-wrap gap-2">
            {item.tags.map((t) => (
              <span key={t} className="rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs text-stone-300">
                {t}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Related Recommendations */}
      {(item.related?.length ?? 0) > 0 && (
        <section className="mx-auto mt-14 max-w-6xl px-4 sm:px-6">
          <h2 className="mb-5 text-2xl font-extrabold text-[#faf8f5]">More Like {item.title}</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {item.related!.map((rel, idx) => (
              <ContentCard key={rel.id} item={rel} index={idx} />
            ))}
          </div>
        </section>
      )}

      {/* Trailer Preview Modal */}
      {trailerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
          <div className="w-full max-w-3xl overflow-hidden rounded-3xl border border-rose-500/40 bg-[#14141f] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <span className="font-bold text-[#faf8f5]">{item.title} — Official Preview</span>
              <button
                type="button"
                onClick={() => setTrailerOpen(false)}
                aria-label="Close trailer modal"
                className="rounded-lg p-1.5 text-stone-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-4">
              <p className="mb-3 text-xs text-stone-400">
                Playing authorized test preview stream. Full-length feature requires an active subscription on{' '}
                <Link href={`/watch/${item.id}`} className="text-amber-400 underline">
                  Watch Now
                </Link>
                .
              </p>
              <Link
                href={`/watch/${item.id}`}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-purple-600 px-5 py-2.5 text-sm font-bold text-[#faf8f5]"
              >
                <Play className="h-4 w-4 fill-current" /> Launch Full Protected Player
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
