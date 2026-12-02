import { lazy, Suspense, useEffect } from 'react';
import { LoginPage } from './features/auth/LoginPage';
import { CatalogPage } from './features/catalog/CatalogPage';
import { DisciplinePage } from './features/discipline/DisciplinePage';
import { canAccessModeration } from './features/moderation/moderationAccess';
import { ReviewFormPage } from './features/review-form/ReviewFormPage';

const ModerationPage = lazy(() => import('./features/moderation/ModerationPage'));

export function App() {
  const isCatalog = ['/catalog', '/home'].includes(window.location.pathname.replace(/\/+$/, ''));
  const match = /^\/disciplines\/([^/]+)\/?$/.exec(window.location.pathname);
  const isDiscipline = match !== null;
  const isReviewForm = /^\/review\/new\/?$/.test(window.location.pathname);
  const isModeration = /^\/moderation\/?$/.test(window.location.pathname);
  let disciplineId = '';
  try {
    disciplineId = decodeURIComponent(match?.[1] ?? '');
  } catch {
    /* Invalid URL is handled as a missing discipline. */
  }
  useEffect(() => {
    if (isModeration && !canAccessModeration) {
      window.location.replace('/catalog');
      return;
    }
    if (!isDiscipline && !isCatalog && !isReviewForm && !isModeration)
      document.title = 'Вход — ОтзоВышка';
  }, [isCatalog, isDiscipline, isReviewForm, isModeration]);
  if (isModeration) {
    if (!canAccessModeration) return null;
    return (
      <Suspense fallback={null}>
        <ModerationPage />
      </Suspense>
    );
  }
  return isReviewForm ? (
    <ReviewFormPage />
  ) : match ? (
    <DisciplinePage key={disciplineId} disciplineId={disciplineId} />
  ) : isCatalog ? (
    <CatalogPage />
  ) : (
    <LoginPage />
  );
}
