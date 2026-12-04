import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { Button } from './components/ui/Button';
import { LoginPage } from './features/auth/LoginPage';
import styles from './features/auth/LoginPage.module.css';
import { CatalogPage } from './features/catalog/CatalogPage';
import { isDemoCatalog } from './features/catalog/catalogRepository';
import { useCatalog } from './features/catalog/useCatalog';
import { DisciplinePage } from './features/discipline/DisciplinePage';
import { canAccessModeration } from './features/moderation/moderationAccess';
import { ReviewFormPage } from './features/review-form/ReviewFormPage';
import { appRoute, CATALOG_PATH } from './routes';
import { errorMessage, isUnauthorized } from './shared/api/client';
import { useAppLocation } from './useAppLocation';

const ModerationPage = lazy(() => import('./features/moderation/ModerationPage'));

function CatalogRedirect() {
  useEffect(() => {
    window.location.replace(CATALOG_PATH);
  }, []);
  return null;
}

function ProtectedPage({
  route,
  search,
  onReady,
}: {
  route: ReturnType<typeof appRoute>;
  search: string;
  onReady?: () => void;
}) {
  const preview =
    route.page === 'catalog' && isDemoCatalog ? new URLSearchParams(search).get('state') : null;
  const catalog = useCatalog(preview);
  const ready = isDemoCatalog || (catalog.status !== 'loading' && !isUnauthorized(catalog.error));

  useLayoutEffect(() => {
    if (ready) onReady?.();
  }, [ready, onReady]);

  if (!isDemoCatalog && catalog.status !== 'ready') {
    if (!ready) return null;
    return (
      <main className={styles.sessionState}>
        <p role="alert">{errorMessage(catalog.error)}</p>
        <Button onClick={catalog.retry}>Повторить</Button>
      </main>
    );
  }

  if (route.page === 'review') {
    return (
      <ReviewFormPage catalog={catalog} requestedMinor={new URLSearchParams(search).get('minor')} />
    );
  }
  if (route.page === 'discipline')
    return <DisciplinePage disciplineId={route.id} catalog={catalog} />;
  return <CatalogPage catalog={catalog} preview={preview} />;
}

function RoutePage({
  pathname,
  search,
  onReady,
}: {
  pathname: string;
  search: string;
  onReady?: () => void;
}) {
  const route = appRoute(pathname);
  useLayoutEffect(() => {
    if (route.page === 'login') onReady?.();
  }, [route.page, onReady]);

  if (route.page === 'login') return <LoginPage />;
  if (route.page === 'unknown') return <CatalogRedirect />;
  if (route.page === 'moderation') {
    if (isDemoCatalog && !canAccessModeration) return <CatalogRedirect />;
    return (
      <Suspense fallback={null}>
        <ModerationPage onReady={onReady} />
      </Suspense>
    );
  }
  return <ProtectedPage route={route} search={search} onReady={onReady} />;
}

export function App() {
  const requested = useAppLocation();
  const [visible, setVisible] = useState(requested);
  const visibleKey = visible.pathname + visible.search;
  const requestedKey = requested.pathname + requested.search;

  const showRequestedPage = useCallback(() => {
    if (
      requested.pathname === window.location.pathname &&
      requested.search === window.location.search
    ) {
      setVisible(requested);
    }
  }, [requested]);

  useLayoutEffect(() => {
    if (visible.scrollToTop) window.scrollTo(0, 0);
  }, [visible]);

  const pages = visibleKey === requestedKey ? [visible] : [visible, requested];
  return pages.map((page) => {
    const key = page.pathname + page.search;
    const pending = key !== visibleKey;
    return (
      <div key={key} hidden={pending}>
        <RoutePage
          pathname={page.pathname}
          search={page.search}
          onReady={pending ? showRequestedPage : undefined}
        />
      </div>
    );
  });
}
