'use client';

import { useQuery } from '@tanstack/react-query';
import { History, Play } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

interface HistoryItem {
  id: string;
  title: string;
  slug: string;
  type: string;
  poster_url: string;
  progress_percent: number;
  completed: boolean;
  last_watched_at: string;
}

export default function HistoryPage() {
  const { user, loading } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ['watch-history', user?.id],
    enabled: Boolean(user),
    queryFn: () => apiFetch<{ data: HistoryItem[] }>('/playback/history'),
  });

  if (!loading && !user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold">Sign In Required</h1>
        <Link href="/login" className="mt-5 inline-block rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
      <div className="border-b border-white/10 pb-5">
        <h1 className="flex items-center gap-2 text-3xl font-black text-[#faf8f5]">
          <History className="h-7 w-7 text-purple-400" /> Watch History
        </h1>
        <p className="mt-1 text-sm text-stone-400">Your complete playback log and completion percentages.</p>
      </div>

      {isLoading ? (
        <p className="text-sm text-stone-400">Loading watch history...</p>
      ) : (data?.data?.length ?? 0) === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#14141f] p-10 text-center text-stone-400">
          Your watch history is empty.
        </div>
      ) : (
        <div className="space-y-3">
          {data!.data.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#14141f] p-4"
            >
              <div className="flex items-center gap-4">
                <img src={item.poster_url} alt={item.title} className="h-20 w-14 rounded-lg object-cover" />
                <div>
                  <Link href={`/title/${item.slug}`} className="font-bold text-[#faf8f5] hover:text-rose-400">
                    {item.title}
                  </Link>
                  <p className="text-xs text-stone-400">
                    {item.type.toUpperCase()} • {item.progress_percent}% watched •{' '}
                    {new Date(item.last_watched_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <Link
                href={`/watch/${item.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-[#faf8f5]"
              >
                <Play className="h-3.5 w-3.5 fill-current" /> Resume
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
