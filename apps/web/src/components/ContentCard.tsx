'use client';

import { motion } from 'framer-motion';
import { Clock, Play, Star } from 'lucide-react';
import Link from 'next/link';
import { API_BASE, formatDuration } from '@/lib/api';
import { PosterImage } from './PosterImage';

export interface ContentItem {
  id: string;
  title: string;
  slug: string;
  type: 'movie' | 'series';
  synopsis?: string;
  release_year: number;
  duration_seconds: number;
  maturity_rating: string;
  imdb_rating: number;
  poster_url: string;
  backdrop_url?: string;
  language?: string;
  industry?: string;
  required_plan_code: 'basic' | 'standard' | 'ultra';
  progress_percent?: number;
  recommendationReason?: string;
}

const PLAN_BADGE: Record<string, string> = {
  basic: 'bg-stone-900/90 text-stone-200 border-stone-600/50',
  standard: 'bg-purple-950/90 text-purple-200 border-purple-500/50',
  ultra: 'bg-amber-950/90 text-amber-300 border-amber-500/50',
};

export function ContentCard({
  item,
  index = 0,
  rank,
}: {
  item: ContentItem;
  index?: number;
  rank?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: Math.min(index * 0.025, 0.25) }}
      whileHover={{ y: -5 }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#14141f] shadow-xl transition-colors hover:border-rose-500/50"
    >
      <Link href={`/title/${item.slug}`} className="relative aspect-[2/3] w-full overflow-hidden bg-[#0d0d14]">
        <PosterImage
          src={item.poster_url}
          fallbackSrc={`${API_BASE.replace('/api/v1', '')}/cdn/artwork/${item.slug}-poster.svg`}
          alt={item.title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090d] via-transparent to-black/40" />

        {/* Top badges cleanly spaced on opposite corners */}
        <div className="absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-2">
          <span
            className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm ${
              PLAN_BADGE[item.required_plan_code] ?? PLAN_BADGE.basic
            }`}
          >
            {item.required_plan_code}
          </span>

          <span className="flex items-center gap-1 rounded-md bg-black/75 px-2 py-0.5 text-xs font-bold text-amber-400 backdrop-blur-sm">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            {item.imdb_rating.toFixed(1)}
          </span>
        </div>

        {/* Optional Top 10 Rank Badge at bottom-left, never colliding with top badges */}
        {typeof rank === 'number' && (
          <div className="absolute bottom-2.5 left-2.5 flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/40 bg-[#09090d]/90 text-lg font-black text-amber-400 shadow-lg backdrop-blur-md">
            #{rank}
          </div>
        )}

        {/* Hover Preview Overlay */}
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 p-4 text-center opacity-0 backdrop-blur-[2px] transition-opacity duration-300 group-hover:opacity-100">
          <span className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-rose-600 text-[#faf8f5] shadow-lg shadow-rose-950/80">
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          </span>
          {item.synopsis && (
            <p className="line-clamp-3 text-[11px] leading-relaxed text-stone-200">{item.synopsis}</p>
          )}
        </div>

        {typeof item.progress_percent === 'number' && item.progress_percent > 0 && (
          <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-white/15">
            <div
              className="h-full bg-gradient-to-r from-rose-500 to-amber-400"
              style={{ width: `${Math.min(100, item.progress_percent)}%` }}
            />
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col justify-between gap-1.5 p-3.5">
        <div>
          <Link href={`/title/${item.slug}`} className="line-clamp-1 text-sm font-bold text-[#faf8f5] hover:text-rose-400">
            {item.title}
          </Link>
          {item.recommendationReason && (
            <p className="mt-0.5 line-clamp-1 text-[11px] font-medium text-purple-300">
              {item.recommendationReason}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-stone-400">
          <span className="truncate">
            {item.release_year} • {item.language ?? (item.type === 'series' ? 'Series' : 'Movie')}
          </span>
          <span className="flex shrink-0 items-center gap-1">
            <Clock className="h-3 w-3 text-stone-500" />
            {formatDuration(item.duration_seconds)}
          </span>
        </div>
      </div>
    </motion.div>
  );
}
