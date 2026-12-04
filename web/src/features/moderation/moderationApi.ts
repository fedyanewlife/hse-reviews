import { ApiContractError, createJsonClient, type ApiOptions } from '../../shared/api/client';
import { ADMIN_REVIEWS_URL } from '../../shared/api/routes';
import { decodePublishedReview } from '../catalog/catalogApi';
import type { ModerationDecision, ModerationEntry, ModerationStatus } from './moderationTypes';

function decodeModerationList(value: unknown, status: ModerationStatus): ModerationEntry[] {
  if (!value || typeof value !== 'object' || !('items' in value) || !Array.isArray(value.items)) {
    throw new ApiContractError('Expected { items: [] }');
  }

  return value.items.map((item: unknown) => {
    if (!item || typeof item !== 'object' || !('minor_id' in item)) {
      throw new ApiContractError('Expected a review with a minor_id');
    }
    const minorId = item.minor_id;
    if (typeof minorId !== 'number' || !Number.isSafeInteger(minorId) || minorId < 1) {
      throw new ApiContractError('Invalid minor_id');
    }
    const review = decodePublishedReview(item, String(minorId));
    if (review.createdAt === null) throw new ApiContractError('Missing review date');
    return { ...review, createdAt: review.createdAt, status };
  });
}

export function createModerationApi(options: ApiOptions = {}) {
  const request = createJsonClient(options);
  const loadReviews = (status: ModerationStatus, signal: AbortSignal) =>
    request(`${ADMIN_REVIEWS_URL}?status=${status}`, { signal });
  return {
    async list(status: ModerationStatus, signal: AbortSignal) {
      return decodeModerationList(await loadReviews(status, signal), status);
    },
    async canAccess(signal: AbortSignal) {
      try {
        await loadReviews('pending', signal);
        return true;
      } catch {
        return false;
      }
    },
    async updateStatus(id: string, status: ModerationDecision) {
      await request(`${ADMIN_REVIEWS_URL}/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    },
  };
}

export const moderationApi = createModerationApi({ baseUrl: import.meta.env.VITE_API_BASE_URL });
