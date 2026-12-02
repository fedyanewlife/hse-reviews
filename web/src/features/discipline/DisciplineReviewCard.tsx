import { useState } from 'react';
import { Star } from 'lucide-react';
import { Icon } from '../../components/ui/Icon';
import { completionLabel } from './disciplineModel';
import { METRIC_CRITERIA, type PublishedReview } from './disciplineTypes';
import styles from './DisciplinePage.module.css';

export function DisciplineReviewCard({ review }: { review: PublishedReview }) {
  const [expanded, setExpanded] = useState(false);
  const long = review.experience.length > 600;
  const completion = completionLabel(review);
  const recommendation = review.ratings.recommendation;
  return (
    <article
      className={styles.reviewCard}
      id={`review-${review.id}`}
      tabIndex={-1}
      aria-label={`Отзыв: ${completion}`}
    >
      <div className={styles.reviewHeader}>
        <span className={styles.completion}>{completion}</span>
        <span className={styles.recommendation}>
          <Icon icon={Star} size={15} className={styles.star} />
          {recommendation}/5 ·{' '}
          {recommendation >= 4
            ? 'рекомендует'
            : recommendation <= 2
              ? 'не рекомендует'
              : 'сомневается'}
        </span>
      </div>
      <dl className={styles.reviewMetrics}>
        {METRIC_CRITERIA.map(({ key, label }) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>{review.ratings[key]}</dd>
          </div>
        ))}
      </dl>
      {review.experience ? (
        <div className={styles.reviewSection}>
          <strong>Впечатления</strong>
          <p className={long && !expanded ? styles.clampedText : undefined}>{review.experience}</p>
          {long && (
            <button
              type="button"
              className={styles.textButton}
              onClick={() => setExpanded(!expanded)}
              aria-expanded={expanded}
            >
              {expanded ? 'Свернуть' : 'Читать полностью'}
            </button>
          )}
        </div>
      ) : (
        !review.advice && <p className={styles.supporting}>Отзыв без комментария</p>
      )}
      {review.advice && (
        <div className={styles.reviewSection}>
          <strong>Что бы вы хотели знать перед выбором, но не знали?</strong>
          <p>{review.advice}</p>
        </div>
      )}
    </article>
  );
}
