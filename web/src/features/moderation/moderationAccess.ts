import { isDemoCatalog } from '../catalog/catalogRepository';

export const canAccessModeration =
  import.meta.env.DEV && isDemoCatalog && import.meta.env.VITE_DEMO_MODERATOR === 'true';
