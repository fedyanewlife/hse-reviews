import { useEffect, useState } from 'react';
import { LogOut, Sun } from 'lucide-react';
import darkModeIcon from '../../assets/dark-mode.png';
import { IconButton } from '../../components/ui/IconButton';
import { CATALOG_PATH, LOGIN_PATH, MODERATION_PATH } from '../../routes';
import { errorMessage, isUnauthorized } from '../../shared/api/client';
import { canAccessModeration } from '../moderation/moderationAccess';
import { moderationApi } from '../moderation/moderationApi';
import { useTheme } from '../theme/useTheme';
import { catalogRepository, isDemoCatalog } from './catalogRepository';
import styles from './CatalogPage.module.css';
import { reviewDraftStorageKey } from '../review-form/reviewFormModel';

export function CatalogHeader({
  onError,
  activePage = 'catalog',
  pendingCount,
}: {
  onError: (message: string) => void;
  activePage?: 'catalog' | 'moderation';
  pendingCount?: number;
}) {
  const { theme, toggleTheme } = useTheme();
  const [loggingOut, setLoggingOut] = useState(false);
  const [hasAdminAccess, setHasAdminAccess] = useState(false);
  const isModerationPage = activePage === 'moderation';
  const showModeration = canAccessModeration || isModerationPage || hasAdminAccess;

  useEffect(() => {
    if (isDemoCatalog || isModerationPage) return;
    const controller = new AbortController();
    void moderationApi.canAccess(controller.signal).then((allowed) => {
      if (!controller.signal.aborted) setHasAdminAccess(allowed);
    });
    return () => controller.abort();
  }, [isModerationPage]);

  async function logout() {
    setLoggingOut(true);
    try {
      await catalogRepository.logout();
      if (!isDemoCatalog) {
        try {
          sessionStorage.removeItem(reviewDraftStorageKey(false));
        } catch {
          window.location.replace(LOGIN_PATH);
          return;
        }
      }
      window.location.replace(LOGIN_PATH);
    } catch (error) {
      if (!isUnauthorized(error)) onError(errorMessage(error));
      setLoggingOut(false);
    }
  }
  return (
    <header className={styles.header}>
      <a href={CATALOG_PATH} className={styles.wordmark}>
        ОтзоВышка
      </a>
      <nav className={styles.nav} aria-label="Основная навигация">
        <a
          href={CATALOG_PATH}
          className={styles.navItem}
          aria-current={activePage === 'catalog' ? 'page' : undefined}
        >
          Каталог
        </a>
        {showModeration && (
          <a
            href={MODERATION_PATH}
            className={styles.navItem}
            aria-current={isModerationPage ? 'page' : undefined}
          >
            Модерация
            {pendingCount !== undefined && pendingCount > 0 && (
              <span className={styles.navCount}>{pendingCount}</span>
            )}
          </a>
        )}
      </nav>
      <div className={styles.headerActions}>
        {isModerationPage && <span className={styles.moderatorRole}>Модератор</span>}
        <IconButton
          icon={theme === 'dark' ? Sun : darkModeIcon}
          variant="secondary"
          className={styles.themeButton}
          label={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
          onClick={toggleTheme}
        />
        <IconButton
          icon={LogOut}
          variant="secondary"
          label="Выйти из аккаунта"
          disabled={loggingOut}
          onClick={() => void logout()}
        />
      </div>
    </header>
  );
}
