import type { PublishedReview } from '../discipline/disciplineTypes';

export type ModerationStatus = 'pending' | 'published' | 'rejected';
export type ModerationDecision = Exclude<ModerationStatus, 'pending'>;

export type ModerationEntry = Omit<PublishedReview, 'createdAt'> & {
  createdAt: string;
  status: ModerationStatus;
};

export type ModerationReview = ModerationEntry & {
  minorTitle: string;
  faculty: string;
};
