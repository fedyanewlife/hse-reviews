export const CATALOG_PATH = '/';
export const LOGIN_PATH = '/login';
export const MODERATION_PATH = '/admin';

export function appRoute(pathname: string) {
  const path = pathname.replace(/\/+$/, '') || CATALOG_PATH;
  if (path === CATALOG_PATH) return { page: 'catalog' } as const;
  if (path === LOGIN_PATH) return { page: 'login' } as const;
  if (path === '/review/new') return { page: 'review' } as const;
  if (path === MODERATION_PATH) return { page: 'moderation' } as const;

  const match = /^\/disciplines\/([^/]+)$/.exec(path);
  if (match?.[1]) {
    try {
      return { page: 'discipline', id: decodeURIComponent(match[1]) } as const;
    } catch {
      return { page: 'discipline', id: '' } as const;
    }
  }
  return { page: 'unknown' } as const;
}

export function appLinkTarget(href: string, current: URL) {
  let target: URL;
  try {
    target = new URL(href, current);
  } catch {
    return null;
  }
  if (
    target.origin !== current.origin ||
    target.href.includes('#') ||
    appRoute(target.pathname).page === 'unknown'
  ) {
    return null;
  }
  return target;
}
