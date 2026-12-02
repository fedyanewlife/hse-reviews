import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

let server;
let model;
let items;
let CatalogCard;
let CatalogSortMenu;
let api;
let apiErrors;
let makeDemoRepository;
let resolveCatalogMode;
let filters;

before(async () => {
  server = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: 'custom',
  });
  model = await server.ssrLoadModule('/src/features/catalog/catalogModel.ts');
  filters = model.DEFAULT_CATALOG_FILTERS;
  ({ DEMO_DISCIPLINES: items } = await server.ssrLoadModule(
    '/src/features/catalog/catalogDemo.ts',
  ));
  ({ CatalogCard } = await server.ssrLoadModule('/src/features/catalog/CatalogCard.tsx'));
  ({ CatalogSortMenu } = await server.ssrLoadModule('/src/features/catalog/CatalogSortMenu.tsx'));
  api = await server.ssrLoadModule('/src/features/catalog/catalogApi.ts');
  apiErrors = await server.ssrLoadModule('/src/shared/api/client.ts');
  ({ createDemoCatalogRepository: makeDemoRepository } = await server.ssrLoadModule(
    '/src/features/catalog/catalogDemoRepository.ts',
  ));
  ({ resolveCatalogMode } = await server.ssrLoadModule(
    '/src/features/catalog/catalogRepository.ts',
  ));
});

after(async () => {
  await server?.close();
});

test('default catalog order is alphabetical and pagination has distinct cards', () => {
  const selected = model.selectDisciplines(items, filters);
  assert.deepEqual(
    selected.slice(0, model.PAGE_SIZE).map((item) => item.id),
    [
      'business-informatics',
      'digital-law',
      'data-analysis',
      'literature',
      'education',
      'management',
    ],
  );
  assert.equal(selected.length, 12);
  assert.equal(new Set(selected.map((item) => item.id)).size, 12);
  assert.equal(selected.slice(model.PAGE_SIZE).length, 6);
});

test('the catalog sort button shows the same label for every sort order', () => {
  for (const sort of ['title', 'reviews', 'rating']) {
    const markup = renderToStaticMarkup(
      createElement(CatalogSortMenu, { value: sort, onChange() {} }),
    );
    const trigger = markup.match(
      /<button\b[^>]*aria-label="Сортировка"[^>]*>[\s\S]*?<\/button>/,
    )?.[0];
    assert.match(trigger ?? '', />Сортировка<\/span>/);
    assert.doesNotMatch(trigger, /По алфавиту|Больше отзывов|Рейтинг с учётом числа отзывов/);
  }
});

test('search supports Russian case, multiple words and faculty names or abbreviations', () => {
  assert.deepEqual(
    model
      .selectDisciplines(items, { ...filters, query: '  АНАЛИЗ  данных ' })
      .map((item) => item.id),
    ['data-analysis'],
  );
  assert.equal(model.selectDisciplines(items, { ...filters, query: 'ФКН' }).length, 2);
  assert.deepEqual(
    model.selectDisciplines(items, { ...filters, query: 'факультет права' }).map((item) => item.id),
    ['digital-law', 'law'],
  );
});

test('unknown search returns an empty result and clearing it restores the catalog', () => {
  assert.equal(
    model.selectDisciplines(items, { ...filters, query: 'Квантовая кулинария' }).length,
    0,
  );
  assert.equal(model.selectDisciplines(items, filters).length, items.length);
});

test('sorting does not mutate data and works on a subset', () => {
  const ids = items.map((item) => item.id);
  assert.equal(
    model.selectDisciplines(items, { ...filters, sort: 'reviews' })[0].id,
    'data-analysis',
  );
  assert.equal(model.selectDisciplines(items, { ...filters, sort: 'rating' })[0].id, 'ux-design');
  const subset = items.filter((item) => ['law', 'ux-design'].includes(item.id));
  assert.deepEqual(
    model.selectDisciplines(subset, { ...filters, sort: 'rating' }).map((item) => item.id),
    ['ux-design', 'law'],
  );
  assert.deepEqual(
    items.map((item) => item.id),
    ids,
  );
});

test('rating sort uses the full catalog average and review counts while cards show the raw average', () => {
  const [base] = items;
  const catalog = [
    { ...base, id: 'one', title: 'Курс с одной оценкой', rating: 5, reviewCount: 1 },
    { ...base, id: 'many', title: 'Курс с тридцатью оценками', rating: 4.7, reviewCount: 30 },
    { ...base, id: 'prior', title: 'Майнор для общей статистики', rating: 3.4, reviewCount: 20 },
    { ...base, id: 'unrated', title: 'Курс без оценок', rating: null, reviewCount: 0 },
  ];
  const sorted = model.selectDisciplines(catalog, { ...filters, query: 'курс', sort: 'rating' });
  assert.deepEqual(
    sorted.map(({ id }) => id),
    ['many', 'one', 'unrated'],
  );
  const html = renderToStaticMarkup(createElement(CatalogCard, { item: sorted[0] }));
  assert.match(html, /aria-label="Рейтинг 4,7 из 5"[^>]*>.*<\/svg>4,7<\/span>/);
});

