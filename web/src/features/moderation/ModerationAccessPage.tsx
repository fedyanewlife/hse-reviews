import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { CATALOG_PATH, LOGIN_PATH } from '../../routes';
import { ApiError, errorMessage, isUnauthorized } from '../../shared/api/client';
import styles from '../auth/LoginPage.module.css';
import { staffAuthApi } from '../auth/staffAuthApi';
import { CatalogHeader } from '../catalog/CatalogHeader';
import shell from '../catalog/CatalogPage.module.css';
import moderation from './ModerationPage.module.css';

type Access = { status: 'checking' | 'allowed' } | { status: 'error'; error: unknown };

export function ModerationAccessPage() {
  const [access, setAccess] = useState<Access>({ status: 'checking' });
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    document.title = 'Модерация — ОтзоВышка';
    const controller = new AbortController();
    void staffAuthApi
      .checkModerationAccess(controller.signal)
      .then(() => {
        if (!controller.signal.aborted) setAccess({ status: 'allowed' });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (isUnauthorized(error)) {
          window.location.replace(LOGIN_PATH);
          return;
        }
        setAccess({ status: 'error', error });
      });
    return () => controller.abort();
  }, [attempt]);

  if (access.status === 'checking') return null;
  if (access.status === 'error') {
    const forbidden = access.error instanceof ApiError && access.error.status === 403;
    const message = forbidden
      ? 'Доступ к модерации есть только у администраторов.'
      : errorMessage(access.error);
    return (
      <main className={styles.sessionState}>
        <p role="alert">{message}</p>
        {forbidden ? (
          <Button href={CATALOG_PATH}>К каталогу</Button>
        ) : (
          <Button
            onClick={() => {
              setAccess({ status: 'checking' });
              setAttempt((value) => value + 1);
            }}
          >
            Повторить
          </Button>
        )}
      </main>
    );
  }

  return (
    <div className={shell.page}>
      <a href="#main-content" className={shell.skipLink}>
        К содержимому
      </a>
      <CatalogHeader activePage="moderation" onError={setNotice} />
      <main id="main-content" className={`${shell.main} ${moderation.main}`}>
        <h1 className={moderation.title}>Модерация</h1>
        {notice && (
          <p className={shell.notice} role="alert">
            {notice}
          </p>
        )}
        <p>Вы вошли как администратор.</p>
      </main>
    </div>
  );
}
