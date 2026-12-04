import type { CSSProperties } from 'react';
import { Star } from 'lucide-react';
import { Icon } from '../../components/ui/Icon';
import { cx } from '../../lib/cx';
import type { ReviewCriterion } from '../catalog/catalogTypes';
import { reviewRatingColor } from '../discipline/disciplineModel';
import styles from './ReviewFormPage.module.css';

export function RatingInput({
  name,
  label,
  descriptionId,
  value,
  onChange,
  error,
  stars = false,
}: {
  name: ReviewCriterion;
  label: string;
  descriptionId?: string;
  value?: number;
  onChange: (value: number) => void;
  error?: string;
  stars?: boolean;
}) {
  const describedBy = [descriptionId, error && `${name}-error`].filter(Boolean).join(' ');

  return (
    <fieldset
      className={cx(styles.ratingGroup, stars && styles.starGroup)}
      aria-describedby={describedBy || undefined}
      aria-invalid={!!error}
    >
      <legend className={stars ? styles.srOnly : undefined}>{label}</legend>
      <div className={styles.ratingOptions}>
        {[1, 2, 3, 4, 5].map((rating) => (
          <label key={rating} className={styles.ratingOption}>
            <input
              type="radio"
              required
              name={name}
              value={rating}
              checked={value === rating}
              onChange={() => onChange(rating)}
              aria-label={`${rating} из 5`}
            />
            <span
              className={cx(
                styles.ratingValue,
                value === rating && styles.selected,
                stars && rating <= (value ?? 0) && styles.filledStar,
              )}
              style={
                stars
                  ? undefined
                  : ({ '--rating-color': reviewRatingColor(name, rating) } as CSSProperties)
              }
            >
              {stars ? <Icon icon={Star} size={30} /> : rating}
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p className={styles.fieldError} id={`${name}-error`}>
          {error}
        </p>
      )}
    </fieldset>
  );
}
