import { startTransition, useEffect, useState } from 'react';
import { appLinkTarget } from './routes';

function readLocation(scrollToTop: boolean) {
  const { pathname, search } = window.location;
  return { pathname, search, scrollToTop };
}

export function useAppLocation() {
  const [location, setLocation] = useState(() => readLocation(false));

  useEffect(() => {
    function updateLocation(scrollToTop: boolean) {
      const location = readLocation(scrollToTop);
      startTransition(() => setLocation(location));
    }

    function restoreLocation() {
      updateLocation(false);
    }

    function followLink(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      ) {
        return;
      }

      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.hasAttribute('download') ||
        (link.target && link.target !== '_self')
      ) {
        return;
      }

      const current = new URL(window.location.href);
      const target = appLinkTarget(link.href, current);
      if (!target) return;
      event.preventDefault();
      if (target.href === current.href) {
        window.scrollTo(0, 0);
        return;
      }

      window.history.pushState(null, '', target);
      updateLocation(true);
    }

    document.addEventListener('click', followLink);
    window.addEventListener('popstate', restoreLocation);
    return () => {
      document.removeEventListener('click', followLink);
      window.removeEventListener('popstate', restoreLocation);
    };
  }, []);

  return location;
}
