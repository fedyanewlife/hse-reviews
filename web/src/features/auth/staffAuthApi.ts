import { createJsonClient, type ApiOptions } from '../../shared/api/client';
import { AUTH_LOGIN_URL } from '../../shared/api/routes';

export function createStaffAuthApi(options: ApiOptions = {}) {
  const request = createJsonClient(options);
  return {
    async login(username: string, password: string) {
      await request(AUTH_LOGIN_URL, {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
    },
  };
}

export const staffAuthApi = createStaffAuthApi({ baseUrl: import.meta.env.VITE_API_BASE_URL });
