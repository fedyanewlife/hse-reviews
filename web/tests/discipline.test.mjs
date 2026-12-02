import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

let server, model, api, demoRepository, ReviewCard, Ratings;
before(async () => {
  server = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: 'custom',
  });
  model = await server.ssrLoadModule('/src/features/discipline/disciplineModel.ts');
  api = await server.ssrLoadModule('/src/features/catalog/catalogApi.ts');
  const { createDemoCatalogRepository } = await server.ssrLoadModule(
    '/src/features/catalog/catalogDemoRepository.ts',
  );
  demoRepository = createDemoCatalogRepository({ getItem: () => null, setItem() {} });
  ({ DisciplineReviewCard: ReviewCard } = await server.ssrLoadModule(
    '/src/features/discipline/DisciplineReviewCard.tsx',
  ));
  ({ DisciplineRatings: Ratings } = await server.ssrLoadModule(
    '/src/features/discipline/DisciplineRatings.tsx',
  ));
});
after(async () => {
  await server?.close();
});

function review(id, recommendation, status, createdAt = null) {
  return {
    id,
    disciplineId: '42',
    completionStatus: status,
    completionYear: status === 'completed' ? 2026 : null,
    ratings: { difficulty: 3, workload: 4, interest: 5, usefulness: 4, recommendation },
    experience: '',
    advice: '',
    createdAt,
  };
}
const records = [
  review('1', 5, 'completed', '2026-10-01T00:00:00Z'),
  review('2', 3, 'earlier'),
  review('3', 4, 'studying'),
  review('4', 1, 'unknown'),
];

test('rating colors reverse for difficulty and workload', () => {
  const levels = [1, 2, 3, 4, 5];
  const colors = levels.map((level) => `var(--review-rating-${level})`);
  for (const criterion of ['interest', 'usefulness']) {
    assert.deepEqual(
      levels.map((level) => model.reviewRatingColor(criterion, level)),
      colors,
    );
  }
  for (const criterion of ['difficulty', 'workload']) {
    assert.deepEqual(
      levels.map((level) => model.reviewRatingColor(criterion, level)),
      [...colors].reverse(),
    );
  }
});

test('each average fills a single bar with the color for its value', () => {
  const html = renderToStaticMarkup(
    createElement(Ratings, {
      averages: { difficulty: 1, workload: 5, interest: 2.5, usefulness: null, recommendation: 4 },
    }),
  );
  const fills = Array.from(
    html.matchAll(/<span[^>]*style="width:([^;]+);background-color:([^"]+)"/g),
    ([, width, color]) => [width, color],
  );
  assert.deepEqual(fills, [
    ['20%', 'var(--review-rating-5)'],
    ['100%', 'var(--review-rating-1)'],
    ['50%', 'color-mix(in oklab, var(--review-rating-2), var(--review-rating-3) 50%)'],
  ]);
});

test('summary computes recommendation averages and distribution', () => {
  const summary = model.reviewSummary(records);
  assert.equal(summary.count, 4);
  assert.equal(summary.averages.recommendation, 3.25);
  assert.equal(summary.recommendedPercent, 50);
  assert.deepEqual(
    summary.distribution.map((value) => value.count),
    [1, 1, 1, 0, 1],
  );
  const empty = model.reviewSummary([]);
  assert.equal(empty.averages.recommendation, null);
  assert.equal(empty.recommendedPercent, null);
});

test('year labels preserve the distinction between earlier, ongoing and unknown', () => {
  assert.equal(model.completionLabel(records[0]), 'Пройден в 2025/26');
  assert.equal(model.completionLabel(records[1]), 'Пройден раньше');
  assert.equal(model.completionLabel(records[2]), 'Сейчас на курсе');
  assert.equal(model.completionLabel(records[3]), 'Год прохождения не указан');
});

test('sorting reviews does not modify the source data', () => {
  const source = records.map((value) => ({ ...value }));
  assert.deepEqual(
    model.sortReviews(source, 'highest').map((value) => value.id),
    ['1', '3', '2', '4'],
  );
  assert.deepEqual(
    model.sortReviews(source, 'lowest').map((value) => value.id),
    ['4', '2', '3', '1'],
  );
  assert.deepEqual(
    source.map((value) => value.id),
    ['1', '2', '3', '4'],
  );
  const dates = [
    review('a', 5, 'unknown', '2026-10-01T01:00:00+03:00'),
    review('b', 5, 'unknown', '2026-09-30T23:00:00Z'),
  ];
  assert.equal(model.sortReviews(dates, 'newest')[0].id, 'b');
});

