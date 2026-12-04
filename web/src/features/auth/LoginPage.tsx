import { lazy, Suspense, useEffect, useId, useState } from 'react';
import { ChevronDown, ChevronUp, Sun } from 'lucide-react';
import darkModeIcon from '../../assets/dark-mode.png';
import hseMarkForDark from '../../assets/hse-dark.png';
import hseMark from '../../assets/hse.png';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { IconButton } from '../../components/ui/IconButton';
import { cx } from '../../lib/cx';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { AUTH_LOGIN_URL } from '../../shared/api/routes';
import { isDemoCatalog } from '../catalog/catalogRepository';
import { useTheme } from '../theme/useTheme';
import { StaffLoginForm } from './StaffLoginForm';
import styles from './LoginPage.module.css';

const LoginShowcase = lazy(() => import('./showcase/LoginShowcase'));

export function LoginPage() {
  const { theme, toggleTheme } = useTheme();
  const [staffOpen, setStaffOpen] = useState(false);
  const staffFormId = useId();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const showShowcase = isDemoCatalog && isDesktop;
  const isDark = theme === 'dark';

  useEffect(() => {
    document.title = 'Вход — ОтзоВышка';
  }, []);

  return (
    <div className={cx(styles.page, showShowcase && styles.withShowcase)}>
      <div className={styles.content}>
        <header className={styles.header}>
          <span className={styles.wordmark}>ОтзоВышка</span>
          <IconButton
            icon={isDark ? Sun : darkModeIcon}
            label={isDark ? 'Светлая тема' : 'Тёмная тема'}
            onClick={toggleTheme}
          />
        </header>

        <main className={styles.main}>
          <div className={styles.hero}>
            <h1 className={styles.title}>
              Выбрать майнор
              <br />
              за&nbsp;5&nbsp;минут
            </h1>
            <p className={styles.subtitle}>Анонимные отзывы студентов Вышки</p>
          </div>

          <div className={styles.actions}>
            <Button href={AUTH_LOGIN_URL} size="l" fullWidth>
              {/* Кнопка тёмная в светлой теме и светлая в тёмной, поэтому знаки «наоборот». */}
              <img
                className={styles.hseMark}
                src={isDark ? hseMark : hseMarkForDark}
                alt=""
                width={24}
                height={24}
              />
              <span>Войти через аккаунт ВШЭ</span>
            </Button>

            <div className={styles.staffToggleRow}>
              <button
                type="button"
                className={styles.staffToggle}
                aria-expanded={staffOpen}
                aria-controls={staffFormId}
                onClick={() => setStaffOpen((open) => !open)}
              >
                <span>Вход по логину</span>
                <Icon icon={staffOpen ? ChevronUp : ChevronDown} size={16} />
              </button>
            </div>

            {staffOpen && <StaffLoginForm id={staffFormId} />}
          </div>
        </main>
      </div>

      {showShowcase && (
        <Suspense fallback={null}>
          <LoginShowcase />
        </Suspense>
      )}
    </div>
  );
}
