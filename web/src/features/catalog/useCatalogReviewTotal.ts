import { useEffect, useState } from 'react';
import { countCatalogReviews } from './catalogModel';
import { catalogRepository } from './catalogRepository';
import type { Discipline } from './catalogTypes';

export function useCatalogReviewTotal(items: readonly Discipline[] | null) {
  const [result, setResult] = useState<{ items: readonly Discipline[]; total: number }>();

  useEffect(() => {
    if (items === null) return;
    const controller = new AbortController();
    void countCatalogReviews(items, catalogRepository.getDisciplineReviews, controller.signal).then(
      (total) => {
        if (!controller.signal.aborted) setResult({ items, total });
      },
      () => controller.abort(),
    );
    return () => controller.abort();
  }, [items]);

  return result?.items === items ? result.total : null;
}
