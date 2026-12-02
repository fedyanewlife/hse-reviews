import { useState } from 'react';
import { Star } from 'lucide-react';
import { Icon } from '../../components/ui/Icon';
import { cx } from '../../lib/cx';
import { completionLabel } from './disciplineModel';
import { METRIC_CRITERIA, type PublishedReview } from './disciplineTypes';
import styles from './DisciplinePage.module.css';

type ReviewCardProps =
  | {
      preview?: false;
      review: PublishedReview;
    }
  | {
      preview: true;
      review: Pick<PublishedReview, 'experience' | 'advice'> & {
        ratings: Partial<PublishedReview['ratings']>;
      };
      completion?: string;
    };

export function DisciplineReviewCard(props: ReviewCardProps) {
  const { review } = props;
  const [expanded, setExpanded] = useState(false);
  const long = review.experience.length > 600;
  const completion = props.preview ? props.completion : completionLabel(props.review);
  const recommendation = review.ratings.recommendation;
  const metrics = METRIC_CRITERIA.filter(({ key }) => review.ratings[key] !== undefined);
  const hasHeader = Boolean(completion) || recommendation !== undefined;
  return (
    <article
      className={styles.reviewCard}
      id={props.preview ? undefined : `review-${props.review.id}`}
      tabIndex={props.preview ? undefined : -1}
      aria-label={props.preview ? undefined : `Отзыв: ${completion}`}
    >
      {hasHeader && (
        <div className={styles.reviewHeader}>
          {completion && <span className={styles.completion}>{completion}</span>}
          {recommendation !== undefined && (
            <span className={styles.recommendation}>
              <Icon icon={Star} size={15} className={styles.star} />
              {recommendation}/5 ·{' '}
              {recommendation >= 4
                ? 'рекомендует'
                : recommendation <= 2
                  ? 'не рекомендует'
                  : 'сомневается'}
            </span>
          )}
        </div>
      )}
      {metrics.length > 0 && (
        <dl className={styles.reviewMetrics}>
          {metrics.map(({ key, label }) => (
            <div key={key}>
              <dt>{label}</dt>
              <dd>{review.ratings[key]}</dd>
            </div>
          ))}
        </dl>
      )}
      {review.experience ? (
        <p className={cx(styles.reviewText, long && !expanded && styles.clampedText)}>
          {review.experience}
        </p>
      ) : (
        !review.advice && (
          <p className={styles.supporting}>
            {props.preview && !hasHeader && !metrics.length
              ? 'Здесь появится твой отзыв.'
              : 'Отзыв без комментария'}
          </p>
        )
      )}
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
      {review.advice && (
        <div className={styles.reviewAdvice}>
          <strong>Что стоит знать перед выбором</strong>
          <p>{review.advice}</p>
        </div>
      )}
    </article>
  );
}