test('Russian result and review counts use the correct forms', () => {
  assert.deepEqual([0, 1, 2, 5, 11, 21, 22].map(model.minorCount), [
    '0 майноров',
    '1 майнор',
    '2 майнора',
    '5 майноров',
    '11 майноров',
    '21 майнор',
    '22 майнора',
  ]);
  assert.equal(model.reviewCount(84), '84 отзыва');
  assert.equal(model.reviewCount(11), '11 отзывов');
});

test('cards link to the discipline and show the full faculty name and review count', () => {
  const html = renderToStaticMarkup(createElement(CatalogCard, { item: items[0] }));
  assert.match(html, /href="\/disciplines\/data-analysis"/);
  assert.match(html, /Интеллектуальный анализ данных/);
  assert.match(html, />Факультет компьютерных наук<\/span>/);
  assert.doesNotMatch(html, /<button\b/);
  assert.match(html, /128 отзывов/);
});

const minorDto = {
  id: 42,
  name: 'Анализ данных',
  faculty: 'Факультет компьютерных наук',
  faculty_label: 'ФКН',
  rating: 4.6,
  review_count: 128,
  review_preview: { rating: 5, text: 'Много практики.' },
};
const reviewInput = {
  disciplineId: '42',
  ratings: { difficulty: 3, workload: 4, interest: 5, usefulness: 5, recommendation: 5 },
  experience: 'Полезный курс',
  advice: 'Выбирайте по интересам',
};
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

test('production defaults to api and development defaults to demo', () => {
  assert.equal(resolveCatalogMode(undefined, false), 'api');
  assert.equal(resolveCatalogMode(undefined, true), 'demo');
  assert.equal(resolveCatalogMode('demo', false), 'demo');
  assert.equal(resolveCatalogMode('api', true), 'api');
  assert.throws(() => resolveCatalogMode('typo', true));
});

test('API adapts the documented minor DTO and passes cookie credentials and cancellation', async () => {
  const controller = new AbortController();
  const repository = api.createApiCatalogRepository({
    baseUrl: '/api/',
    fetcher: async (url, init) => {
      assert.equal(url, '/api/minors');
      assert.equal(init.credentials, 'include');
      assert.equal(init.signal, controller.signal);
      assert.equal(init.cache, 'no-store');
      return json({ items: [{ ...minorDto, direction: 'legacy-direction' }] });
    },
  });
  assert.deepEqual(await repository.listDisciplines(controller.signal), [
    {
      id: '42',
      title: 'Анализ данных',
      faculty: minorDto.faculty,
      facultyLabel: 'ФКН',
      rating: 4.6,
      reviewCount: 128,
      reviews: [minorDto.review_preview],
    },
  ]);
});

test('the short Go response renders a plain card linking to its minor without a review preview', async () => {
  const repository = api.createApiCatalogRepository({
    fetcher: async (url) => {
      assert.equal(url, '/minors');
      return json({ items: [{ id: 42, name: 'Анализ', hse_url: 'https://www.hse.ru/' }] });
    },
  });
  const [item] = await repository.listDisciplines();
  assert.deepEqual(item, {
    id: '42',
    title: 'Анализ',
    faculty: '',
    facultyLabel: undefined,
    rating: null,
    reviewCount: null,
    reviews: [],
  });

  const html = renderToStaticMarkup(createElement(CatalogCard, { item }));
  assert.match(html, /href="\/disciplines\/42">Анализ<\/a>/);
  assert.match(html, /aria-label="Пока нет оценок"[^>]*>.*<\/svg>—<\/span>/);
  assert.match(html, /aria-label="0 отзывов о майноре «Анализ»"[^>]*>.*<\/svg>0<\/span>/);
});

test('catalog ratings and counts use published reviews where summary fields are missing', async () => {
  const { signal } = new AbortController();
  const requests = [];
  const review = {
    id: 100,
    difficulty_rating: 3,
    workload_rating: 4,
    interest_rating: 5,
    usefulness_rating: 4,
    recommendation_rating: 5,
  };
  const repository = api.createApiCatalogRepository({
    fetcher: async (url, init) => {
      requests.push(url);
      assert.equal(init.signal, signal);
      if (url === '/minors') {
        return json({
          items: [
            { id: 41, name: 'Теория', rating: 4.7, review_count: 3 },
            { id: 42, name: 'Анализ' },
            { id: 43, name: 'Практика', review_count: 0 },
            { id: 44, name: 'История' },
            { id: 45, name: 'Математика', review_count: 1 },
          ],
        });
      }
      if (url === '/minors/42/reviews')
        return json({ items: [review, { ...review, id: 101, recommendation_rating: 4 }] });
      if (url === '/minors/45/reviews')
        return json({ items: [{ ...review, id: 102, recommendation_rating: 3 }] });
      assert.equal(url, '/minors/44/reviews');
      return json({ items: [] });
    },
  });
  const catalog = await repository.listDisciplines(signal);
  const resolved = await model.loadCatalogRatings(catalog, repository.getDisciplineReviews, signal);
  assert.deepEqual(
    resolved.map(({ rating, reviewCount }) => [rating, reviewCount]),
    [
      [4.7, 3],
      [4.5, 2],
      [null, 0],
      [null, 0],
      [3, 1],
    ],
  );
  assert.equal(
    resolved.reduce((total, item) => total + item.reviewCount, 0),
    6,
  );
  assert.deepEqual(requests, [
    '/minors',
    '/minors/42/reviews',
    '/minors/44/reviews',
    '/minors/45/reviews',
  ]);
});

