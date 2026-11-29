'use client';

import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import React, { useState } from 'react';
import { ContentCard, ContentItem } from '@/components/ContentCard';
import { apiFetch } from '@/lib/api';

interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  content_count: number;
}

interface CatalogExplorerProps {
  title: string;
  subtitle: string;
  fixedType?: 'movie' | 'series';
  initialQuery?: string;
  initialCategory?: string;
  defaultSort?: 'trending' | 'rating' | 'newest';
}

export function CatalogExplorer({
  title,
  subtitle,
  fixedType,
  initialQuery = '',
  initialCategory = '',
  defaultSort = 'trending',
}: CatalogExplorerProps) {
  const [search, setSearch] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedIndustry, setSelectedIndustry] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('');
  const [sort, setSort] = useState<'trending' | 'rating' | 'newest'>(defaultSort);
  const [page, setPage] = useState(1);

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<{ data: Category[] }>('/catalog/categories', { auth: false }),
  });

  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', '16');
  params.set('sort', sort);
  if (fixedType) params.set('type', fixedType);
  if (selectedCategory) params.set('category', selectedCategory);
  if (selectedIndustry) params.set('industry', selectedIndustry);
  if (selectedLanguage) params.set('language', selectedLanguage);
  if (search.trim()) params.set('q', search.trim());

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['catalog', fixedType ?? 'all', selectedCategory, selectedIndustry, selectedLanguage, search, sort, page],
    queryFn: () =>
      apiFetch<{
        data: ContentItem[];
        pagination: { page: number; totalPages: number; total: number };
      }>(`/catalog/content?${params.toString()}`, { auth: false }),
  });

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 lg:flex-row lg:items-end">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-rose-400">StreamSphere Library</span>
          <h1 className="mt-1 text-3xl font-black text-[#faf8f5]">{title}</h1>
          <p className="mt-1 text-sm text-stone-400">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Title, director, language..."
              className="w-56 rounded-xl border border-white/10 bg-[#14141f] py-2 pl-9 pr-3 text-sm text-[#faf8f5] outline-none focus:border-rose-500/50"
            />
          </div>

          <select
            value={selectedIndustry}
            onChange={(e) => {
              setSelectedIndustry(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by industry"
            className="rounded-xl border border-white/10 bg-[#14141f] px-3 py-2 text-sm text-[#faf8f5] outline-none focus:border-rose-500/50"
          >
            <option value="">All Industries</option>
            <option value="Bollywood">Bollywood</option>
            <option value="South Indian">South Indian</option>
            <option value="Hollywood">Hollywood</option>
            <option value="Indian Web Series">Indian Web Series</option>
            <option value="Global Series">Global Series</option>
          </select>

          <select
            value={selectedLanguage}
            onChange={(e) => {
              setSelectedLanguage(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by language"
            className="rounded-xl border border-white/10 bg-[#14141f] px-3 py-2 text-sm text-[#faf8f5] outline-none focus:border-amber-500/50"
          >
            <option value="">All Languages</option>
            <option value="Hindi">Hindi</option>
            <option value="Telugu">Telugu</option>
            <option value="Tamil">Tamil</option>
            <option value="Kannada">Kannada</option>
            <option value="Malayalam">Malayalam</option>
            <option value="English">English</option>
          </select>

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as 'trending' | 'rating' | 'newest');
              setPage(1);
            }}
            aria-label="Sort catalog"
            className="rounded-xl border border-white/10 bg-[#14141f] px-3 py-2 text-sm text-[#faf8f5] outline-none focus:border-purple-500/50"
          >
            <option value="trending">Trending Score</option>
            <option value="rating">Top IMDb Rated</option>
            <option value="newest">Newest Releases</option>
          </select>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setSelectedCategory('');
            setPage(1);
          }}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
            selectedCategory === ''
              ? 'bg-rose-600 text-[#faf8f5]'
              : 'border border-white/10 bg-[#14141f] text-stone-300 hover:border-rose-500/40'
          }`}
        >
          All Genres
        </button>
        {(categoriesData?.data ?? []).map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              setSelectedCategory(cat.slug);
              setPage(1);
            }}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              selectedCategory === cat.slug
                ? 'bg-purple-600 text-[#faf8f5]'
                : 'border border-white/10 bg-[#14141f] text-stone-300 hover:border-purple-500/40'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-2xl bg-[#14141f]" />
          ))}
        </div>
      ) : isError ? (
        <div role="alert" className="rounded-3xl border border-rose-500/30 bg-[#14141f] p-12 text-center">
          <p className="text-lg font-bold text-[#faf8f5]">Unable to connect to the catalog</p>
          <p className="mt-1 text-sm text-stone-400">The service may be starting. Your filters and saved data are unchanged.</p>
          <button type="button" disabled={isFetching} onClick={() => void refetch()} className="mt-5 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
            {isFetching ? 'Reconnecting...' : 'Retry connection'}
          </button>
        </div>
      ) : (data?.data?.length ?? 0) === 0 ? (
        <div className="rounded-3xl border border-white/10 bg-[#14141f] p-12 text-center">
          <p className="text-lg font-bold text-[#faf8f5]">No matching titles found</p>
          <p className="mt-1 text-sm text-stone-400">Try clearing your search query or switching filters.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {data!.data.map((item, idx) => (
              <ContentCard key={item.id} item={item} index={idx} />
            ))}
          </div>

          {data!.pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-white/10 bg-[#14141f] px-4 py-2 text-sm font-semibold disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-sm text-stone-400">
                Page {data!.pagination.page} of {data!.pagination.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= data!.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-white/10 bg-[#14141f] px-4 py-2 text-sm font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
