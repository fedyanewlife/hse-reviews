import type { CompletionStatus } from '../discipline/disciplineTypes';

export type Discipline = {
  id: string;
  title: string;
  faculty: string;
  facultyLabel?: string;
  rating: number | null;
  reviewCount: number | null;
  reviews: readonly { rating: number; text: string }[];
};

export type CatalogSort = 'reviews' | 'rating' | 'title';
export type CatalogFilters = {
  query: string;
  sort: CatalogSort;
};

export const REVIEW_CRITERIA = [
  { key: 'difficulty', label: 'Сложность' },
  { key: 'interest', label: 'Интерес' },
  { key: 'workload', label: 'Нагрузка' },
  { key: 'usefulness', label: 'Польза' },
  { key: 'recommendation', label: 'Готовность рекомендовать' },
] as const;

export type ReviewCriterion = (typeof REVIEW_CRITERIA)[number]['key'];
export type ReviewInput = {
  disciplineId: string;
  ratings: Record<ReviewCriterion, number>;
  experience: string;
  advice: string;
  completionStatus?: CompletionStatus;
  completionYear?: number | null;
};

export type ReviewStatus = 'local' | 'pending' | 'published' | 'rejected';
export type ReviewExcerpt = Discipline['reviews'][number];
