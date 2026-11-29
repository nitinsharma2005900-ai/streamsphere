import { CatalogExplorer } from '@/components/CatalogExplorer';

export default function TrendingPage() {
  return (
    <CatalogExplorer
      title="Trending Worldwide"
      subtitle="Ranked by real-time engagement, watch completion, and audience ratings."
      defaultSort="trending"
    />
  );
}
