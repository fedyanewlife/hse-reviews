import { MessageCircleMore, Star } from 'lucide-react';
import { Icon } from '../../components/ui/Icon';
import { cx } from '../../lib/cx';
import { reviewCount } from './catalogModel';
import type { Discipline } from './catalogTypes';
import styles from './CatalogPage.module.css';
import { disciplineHref } from '../discipline/disciplineModel';

export function CatalogCard({ item }: { item: Discipline }) {
  const count = item.reviewCount ?? 0;
  return (
    <article className={styles.card}>
      {item.faculty && <span className={styles.faculty}>{item.faculty}</span>}
      <h2 className={cx(styles.cardTitle, item.title.length > 32 && styles.cardTitleLong)}>
        <a href={disciplineHref(item.id)}>{item.title}</a>
      </h2>
      <div className={styles.cardMeta}>
        <span
          className={styles.rating}
          aria-label={
            item.rating === null
              ? 'Пока нет оценок'
              : `Рейтинг ${item.rating.toLocaleString('ru-RU')} из 5`
          }
        >
          <Icon icon={Star} size={20} className={styles.star} />
          {item.rating === null
            ? '—'
            : item.rating.toLocaleString('ru-RU', { minimumFractionDigits: 1 })}
        </span>
        <span aria-hidden="true">·</span>
        <span
          className={styles.reviewCount}
          aria-label={`${reviewCount(count)} о майноре «${item.title}»`}
        >
          <Icon icon={MessageCircleMore} size={20} />
          {count.toLocaleString('ru-RU')}
        </span>
      </div>
    </article>
  );
}

export function CatalogSkeleton() {
  return (
    <div className={styles.grid} aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className={cx(styles.card, styles.skeleton)}>
          <span className={styles.skeletonFaculty} />
          <div className={styles.skeletonName}>
            <span className={styles.skeletonTitle} />
            <span className={styles.skeletonTitleShort} />
          </div>
          <span className={styles.skeletonMeta} />
        </div>
      ))}
    </div>
  );
}
