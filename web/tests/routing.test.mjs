import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

let server, routes, api, createStaffAuthApi, createModerationApi;

before(async () => {
  server = await createServer({
    define: { 'import.meta.env.VITE_CATALOG_MODE': JSON.stringify('api') },
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: 'custom',
  });
  routes = await server.ssrLoadModule('/src/routes.ts');
  api = await server.ssrLoadModule('/src/shared/api/client.ts');
  ({ createStaffAuthApi } = await server.ssrLoadModule('/src/features/auth/staffAuthApi.ts'));
  ({ createModerationApi } = await server.ssrLoadModule(
    '/src/features/moderation/moderationApi.ts',
  ));
});

after(async () => {
  await server?.close();
});

test('the catalog lives at the root and login has its own route', () => {
  assert.equal(routes.appRoute('/').page, 'catalog');
  assert.equal(routes.appRoute('/catalog').page, 'unknown');
  assert.equal(routes.appRoute('/home').page, 'unknown');
  assert.equal(routes.appRoute('/login').page, 'login');
  assert.deepEqual(routes.appRoute('/disciplines/42'), { page: 'discipline', id: '42' });
});

test('the admin page is a frontend route and the review endpoints use the backend proxy', () => {
  assert.equal(routes.MODERATION_PATH, '/admin');
  assert.equal(routes.appRoute('/admin').page, 'moderation');
  assert.equal(routes.appRoute('/moderation').page, 'unknown');

  const contexts = Object.keys(server.config.server.proxy ?? {});
  const isProxied = (url) =>
    contexts.some((context) =>
      context.startsWith('^') ? new RegExp(context).test(url) : url.startsWith(context),
    );

  assert.equal(isProxied('/admin'), false);
  assert.equal(isProxied('/admin/'), false);
  assert.equal(isProxied('/admin/reviews?status=pending'), true);
  assert.equal(isProxied('/admin/reviews/8'), true);
});

test('only application pages without a hash use client-side link navigation', () => {
  const current = new URL('http://localhost:5173/admin');
  assert.equal(routes.appLinkTarget('/', current)?.pathname, '/');
  assert.equal(routes.appLinkTarget('/admin', current)?.pathname, '/admin');
  assert.equal(routes.appLinkTarget('/review/new?minor=42', current)?.search, '?minor=42');

  for (const href of ['#main-content', '/auth/login', '/admin/reviews', 'https://example.com/']) {
    assert.equal(routes.appLinkTarget(href, current), null);
  }
});

test('a protected catalog request with no session redirects directly to login', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 401 }));
  const replace = t.mock.fn();
  const previousWindow = globalThis.window;
  globalThis.window = { location: { replace } };
  t.after(() => {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  });

  const { catalogRepository } = await server.ssrLoadModule(
    '/src/features/catalog/catalogRepository.ts',
  );
  await assert.rejects(catalogRepository.listDisciplines(), { status: 401 });
  assert.deepEqual(
    replace.mock.calls.map(({ arguments: args }) => args),
    [['/login']],
  );
});

test('other API errors and aborted requests do not start a login redirect', async (t) => {
  const onUnauthorized = t.mock.fn();
  const forbidden = api.createJsonClient({
    fetcher: async () => new Response(null, { status: 403 }),
    onUnauthorized,
  });
  await assert.rejects(forbidden('/minors'), { status: 403 });
  const unauthorized = api.createJsonClient({
    fetcher: async () => new Response(null, { status: 401 }),
    onUnauthorized,
  });
  await assert.rejects(unauthorized('/minors', { signal: AbortSignal.abort() }), { status: 401 });
  assert.equal(onUnauthorized.mock.callCount(), 0);
});

test('staff login posts credentials and accepts a cookie-only success response', async (t) => {
  const fetcher = t.mock.fn(async (url, init) => {
    assert.equal(url, '/auth/login');
    assert.equal(init.method, 'POST');
    assert.equal(init.credentials, 'include');
    assert.equal(init.headers.get('Content-Type'), 'application/json');
    assert.deepEqual(JSON.parse(init.body), { username: 'test-admin', password: 'test-password' });
    return new Response(null, { status: 204 });
  });
  await createStaffAuthApi({ fetcher }).login('test-admin', 'test-password');
  assert.equal(fetcher.mock.callCount(), 1);
});

