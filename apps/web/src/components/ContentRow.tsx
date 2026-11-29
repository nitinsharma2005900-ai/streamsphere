'use client';

import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import React, { useRef } from 'react';
import { ContentCard, ContentItem } from './ContentCard';

interface ContentRowProps {
  title: string;
  subtitle?: string;
  href?: string;
  items: ContentItem[];
  showRank?: boolean;
}

export function ContentRow({ title, subtitle, href, items, showRank = false }: ContentRowProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  if (!items || items.length === 0) return null;

  const scrollBy = (dir: -1 | 1) => {
    if (!scrollerRef.current) return;
    scrollerRef.current.scrollBy({ left: dir * 640, behavior: 'smooth' });
  };

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          {subtitle && (
            <span className="text-xs font-bold uppercase tracking-widest text-rose-400">{subtitle}</span>
          )}
          <h2 className="mt-0.5 text-2xl font-extrabold text-[#faf8f5] sm:text-3xl">{title}</h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrollBy(-1)}
            aria-label={`Scroll ${title} left`}
            className="hidden rounded-full border border-white/10 bg-[#14141f] p-2 text-stone-300 transition hover:border-rose-500/50 sm:inline-flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollBy(1)}
            aria-label={`Scroll ${title} right`}
            className="hidden rounded-full border border-white/10 bg-[#14141f] p-2 text-stone-300 transition hover:border-rose-500/50 sm:inline-flex"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {href && (
            <Link
              href={href}
              className="ml-1 flex items-center gap-1 text-xs font-bold text-amber-400 hover:text-amber-300 sm:text-sm"
            >
              View All <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="flex gap-4 overflow-x-auto pb-3 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item, idx) => (
          <div key={item.id} className="w-[175px] shrink-0 sm:w-[205px] md:w-[220px]">
            <ContentCard item={item} index={idx} rank={showRank ? idx + 1 : undefined} />
          </div>
        ))}
      </div>
    </section>
  );
}
