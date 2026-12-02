import { DEMO_DISCIPLINES } from '../catalog/catalogDemo';
import { demoPublishedReviews } from '../discipline/disciplineDemo';
import type { PublishedReview } from '../discipline/disciplineTypes';

export type ModerationStatus = 'pending' | 'published' | 'rejected';

export type ModerationReview = Omit<PublishedReview, 'createdAt'> & {
  createdAt: string;
  minorTitle: string;
  faculty: string;
  status: ModerationStatus;
};

const examples: readonly [
  id: string,
  status: ModerationStatus,
  hoursAgo: number,
  textless?: boolean,
][] = [
  ['digital-law', 'pending', 2],
  ['data-analysis', 'pending', 5],
  ['management', 'pending', 24, true],
  ['business-informatics', 'pending', 30],
  ['literature', 'pending', 48],
  ['ux-design', 'published', 72],
  ['law', 'published', 80],
  ['modern-art', 'rejected', 96],
];

export function createModerationDemo(): ModerationReview[] {
  const now = Date.now();
  return examples.flatMap(([id, status, hoursAgo, textless]) => {
    const minor = DEMO_DISCIPLINES.find((item) => item.id === id);
    if (!minor) return [];
    const review = demoPublishedReviews(minor)[0];
    if (!review) return [];
    return {
      ...review,
      experience: textless ? '' : review.experience,
      advice: textless ? '' : review.advice,
      createdAt: new Date(now - hoursAgo * 3_600_000).toISOString(),
      minorTitle: minor.title,
      faculty: minor.faculty,
      status,
    };
  });
}
