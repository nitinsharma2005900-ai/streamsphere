import React, { Suspense } from 'react';
import { SearchClient } from './SearchClient';

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-12 text-stone-400">Loading search...</div>}>
      <SearchClient />
    </Suspense>
  );
}
