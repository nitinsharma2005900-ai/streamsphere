'use client';

import { useQuery } from '@tanstack/react-query';
import { PlayCircle, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { ContentCard, ContentItem } from '@/components/ContentCard';
import { ContentRow } from '@/components/ContentRow';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

export default function BrowsePage() {
  const { user } = useAuth();

  const { data: recs, isLoading: recsLoading } = useQuery({
    queryKey: ['recommendations', user?.id],
    queryFn: () => apiFetch<{ data: ContentItem[] }>('/catalog/recommendations?limit=10'),
  });

  const { data: continueData } = useQuery({
    queryKey: ['continue-watching', user?.id],
    enabled: Boolean(user),
    queryFn: () => apiFetch<{ data: ContentItem[] }>('/playback/continue-watching'),
  });

  const { data: top10 } = useQuery({
    queryKey: ['browse-top10'],
    queryFn: () => apiFetch<{ data: ContentItem[] }>('/catalog/content?type=movie&sort=trending&limit=10', { auth: false }),
  });

  const { data: bollywood } = useQuery({
    queryKey: ['browse-bollywood'],
    queryFn: () => apiFetch<{ data: ContentItem[] }>('/catalog/content?industry=Bollywood&limit=10', { auth: false }),
  });

  const { data: southIndian } = useQuery({
    queryKey: ['browse-south'],
    queryFn: () => apiFetch<{ data: ContentItem[] }>('/catalog/content?industry=South%20Indian&limit=10', { auth: false }),
  });

  const { data: hollywood } = useQuery({
    queryKey: ['browse-hollywood'],
    queryFn: () => apiFetch<{ data: ContentItem[] }>('/catalog/content?industry=Hollywood&limit=10', { auth: false }),
  });

  const { data: series } = useQuery({
    queryKey: ['browse-series'],
    queryFn: () => apiFetch<{ data: ContentItem[] }>('/catalog/content?type=series&limit=10', { auth: false }),
  });

  return (
    <div className="space-y-14 py-10">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 border-b border-white/10 px-4 pb-6 sm:flex-row sm:items-end sm:px-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-rose-400">
            {user ? `Welcome back, ${user.fullName}` : 'StreamSphere Catalog'}
          </span>
          <h1 className="mt-1 text-3xl font-black text-[#faf8f5]">Discover &amp; Stream</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/movies" className="rounded-lg border border-white/10 bg-[#14141f] px-3.5 py-2 text-xs font-semibold hover:border-rose-500/40">
            62 Movies
          </Link>
          <Link href="/series" className="rounded-lg border border-white/10 bg-[#14141f] px-3.5 py-2 text-xs font-semibold hover:border-purple-500/40">
            22 Web Series
          </Link>
          <Link href="/categories" className="rounded-lg border border-white/10 bg-[#14141f] px-3.5 py-2 text-xs font-semibold hover:border-amber-500/40">
            10 Categories
          </Link>
        </div>
      </div>

      {user && (continueData?.data?.length ?? 0) > 0 && (
        <section className="mx-auto max-w-7xl space-y-4 px-4 sm:px-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-bold text-[#faf8f5]">
              <PlayCircle className="h-5 w-5 text-amber-400" /> Continue Watching
            </h2>
            <Link href="/continue-watching" className="text-xs font-semibold text-amber-400">
              View All
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {continueData!.data.slice(0, 4).map((item, idx) => (
              <ContentCard key={item.id} item={item} index={idx} />
            ))}
          </div>
        </section>
      )}

      {recsLoading ? (
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 sm:grid-cols-4 sm:px-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-2xl bg-[#14141f]" />
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 sm:px-6">
            <Sparkles className="h-5 w-5 text-purple-400" />
            <span className="text-xs font-bold uppercase tracking-widest text-purple-300">Personalized Engine</span>
          </div>
          <ContentRow title="Recommended For You" items={recs?.data ?? []} />
        </div>
      )}

      <ContentRow title="Top 10 Movies" subtitle="Trending Now" href="/trending" items={top10?.data ?? []} showRank />
      <ContentRow title="Bollywood Blockbusters" subtitle="Hindi" href="/movies" items={bollywood?.data ?? []} />
      <ContentRow title="South Indian Cinema" subtitle="Pan-India" href="/movies" items={southIndian?.data ?? []} />
      <ContentRow title="Hollywood Epics" subtitle="English" href="/movies" items={hollywood?.data ?? []} />
      <ContentRow title="Popular Web Series" subtitle="Indian & Global" href="/series" items={series?.data ?? []} />
    </div>
  );
}
