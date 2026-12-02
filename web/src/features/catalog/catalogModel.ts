import type { CatalogRepository } from './catalogRepository';
import type { CatalogFilters, Discipline } from './catalogTypes';

export const PAGE_SIZE = 6;
const REVIEW_REQUEST_BATCH_SIZE = 6;

export const DEFAULT_CATALOG_FILTERS: CatalogFilters = {
  query: '',
  sort: 'title',
};

const normalize = (value: string) => value.toLocaleLowerCase('ru-RU').replaceAll('ё', 'е').trim();

export function selectDisciplines(items: readonly Discipline[], filters: CatalogFilters) {
  const words = normalize(filters.query).split(/\s+/).filter(Boolean);
  return items
    .filter((item) => {
      const text = normalize(`${item.title} ${item.faculty} ${item.facultyLabel ?? ''}`);
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => {
      const tie = a.title.localeCompare(b.title, 'ru');
      if (filters.sort === 'reviews') return (b.reviewCount ?? 0) - (a.reviewCount ?? 0) || tie;
      if (filters.sort === 'rating') return (b.rating ?? -1) - (a.rating ?? -1) || tie;
      return tie;
    });
}

export async function countCatalogReviews(
  items: readonly Discipline[],
  loadReviews: CatalogRepository['getDisciplineReviews'],
  signal: AbortSignal,
) {
  let total = 0;
  const missingCounts: string[] = [];
  for (const { id, reviewCount } of items) {
    if (reviewCount === null) missingCounts.push(id);
    else total += reviewCount;
  }

  for (let offset = 0; offset < missingCounts.length; offset += REVIEW_REQUEST_BATCH_SIZE) {
    signal.throwIfAborted();
    const batch = await Promise.all(
      missingCounts
        .slice(offset, offset + REVIEW_REQUEST_BATCH_SIZE)
        .map((id) => loadReviews(id, signal)),
    );
    for (const { items: reviews } of batch) total += reviews.length;
  }
  return total;
}

export function minorCount(count: number) {
  const forms = { one: 'майнор', few: 'майнора', other: 'майноров' };
  const rule = new Intl.PluralRules('ru').select(count);
  const noun = rule === 'one' || rule === 'few' ? forms[rule] : forms.other;
  return `${count.toLocaleString('ru-RU')} ${noun}`;
}

export function reviewCount(count: number) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  const noun =
    mod10 === 1 && mod100 !== 11
      ? 'отзыв'
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? 'отзыва'
        : 'отзывов';
  return `${count.toLocaleString('ru-RU')} ${noun}`;
}
