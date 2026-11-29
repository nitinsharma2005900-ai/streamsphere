import { CatalogExplorer } from '@/components/CatalogExplorer';

export default function MoviesPage() {
  return (
    <CatalogExplorer
      title="Feature Films"
      subtitle="Curated theatrical releases, cyberpunk epics, and auteur cinema."
      fixedType="movie"
    />
  );
}
