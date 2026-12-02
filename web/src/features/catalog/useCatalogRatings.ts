import { useEffect, useState } from 'react';
import { loadCatalogRatings } from './catalogModel';
import { catalogRepository } from './catalogRepository';
import type { Discipline } from './catalogTypes';

export function useCatalogRatings(items: readonly Discipline[]) {
  const [result, setResult] = useState<{
    source: readonly Discipline[];
    items: readonly Discipline[];
  }>();

  useEffect(() => {
    const controller = new AbortController();
    void loadCatalogRatings(items, catalogRepository.getDisciplineReviews, controller.signal).then(
      (ratedItems) => {
        if (!controller.signal.aborted && ratedItems !== items)
          setResult({ source: items, items: ratedItems });
      },
      () => controller.abort(),
    );
    return () => controller.abort();
  }, [items]);

  return result?.source === items ? result.items : items;
}
