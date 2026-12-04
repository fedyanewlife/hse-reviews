/** Демонстрационные данные для анимации на странице входа. Не связаны с реальным каталогом. */

/**
 * Облачко с отзывом. Координаты в пикселях внутри ряда над карточкой или под ней:
 * `x` — левый край, `offset` — отступ от карточки, `review` — индекс отзыва,
 * `order` — очередь появления (облачка всплывают не в том порядке, в каком стоят).
 */
export type BubbleSpot = {
  placement: 'top' | 'bottom';
  x: number;
  width: number;
  offset: number;
  review: number;
  order: number;
};

export type ShowcaseCard = {
  query: string;
  background: string;
  title: string;
  /** Факультет, школа или институт, который ведёт майнор. */
  faculty: string;
  rating: number;
  reviewCount: number;
  reviews: ReadonlyArray<{ rating: number; text: string }>;
  bubbles: readonly BubbleSpot[];
};

export const SHOWCASE_CARDS: readonly ShowcaseCard[] = [
  {
    query: 'анализ',
    background: 'light-dark(#e0f4fc, #10293a)',
    title: 'Интеллектуальный анализ данных',
    faculty: 'Факультет компьютерных наук',
    rating: 4.6,
    reviewCount: 128,
    reviews: [
      { rating: 5, text: 'Много практики на Python, домашки объёмные.' },
      { rating: 4, text: 'Лекции в записи, это удобно.' },
      { rating: 5, text: 'Понятно объясняют статистику с нуля.' },
    ],
    bubbles: [
      { placement: 'top', x: 12, width: 212, offset: 10, review: 0, order: 0 },
      { placement: 'bottom', x: -24, width: 186, offset: 2, review: 1, order: 1 },
      { placement: 'bottom', x: 304, width: 232, offset: 22, review: 2, order: 2 },
    ],
  },
  {
    query: 'менеджмент',
    background: 'light-dark(#ffebdd, #3a2316)',
    title: 'Менеджмент',
    faculty: 'Высшая школа бизнеса',
    rating: 4.3,
    reviewCount: 96,
    reviews: [
      { rating: 5, text: 'Разбираем кейсы компаний, теории в меру.' },
      { rating: 4, text: 'Много командных заданий.' },
      { rating: 5, text: 'Экзамен по материалам семинаров.' },
    ],
    bubbles: [
      { placement: 'top', x: -12, width: 196, offset: 22, review: 1, order: 1 },
      { placement: 'top', x: 336, width: 214, offset: 0, review: 0, order: 0 },
      { placement: 'bottom', x: 148, width: 244, offset: 12, review: 2, order: 2 },
    ],
  },
  {
    query: 'право',
    background: 'light-dark(#efebfd, #241e44)',
    title: 'Право для всех',
    faculty: 'Факультет права',
    rating: 4.5,
    reviewCount: 54,
    reviews: [
      { rating: 5, text: 'Понятно про договоры и права потребителя.' },
      { rating: 5, text: 'Тесты после каждой темы, не сложные.' },
      { rating: 4, text: 'Местами много терминов.' },
    ],
    bubbles: [
      { placement: 'top', x: 296, width: 252, offset: 4, review: 0, order: 0 },
      { placement: 'bottom', x: 28, width: 204, offset: 18, review: 1, order: 1 },
    ],
  },
  {
    query: 'литература',
    background: 'light-dark(#fbe3ec, #3b1827)',
    title: 'Литература сегодня: что читать и как писать',
    faculty: 'Факультет гуманитарных наук',
    rating: 4.7,
    reviewCount: 67,
    reviews: [
      { rating: 5, text: 'Читаем современную прозу и обсуждаем.' },
      { rating: 5, text: 'Короткие тексты каждую неделю.' },
      { rating: 4, text: 'Чтения больше, чем кажется.' },
    ],
    bubbles: [
      { placement: 'top', x: 62, width: 228, offset: 0, review: 2, order: 1 },
      { placement: 'top', x: 352, width: 186, offset: 26, review: 0, order: 0 },
      { placement: 'bottom', x: 318, width: 222, offset: 6, review: 1, order: 2 },
    ],
  },
  {
    query: 'преподавание',
    background: 'light-dark(#fbf0d4, #33270f)',
    title: 'Мастерство преподавания в цифровую эпоху',
    faculty: 'Институт образования',
    rating: 4.4,
    reviewCount: 31,
    reviews: [
      { rating: 5, text: 'Пробуем онлайн-инструменты для занятий.' },
      { rating: 5, text: 'В конце проводишь своё занятие.' },
      { rating: 4, text: 'Темп спокойный, можно совмещать.' },
    ],
    bubbles: [
      { placement: 'top', x: -28, width: 218, offset: 14, review: 1, order: 0 },
      { placement: 'bottom', x: 108, width: 198, offset: 0, review: 0, order: 1 },
      { placement: 'bottom', x: 368, width: 190, offset: 20, review: 2, order: 2 },
    ],
  },
];
