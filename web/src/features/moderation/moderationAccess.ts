import { CATALOG_PATH, LOGIN_PATH } from '../../routes';
import { ApiError, isUnauthorized } from '../../shared/api/client';
import { isDemoCatalog } from '../catalog/catalogRepository';

export const canAccessModeration =
  import.meta.env.DEV && isDemoCatalog && import.meta.env.VITE_DEMO_MODERATOR === 'true';

export function moderationAccessRedirect(error: unknown) {
  if (isUnauthorized(error)) return LOGIN_PATH;
  if (error instanceof ApiError && error.status === 403) return CATALOG_PATH;
  return null;
}
