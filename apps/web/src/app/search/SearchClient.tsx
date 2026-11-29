'use client';

import { useSearchParams } from 'next/navigation';
import { CatalogExplorer } from '@/components/CatalogExplorer';

export function SearchClient() {
  const params = useSearchParams();
  const q = params.get('q') ?? '';
  return (
    <CatalogExplorer
      title="Search Catalog"
      subtitle={q ? `Showing results for "${q}"` : 'Search across all 50+ StreamSphere titles.'}
      initialQuery={q}
    />
  );
}
