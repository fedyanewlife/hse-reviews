import { useState } from 'react';
import { Star } from 'lucide-react';
import { Icon } from '../../components/ui/Icon';
import { cx } from '../../lib/cx';
import { completionLabel } from './disciplineModel';
import { METRIC_CRITERIA, type PublishedReview } from './disciplineTypes';
import styles from './DisciplinePage.module.css';

const ratingSteps = [1, 2, 3, 4, 5];
const [difficulty, workload, interest, usefulness] = METRIC_CRITERIA;
const cardCriteria = [interest, usefulness, difficulty, workload];

export function DisciplineReviewCard({
  review,
  embedded = false,
}: {
  review: PublishedReview;
  embedded?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const long = !embedded && review.experience.length > 600;
  const hasExperience = Boolean(review.experience.trim());
  const hasAdvice = Boolean(review.advice.trim());
  const hasText = hasExperience || hasAdvice;
  const completion = completionLabel(review);
  const recommendation = review.ratings.recommendation;
  return (
    <article
      className={cx(styles.reviewCard, embedded && styles.embeddedReview)}
      data-has-text={hasText}
      id={`review-${review.id}`}
      tabIndex={-1}
      aria-label={`Отзыв: ${completion}`}
    >
      <div className={styles.reviewHeader}>
        <span className={styles.reviewRecommendation}>
          <span
            className={styles.reviewStars}
            role="img"
            aria-label={`Рекомендация: ${recommendation} из 5`}
          >
            {ratingSteps.map((step) => (
              <Icon
                key={step}
                icon={Star}
                size={16}
                className={step <= recommendation ? styles.star : styles.emptyReviewStar}
              />
            ))}
          </span>
          <strong data-recommends={recommendation >= 4}>
            {recommendation >= 4
              ? 'Рекомендует'
              : recommendation <= 2
                ? 'Не рекомендует'
                : 'Сомневается'}
          </strong>
        </span>
        {!embedded && (
          <span className={styles.reviewCompletion}>
            <span aria-hidden="true">·</span>
            {completion}
          </span>
        )}
      </div>
      {hasText && (
        <div className={styles.reviewBody}>
          {hasExperience && (
            <div className={styles.reviewExperience}>
              <p className={long && !expanded ? styles.clampedText : undefined}>
                {review.experience}
              </p>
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
          )}
          {hasAdvice && (
            <div className={styles.reviewAdvice}>
              <strong>
                {embedded
                  ? 'Что знать заранее'
                  : 'Что бы вы хотели знать перед выбором, но не знали?'}
              </strong>
              <p>{review.advice}</p>
            </div>
          )}
        </div>
      )}
      <dl className={styles.reviewMetrics}>
        {(embedded ? METRIC_CRITERIA : cardCriteria).map(({ key, label }) => {
          const rating = review.ratings[key];
          return (
            <div key={key} className={styles.reviewMetric}>
              <dt>{label}</dt>
              <dd>
                <span className={styles.reviewDots} role="img" aria-label={`${rating} из 5`}>
                  {ratingSteps.map((step) => (
                    <span key={step} data-filled={step <= rating ? '' : undefined} />
                  ))}
                </span>
              </dd>
            </div>
          );
        })}
      </dl>
    </article>
  );
}
