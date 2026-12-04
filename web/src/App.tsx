import { lazy, Suspense, useEffect } from 'react';
import { Button } from './components/ui/Button';
import { LoginPage } from './features/auth/LoginPage';
import styles from './features/auth/LoginPage.module.css';
import { CatalogPage } from './features/catalog/CatalogPage';
import { isDemoCatalog } from './features/catalog/catalogRepository';
import { useCatalog } from './features/catalog/useCatalog';
import { DisciplinePage } from './features/discipline/DisciplinePage';
import { canAccessModeration } from './features/moderation/moderationAccess';
import { ModerationAccessPage } from './features/moderation/ModerationAccessPage';
import { ReviewFormPage } from './features/review-form/ReviewFormPage';
import { appRoute, CATALOG_PATH } from './routes';
import { errorMessage, isUnauthorized } from './shared/api/client';

const ModerationPage = lazy(() => import('./features/moderation/ModerationPage'));

function CatalogRedirect() {
  useEffect(() => {
    window.location.replace(CATALOG_PATH);
  }, []);
  return null;
}

function ProtectedPage({ route }: { route: ReturnType<typeof appRoute> }) {
  const preview =
    route.page === 'catalog' && isDemoCatalog
      ? new URLSearchParams(window.location.search).get('state')
      : null;
  const catalog = useCatalog(preview);

  if (!isDemoCatalog && catalog.status !== 'ready') {
    if (catalog.status === 'loading' || isUnauthorized(catalog.error)) return null;
    return (
      <main className={styles.sessionState}>
        <p role="alert">{errorMessage(catalog.error)}</p>
        <Button onClick={catalog.retry}>Повторить</Button>
      </main>
    );
  }

  if (route.page === 'review') return <ReviewFormPage catalog={catalog} />;
  if (route.page === 'discipline')
    return <DisciplinePage disciplineId={route.id} catalog={catalog} />;
  return <CatalogPage catalog={catalog} preview={preview} />;
}

export function App() {
  const route = appRoute(window.location.pathname);
  if (route.page === 'login') return <LoginPage />;
  if (route.page === 'unknown') return <CatalogRedirect />;
  if (route.page === 'moderation') {
    if (!isDemoCatalog) return <ModerationAccessPage />;
    if (!canAccessModeration) return <CatalogRedirect />;
    return (
      <Suspense fallback={null}>
        <ModerationPage />
      </Suspense>
    );
  }
  return <ProtectedPage route={route} />;
}