const dto = {
  id: 7,
  completion_year: null,
  difficulty_rating: 3,
  workload_rating: 4,
  interest_rating: 5,
  usefulness_rating: 5,
  recommendation_rating: 4,
  experience_text: null,
  selection_advice: 'Повторить основы',
  created_at: '2026-10-01T00:00:00Z',
};
test('published review DTO preserves five ratings, dates and nullable completion metadata', () => {
  const decoded = api.decodePublishedReview(dto, '42');
  assert.equal(decoded.completionStatus, 'unknown');
  assert.equal(decoded.completionYear, null);
  assert.equal(decoded.experience, '');
  assert.equal(decoded.advice, dto.selection_advice);
  assert.equal(decoded.ratings.recommendation, 4);
  assert.equal(
    api.decodePublishedReview({ ...dto, completion_year: 2026 }, '42').completionStatus,
    'completed',
  );
  assert.equal(
    api.decodePublishedReview({ ...dto, completion_status: 'studying' }, '42').completionStatus,
    'studying',
  );
  for (const change of [
    { difficulty_rating: 3.5 },
    { completion_status: 'invented' },
    { completion_year: 2026.5 },
    { created_at: 'invalid' },
  ])
    assert.throws(() => api.decodePublishedReview({ ...dto, ...change }, '42'));
});

test('published reviews require all five ratings', () => {
  for (const field of [
    'difficulty_rating',
    'workload_rating',
    'interest_rating',
    'usefulness_rating',
    'recommendation_rating',
  ]) {
    for (const missing of [undefined, null]) {
      assert.throws(() => api.decodePublishedReview({ ...dto, [field]: missing }, '42'));
    }
  }
});

test('detail reviews use the existing endpoint with credentials and cancellation', async () => {
  const controller = new AbortController();
  const repository = api.createApiCatalogRepository({
    fetcher: async (url, init) => {
      assert.equal(url, '/minors/42/reviews');
      assert.equal(init.credentials, 'include');
      assert.equal(init.signal, controller.signal);
      return new Response(JSON.stringify({ items: [dto] }), { status: 200 });
    },
  });
  const { items } = await repository.getDisciplineReviews('42', controller.signal);
  assert.equal(items[0].advice, dto.selection_advice);
});

test('the review feed returns all published reviews when the response includes summary and themes', async () => {
  const items = [dto, { ...dto, id: 8 }, { ...dto, id: 9 }];
  const repository = api.createApiCatalogRepository({
    fetcher: async () =>
      new Response(
        JSON.stringify({
          items,
          summary: '  Практические задания помогают разобраться в материале.  ',
          themes: [{ id: 'practice', label: 'Практика', review_ids: [7, 8] }],
        }),
        { status: 200 },
      ),
  });
  const feed = await repository.getDisciplineReviews('42');
  assert.deepEqual(Object.keys(feed), ['items']);
  assert.deepEqual(
    feed.items.map((item) => item.id),
    ['7', '8', '9'],
  );
});

test('demo catalog ratings and counts agree with the detail review dataset for every discipline', async () => {
  const items = await demoRepository.listDisciplines();
  for (const item of items) {
    const { items: reviews } = await demoRepository.getDisciplineReviews(item.id);
    const summary = model.reviewSummary(reviews);
    assert.equal(item.reviewCount, summary.count);
    assert.equal(item.rating, summary.averages.recommendation);
    assert.equal(new Set(reviews.map((value) => value.id)).size, reviews.length);
  }
  assert.deepEqual(await demoRepository.getDisciplineReviews('missing'), { items: [] });
});

test('review card shows criteria, experience and advice without exposing the publication date', () => {
  const html = renderToStaticMarkup(
    createElement(ReviewCard, {
      review: {
        ...records[0],
        experience: 'Много практических заданий',
        advice: 'Проверить расписание',
      },
    }),
  );
  for (const label of [
    'Сложность',
    'Нагрузка',
    'Интерес',
    'Польза',
    'Много практических заданий',
    'Что бы вы хотели знать перед выбором, но не знали?',
    'Проверить расписание',
    'Рекомендация: 5 из 5',
    'Рекомендует',
    'Пройден в 2025/26',
  ])
    assert.ok(html.includes(label));
  assert.match(html, /data-has-text="true"/);
  assert.equal((html.match(/<svg\b/g) ?? []).length, 5);
  assert.equal((html.match(/data-filled=""/g) ?? []).length, 16);
  assert.doesNotMatch(html, /<time\b|отзыв от/iu);
});

test('review cards support either text or assessments alone', () => {
  for (const [experience, advice] of [
    ['Текст впечатлений', ''],
    ['', 'Совет автора'],
    ['', ''],
    [' ', '\n'],
  ]) {
    const html = renderToStaticMarkup(
      createElement(ReviewCard, { review: { ...records[0], experience, advice } }),
    );
    assert.ok(html.includes(`data-has-text="${Boolean(experience.trim() || advice.trim())}"`));
    assert.equal(html.includes('Текст впечатлений'), Boolean(experience.trim()));
    assert.equal(
      html.includes('Что бы вы хотели знать перед выбором, но не знали?'),
      Boolean(advice.trim()),
    );
    assert.equal(html.includes('Совет автора'), Boolean(advice.trim()));
    assert.doesNotMatch(html, /Отзыв без комментария/);
  }
});
