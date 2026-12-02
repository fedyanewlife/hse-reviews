import { SelectMenu } from '../../components/ui/SelectMenu';
import type { CatalogSort } from './catalogTypes';
import styles from './CatalogPage.module.css';

export function CatalogSortMenu({
  value,
  onChange,
}: {
  value: CatalogSort;
  onChange: (value: CatalogSort) => void;
}) {
  return (
    <SelectMenu
      value={value}
      onChange={onChange}
      className={styles.catalogSort}
      caption=""
      triggerLabel="Сортировка"
      options={[
        { value: 'title', label: 'По алфавиту' },
        { value: 'reviews', label: 'Больше отзывов' },
        { value: 'rating', label: 'Рейтинг с учётом числа отзывов' },
      ]}
    />
  );
}