test('staff login exposes a 401 without triggering the protected-page redirect', async () => {
  const staffAuth = createStaffAuthApi({
    fetcher: async () => new Response(null, { status: 401 }),
  });
  await assert.rejects(staffAuth.login('test-admin', 'incorrect-password'), { status: 401 });
});

test('moderation loads and decodes each status through the protected review endpoint', async (t) => {
  const controller = new AbortController();
  for (const status of ['pending', 'published', 'rejected']) {
    const fetcher = t.mock.fn(async (url, init) => {
      assert.equal(url, `/admin/reviews?status=${status}`);
      assert.equal(init.method ?? 'GET', 'GET');
      assert.equal(init.credentials, 'include');
      assert.equal(init.signal, controller.signal);
      return Response.json({
        items: [
          {
            id: 8,
            minor_id: 42,
            completion_year: 2026,
            difficulty_rating: 3,
            workload_rating: 4,
            interest_rating: 5,
            usefulness_rating: 4,
            recommendation_rating: 5,
            experience_text: 'Полезный майнор',
            selection_advice: null,
            created_at: '2026-12-01T10:00:00Z',
          },
        ],
      });
    });
    const [item] = await createModerationApi({ fetcher }).list(status, controller.signal);
    assert.equal(fetcher.mock.callCount(), 1);
    assert.deepEqual(item, {
      id: '8',
      disciplineId: '42',
      status,
      completionYear: 2026,
      completionStatus: 'completed',
      ratings: { difficulty: 3, workload: 4, interest: 5, usefulness: 4, recommendation: 5 },
      experience: 'Полезный майнор',
      advice: '',
      createdAt: '2026-12-01T10:00:00Z',
    });
  }
});

test('moderation distinguishes an empty list from an unknown response format', async () => {
  const signal = new AbortController().signal;
  const empty = createModerationApi({ fetcher: async () => Response.json({ items: [] }) });
  const invalid = createModerationApi({ fetcher: async () => Response.json({}) });
  assert.deepEqual(await empty.list('pending', signal), []);
  await assert.rejects(invalid.list('pending', signal), api.ApiContractError);
});

test('admin access sends unauthenticated users to login and forbidden users to the catalog', async () => {
  const { moderationAccessRedirect } = await server.ssrLoadModule(
    '/src/features/moderation/moderationAccess.ts',
  );
  for (const [status, target] of [
    [401, '/login'],
    [403, '/'],
    [500, null],
  ]) {
    const moderation = createModerationApi({
      fetcher: async () => new Response(null, { status }),
    });
    await assert.rejects(moderation.list('pending', new AbortController().signal), (error) => {
      assert.equal(error.status, status);
      assert.equal(moderationAccessRedirect(error), target);
      return true;
    });
  }
});

test('the moderation link requires a successful request to the admin endpoint', async () => {
  const signal = new AbortController().signal;
  const admin = createModerationApi({
    fetcher: async (url, init) => {
      assert.equal(url, '/admin/reviews?status=pending');
      assert.equal(init.credentials, 'include');
      assert.equal(init.signal, signal);
      return Response.json({ items: [] });
    },
  });
  assert.equal(await admin.canAccess(signal), true);

  for (const status of [401, 403, 500]) {
    const denied = createModerationApi({
      fetcher: async () => new Response(null, { status }),
    });
    assert.equal(await denied.canAccess(signal), false);
  }
});

test('moderation sends the selected decision as a PATCH to the review', async (t) => {
  for (const [status, response] of [
    ['published', new Response(null, { status: 204 })],
    ['rejected', Response.json({ id: 8, status: 'rejected' })],
  ]) {
    const fetcher = t.mock.fn(async (url, init) => {
      assert.equal(url, '/admin/reviews/8');
      assert.equal(init.method, 'PATCH');
      assert.equal(init.credentials, 'include');
      assert.equal(init.headers.get('Content-Type'), 'application/json');
      assert.deepEqual(JSON.parse(init.body), { status });
      return response;
    });
    await createModerationApi({ fetcher }).updateStatus('8', status);
    assert.equal(fetcher.mock.callCount(), 1);
  }
});

test('moderation does not treat a failed PATCH as a saved decision', async () => {
  const moderation = createModerationApi({
    fetcher: async () => Response.json({ error: 'Отзыв уже обработан' }, { status: 409 }),
  });
  await assert.rejects(moderation.updateStatus('8', 'published'), {
    status: 409,
    message: 'Отзыв уже обработан',
  });
});
