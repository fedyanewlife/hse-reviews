import { reviewSummary } from '../discipline/disciplineModel';
import type { CatalogRepository } from './catalogRepository';
import type { CatalogFilters, Discipline } from './catalogTypes';

export const PAGE_SIZE = 6;
const REVIEW_REQUEST_BATCH_SIZE = 6;
const CATALOG_RATING_WEIGHT = 5;

export const DEFAULT_CATALOG_FILTERS: CatalogFilters = {
  query: '',
  sort: 'title',
};

const normalize = (value: string) => value.toLocaleLowerCase('ru-RU').replaceAll('ё', 'е').trim();

function catalogAverageRating(items: readonly Discipline[]) {
  let scoreSum = 0;
  let reviewCount = 0;
  for (const item of items) {
    if (item.rating === null || item.reviewCount === null) continue;
    scoreSum += item.rating * item.reviewCount;
    reviewCount += item.reviewCount;
  }
  return reviewCount > 0 ? scoreSum / reviewCount : null;
}

function weightedRating(item: Discipline, catalogAverage: number | null) {
  if (item.rating === null || !item.reviewCount || catalogAverage === null) return -1;
  return (
    (item.rating * item.reviewCount + catalogAverage * CATALOG_RATING_WEIGHT) /
    (item.reviewCount + CATALOG_RATING_WEIGHT)
  );
}

export function selectDisciplines(items: readonly Discipline[], filters: CatalogFilters) {
  const words = normalize(filters.query).split(/\s+/).filter(Boolean);
  const catalogAverage = filters.sort === 'rating' ? catalogAverageRating(items) : null;
  return items
    .filter((item) => {
      const text = normalize(`${item.title} ${item.faculty} ${item.facultyLabel ?? ''}`);
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => {
      const tie = a.title.localeCompare(b.title, 'ru');
      if (filters.sort === 'reviews') return (b.reviewCount ?? 0) - (a.reviewCount ?? 0) || tie;
      if (filters.sort === 'rating')
        return weightedRating(b, catalogAverage) - weightedRating(a, catalogAverage) || tie;
      return tie;
    });
}

export async function loadCatalogRatings(
  items: readonly Discipline[],
  loadReviews: CatalogRepository['getDisciplineReviews'],
  signal: AbortSignal,
) {
  const missing = items.filter(
    ({ rating, reviewCount }) => reviewCount === null || (reviewCount > 0 && rating === null),
  );
  if (!missing.length) return items;

  const loaded = new Map<string, Discipline>();
  for (let offset = 0; offset < missing.length; offset += REVIEW_REQUEST_BATCH_SIZE) {
    signal.throwIfAborted();
    const batch = await Promise.all(
      missing.slice(offset, offset + REVIEW_REQUEST_BATCH_SIZE).map(async (item) => {
        const { items: reviews } = await loadReviews(item.id, signal);
        const summary = reviewSummary(reviews);
        return {
          ...item,
          rating: item.rating ?? summary.averages.recommendation,
          reviewCount: item.reviewCount ?? summary.count,
        };
      }),
    );
    for (const item of batch) loaded.set(item.id, item);
  }
  return items.map((item) => loaded.get(item.id) ?? item);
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