test('API errors do not fall back to demo and a non-JSON 401 is recognized', async () => {
  const unauthorized = api.createApiCatalogRepository({
    fetcher: async () => new Response('authentication required', { status: 401 }),
  });
  await assert.rejects(unauthorized.listDisciplines(), (error) => apiErrors.isUnauthorized(error));
  const failed = api.createApiCatalogRepository({
    fetcher: async () => json({ error: 'Ошибка сервиса' }, 500),
  });
  await assert.rejects(
    failed.listDisciplines(),
    (error) => error.status === 500 && error.message === 'Ошибка сервиса',
  );
});

test('review POST matches the existing Go request body and confirms moderation status', async () => {
  const repository = api.createApiCatalogRepository({
    fetcher: async (url, init) => {
      assert.equal(url, '/reviews');
      assert.equal(init.method, 'POST');
      assert.equal(init.headers.get('Content-Type'), 'application/json');
      assert.deepEqual(JSON.parse(init.body), {
        minor_id: 42,
        completion_year: null,
        difficulty_rating: 3,
        workload_rating: 4,
        interest_rating: 5,
        usefulness_rating: 5,
        recommendation_rating: 5,
        experience_text: 'Полезный курс',
        selection_advice: 'Выбирайте по интересам',
      });
      return json({ id: 100, status: 'pending' }, 201);
    },
  });
  assert.equal(await repository.createReview(reviewInput), 'pending');
  const conflict = api.createApiCatalogRepository({
    fetcher: async () => json({ error: 'У вас уже есть отзыв на проверке' }, 409),
  });
  await assert.rejects(
    conflict.createReview(reviewInput),
    (error) => error.status === 409 && error.message.includes('на проверке'),
  );
});

test('published review excerpts adapt nullable texts', async () => {
  const dto = {
    id: 100,
    minor_id: 42,
    difficulty_rating: 3,
    workload_rating: 4,
    interest_rating: 5,
    usefulness_rating: 5,
    recommendation_rating: 5,
    experience_text: null,
    selection_advice: 'Совет',
    status: 'pending',
  };
  const repository = api.createApiCatalogRepository({
    fetcher: async () => json({ items: [dto] }),
  });
  assert.deepEqual(await repository.listReviews('42'), [{ rating: 5, text: 'Совет' }]);
});

test('unrated disciplines stay visible in the catalog', () => {
  const empty = api.decodeDiscipline({
    ...minorDto,
    rating: null,
    review_count: 0,
    review_preview: null,
  });
  assert.equal(model.selectDisciplines([empty], filters).length, 1);
  const html = renderToStaticMarkup(createElement(CatalogCard, { item: empty }));
  assert.match(html, /Пока нет оценок/);
  assert.match(html, /0 отзывов/);
});

test('demo review submission writes only its marker and handles unavailable storage', async () => {
  const data = new Map();
  const storage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
  const repository = makeDemoRepository(storage);
  assert.equal(await repository.createReview(reviewInput), 'local');
  assert.equal(data.get('otz-catalog-demo-reviews'), 'true');
  await assert.rejects(
    makeDemoRepository(storage).createReview({ ...reviewInput, disciplineId: '77' }),
    { status: 409 },
  );
  assert.deepEqual([...data.keys()], ['otz-catalog-demo-reviews']);
  const blocked = makeDemoRepository({
    getItem: () => null,
    setItem: () => {
      throw new Error('quota');
    },
  });
  await assert.rejects(blocked.createReview(reviewInput), apiErrors.CatalogStorageError);
});

test('existing demo reviews are reduced to a submission marker without resetting the limit', async () => {
  const key = 'otz-catalog-demo-reviews';
  const data = new Map([[key, JSON.stringify([{ ...reviewInput, id: 'old', status: 'local' }])]]);
  const repository = makeDemoRepository({
    getItem: (name) => data.get(name) ?? null,
    setItem: (name, value) => data.set(name, value),
  });
  assert.equal(data.get(key), 'true');
  await assert.rejects(repository.createReview(reviewInput), { status: 409 });
});
