import { useEffect, useLayoutEffect, useState } from 'react';
import { Check, Star, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { LOGIN_PATH } from '../../routes';
import { errorMessage, isUnauthorized } from '../../shared/api/client';
import authStyles from '../auth/LoginPage.module.css';
import { CatalogHeader } from '../catalog/CatalogHeader';
import shell from '../catalog/CatalogPage.module.css';
import { catalogRepository, isDemoCatalog } from '../catalog/catalogRepository';
import type { Discipline } from '../catalog/catalogTypes';
import { DisciplineReviewCard } from '../discipline/DisciplineReviewCard';
import { completionLabel } from '../discipline/disciplineModel';
import { moderationAccessRedirect } from './moderationAccess';
import { moderationApi } from './moderationApi';
import { createModerationDemo } from './moderationDemo';
import type { ModerationDecision, ModerationEntry, ModerationStatus } from './moderationTypes';
import styles from './ModerationPage.module.css';

const tabs = [
  { status: 'pending', label: 'На проверке', empty: 'Новых отзывов нет' },
  { status: 'published', label: 'Опубликованы', empty: 'Опубликованных отзывов нет' },
  { status: 'rejected', label: 'Отклонены', empty: 'Отклонённых отзывов нет' },
] as const;

const relativeTime = new Intl.RelativeTimeFormat('ru', { numeric: 'auto' });
const submittedDate = new Intl.DateTimeFormat('ru', {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
});

function timeSince(createdAt: string) {
  const hours = Math.floor((Date.now() - Date.parse(createdAt)) / 3_600_000);
  if (hours < 1) return 'только что';
  return hours < 24
    ? relativeTime.format(-hours, 'hour')
    : relativeTime.format(-Math.floor(hours / 24), 'day');
}

type DecisionNotice = {
  id: string;
  status: ModerationDecision;
  expiresAt: number;
  secondsLeft: number;
};

function createDecisionNotice(id: string, status: ModerationDecision): DecisionNotice {
  return { id, status, expiresAt: Date.now() + 5_000, secondsLeft: 5 };
}

type Queue = { status: ModerationStatus } & (
  | { phase: 'loading' | 'redirecting' }
  | { phase: 'ready'; items: ModerationEntry[] }
  | { phase: 'error'; error: unknown }
);

export default function ModerationPage({ onReady }: { onReady?: () => void }) {
  const [reviews, setReviews] = useState(() => (isDemoCatalog ? createModerationDemo() : []));
  const [status, setStatus] = useState<ModerationStatus>('pending');
  const [selectedId, setSelectedId] = useState<string>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<DecisionNotice | null>(null);
  const [savingDecision, setSavingDecision] = useState(false);
  const [decisionError, setDecisionError] = useState('');
  const [queue, setQueue] = useState<Queue>({ phase: 'loading', status: 'pending' });
  const [counts, setCounts] = useState<Partial<Record<ModerationStatus, number>>>({});
  const [attempt, setAttempt] = useState(0);
  const [minors, setMinors] = useState<ReadonlyMap<string, Discipline>>();
  const needsMinors = !minors && Object.values(counts).some((count) => count > 0);

  const currentQueue = queue.status === status ? queue : { phase: 'loading' as const, status };
  const visible = isDemoCatalog
    ? reviews.filter((review) => review.status === status)
    : currentQueue.phase === 'ready'
      ? currentQueue.items.map((review) => {
          const minor = minors?.get(review.disciplineId);
          return {
            ...review,
            minorTitle: minor?.title ?? `Майнор №${review.disciplineId}`,
            faculty: minor?.faculty ?? '',
          };
        })
      : [];
  const selected = visible.find((review) => review.id === selectedId) ?? visible[0];
  const position = selected ? visible.indexOf(selected) : -1;
  const pendingCount = isDemoCatalog
    ? reviews.filter((review) => review.status === 'pending').length
    : counts.pending;
  const currentTab = tabs.find((tab) => tab.status === status);
  const hasAccess = isDemoCatalog || pendingCount !== undefined;
  const ready =
    currentQueue.phase !== 'redirecting' && (hasAccess || currentQueue.phase === 'error');

  useLayoutEffect(() => {
    if (ready) onReady?.();
  }, [ready, onReady]);

  useEffect(() => {
    if (!onReady) document.title = 'Модерация — ОтзоВышка';
  }, [onReady]);

  useEffect(() => {
    if (isDemoCatalog) return;
    const controller = new AbortController();
    void moderationApi.list(status, controller.signal).then(
      (items) => {
        if (controller.signal.aborted) return;
        setQueue({ phase: 'ready', status, items });
        setCounts((current) => ({ ...current, [status]: items.length }));
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        const redirect = moderationAccessRedirect(error);
        if (redirect) {
          setQueue({ phase: 'redirecting', status });
          window.location.replace(redirect);
          return;
        }
        setQueue({ phase: 'error', status, error });
      },
    );
    return () => controller.abort();
  }, [status, attempt]);

  useEffect(() => {
    if (!needsMinors) return;
    const controller = new AbortController();
    void catalogRepository.listDisciplines(controller.signal).then(
      (items) => {
        if (!controller.signal.aborted) setMinors(new Map(items.map((item) => [item.id, item])));
      },
      () => undefined,
    );
    return () => controller.abort();
  }, [needsMinors]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => {
      const secondsLeft = Math.ceil((notice.expiresAt - Date.now()) / 1_000);
      setNotice((current) => {
        if (current !== notice) return current;
        return secondsLeft > 0 ? { ...current, secondsLeft } : null;
      });
    }, 1_000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function decide(decision: ModerationDecision) {
    if (savingDecision || !selected || selected.status !== 'pending') return;

    if (isDemoCatalog) {
      setReviews((items) =>
        items.map((item) => (item.id === selected.id ? { ...item, status: decision } : item)),
      );
    } else {
      setSavingDecision(true);
      setDecisionError('');
      setNotice(null);
      try {
        await moderationApi.updateStatus(selected.id, decision);
      } catch (error) {
        if (isUnauthorized(error)) window.location.replace(LOGIN_PATH);
        else setDecisionError(errorMessage(error));
        return;
      } finally {
        setSavingDecision(false);
      }

      setQueue((current) =>
        current.phase === 'ready' && current.status === 'pending'
          ? { ...current, items: current.items.filter((item) => item.id !== selected.id) }
          : current,
      );
      setCounts((current) => ({ ...current, pending: visible.length - 1, [decision]: undefined }));
    }
    setSelectedId((visible[position + 1] ?? visible[position - 1])?.id);
    setNotice(createDecisionNotice(selected.id, decision));
  }

  function undo() {
    if (!notice || Date.now() >= notice.expiresAt) return;
    setReviews((items) =>
      items.map((item) => (item.id === notice.id ? { ...item, status: 'pending' } : item)),
    );
    setStatus('pending');
    setSelectedId(notice.id);
    setNotice(null);
  }

  function selectStatus(next: ModerationStatus) {
    if (savingDecision || next === status) return;
    if (!isDemoCatalog) {
      setQueue({ phase: 'loading', status: next });
      setSelectedId(undefined);
      setDecisionError('');
    }
    setStatus(next);
  }

  function retry() {
    setQueue({ phase: 'loading', status });
    setAttempt((value) => value + 1);
  }

  const queueError = currentQueue.phase === 'error' ? currentQueue.error : null;
  if (!ready) return null;
  if (!hasAccess) {
    return (
      <main className={authStyles.sessionState}>
        <p role="alert">{errorMessage(queueError)}</p>
        <Button onClick={retry}>Повторить</Button>
      </main>
    );
  }

  return (
    <div className={shell.page}>
      <a href="#main-content" className={shell.skipLink}>
        К содержимому
      </a>
      <CatalogHeader activePage="moderation" pendingCount={pendingCount} onError={setError} />
      <main id="main-content" className={`${shell.main} ${styles.main}`}>
        <h1 className={styles.title}>Модерация</h1>
        {error && (
          <p className={shell.notice} role="alert">
            {error}
          </p>
        )}
        <div className={styles.tabs} role="group" aria-label="Статус отзывов">
          {tabs.map((tab) => {
            const count = isDemoCatalog
              ? reviews.filter((review) => review.status === tab.status).length
              : counts[tab.status];
            return (
              <Button
                key={tab.status}
                variant="secondary"
                size="s"
                className={styles.tab}
                aria-pressed={status === tab.status}
                disabled={savingDecision}
                onClick={() => selectStatus(tab.status)}
              >
                {tab.label}
                {count === undefined ? '' : ` · ${count}`}
              </Button>
            );
          })}
        </div>
        {!isDemoCatalog && currentQueue.phase === 'loading' ? (
          <div className={styles.empty} role="status">
            Загружаем отзывы…
          </div>
        ) : !isDemoCatalog && currentQueue.phase === 'error' ? (
          <div className={styles.empty}>
            <p role="alert">{errorMessage(queueError)}</p>
            <Button onClick={retry}>Повторить</Button>
          </div>
        ) : selected ? (
          <div className={styles.layout}>
            <ul className={styles.queue} aria-label="Список отзывов">
              {visible.map((review) => {
                const excerpt = review.experience || review.advice;
                return (
                  <li key={review.id}>
                    <button
                      type="button"
                      className={styles.queueItem}
                      aria-pressed={review.id === selected.id}
                      disabled={savingDecision}
                      onClick={() => {
                        setSelectedId(review.id);
                        setDecisionError('');
                      }}
                    >
                      <strong>{review.minorTitle}</strong>
                      <span className={styles.queueMeta}>
                        <Icon icon={Star} size={13} className={styles.queueStar} />
                        <span aria-label={`Рекомендация: ${review.ratings.recommendation} из 5`}>
                          {review.ratings.recommendation}
                        </span>
                        <time dateTime={review.createdAt}>{timeSince(review.createdAt)}</time>
                      </span>
                      <span className={styles.excerpt}>
                        {excerpt || 'Без текста, только оценки'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <section className={styles.detail} aria-labelledby="moderation-review-title">
              <header className={styles.detailHeader}>
                <div className={styles.detailMeta}>
                  {selected.faculty && <span className={styles.faculty}>{selected.faculty}</span>}
                  <span className={styles.position}>
                    {position + 1} из {visible.length}
                  </span>
                </div>
                <h2 id="moderation-review-title">{selected.minorTitle}</h2>
                <p className={styles.submitted}>
                  <time dateTime={selected.createdAt}>
                    Отправлен {submittedDate.format(new Date(selected.createdAt))}
                  </time>
                  {' · '}
                  {completionLabel(selected)}
                </p>
              </header>
              <DisciplineReviewCard key={selected.id} review={selected} embedded />
              {status === 'pending' && (
                <div className={styles.actions} aria-busy={savingDecision}>
                  <Button
                    className={styles.publish}
                    disabled={savingDecision}
                    onClick={() => void decide('published')}
                  >
                    <Icon icon={Check} size={17} />
                    Опубликовать
                  </Button>
                  <Button
                    className={styles.reject}
                    variant="secondary"
                    disabled={savingDecision}
                    onClick={() => void decide('rejected')}
                  >
                    <Icon icon={X} size={17} />
                    Отклонить
                  </Button>
                </div>
              )}
              {decisionError && <p role="alert">{decisionError}</p>}
            </section>
          </div>
        ) : (
          <div className={styles.empty}>
            <h2>{currentTab?.empty}</h2>
          </div>
        )}
      </main>
      {notice && (
        <div className={styles.toast}>
          <span role="status">
            {notice.status === 'published' ? 'Отзыв опубликован' : 'Отзыв отклонён'}
          </span>
          {isDemoCatalog && (
            <>
              <button type="button" onClick={undo}>
                Отменить
              </button>
              <span className={styles.seconds} aria-hidden="true">
                {notice.secondsLeft} с
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
