'use client';

import { useQuery } from '@tanstack/react-query';
import { PlayCircle } from 'lucide-react';
import Link from 'next/link';
import { ContentCard, ContentItem } from '@/components/ContentCard';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

export default function ContinueWatchingPage() {
  const { user, loading } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ['continue-watching-full', user?.id],
    enabled: Boolean(user),
    queryFn: () => apiFetch<{ data: ContentItem[] }>('/playback/continue-watching'),
  });

  if (!loading && !user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Sign In Required</h1>
        <p className="mt-2 text-sm text-stone-400">Sign in to resume your in-progress titles.</p>
        <Link href="/login" className="mt-5 inline-block rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6">
      <div className="border-b border-white/10 pb-5">
        <h1 className="flex items-center gap-2 text-3xl font-black text-[#faf8f5]">
          <PlayCircle className="h-7 w-7 text-amber-400" /> Continue Watching
        </h1>
        <p className="mt-1 text-sm text-stone-400">Pick up right where you left off across all your devices.</p>
      </div>

      {isLoading ? (
        <p className="text-sm text-stone-400">Loading your progress...</p>
      ) : (data?.data?.length ?? 0) === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#14141f] p-10 text-center">
          <p className="text-stone-300">No in-progress titles yet.</p>
          <Link href="/browse" className="mt-4 inline-block rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold">
            Explore Catalog
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {data!.data.map((item, idx) => (
            <ContentCard key={item.id} item={item} index={idx} />
          ))}
        </div>
      )}
    </div>
  );
}
