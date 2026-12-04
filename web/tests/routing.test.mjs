import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

let server, routes, api, createStaffAuthApi;

before(async () => {
  server = await createServer({
    define: { 'import.meta.env.VITE_CATALOG_MODE': JSON.stringify('api') },
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: 'custom',
  });
  routes = await server.ssrLoadModule('/src/routes.ts');
  api = await server.ssrLoadModule('/src/shared/api/client.ts');
  ({ createStaffAuthApi } = await server.ssrLoadModule('/src/features/auth/staffAuthApi.ts'));
});

after(async () => {
  await server?.close();
});

test('the catalog lives at the root and login has its own route', () => {
  assert.equal(routes.appRoute('/').page, 'catalog');
  assert.equal(routes.appRoute('/catalog').page, 'unknown');
  assert.equal(routes.appRoute('/home').page, 'unknown');
  assert.equal(routes.appRoute('/login').page, 'login');
  assert.equal(routes.appRoute('/moderation').page, 'moderation');
  assert.deepEqual(routes.appRoute('/disciplines/42'), { page: 'discipline', id: '42' });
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

test('moderation access is checked through the protected review endpoint', async (t) => {
  const controller = new AbortController();
  const fetcher = t.mock.fn(async (url, init) => {
    assert.equal(url, '/admin/reviews?status=pending');
    assert.equal(init.method ?? 'GET', 'GET');
    assert.equal(init.credentials, 'include');
    assert.equal(init.signal, controller.signal);
    return Response.json({ items: [] });
  });
  await createStaffAuthApi({ fetcher }).checkModerationAccess(controller.signal);
  assert.equal(fetcher.mock.callCount(), 1);
});

test('the moderation access request preserves authentication and permission errors', async () => {
  for (const status of [401, 403]) {
    const staffAuth = createStaffAuthApi({
      fetcher: async () => new Response(null, { status }),
    });
    await assert.rejects(staffAuth.checkModerationAccess(new AbortController().signal), { status });
  }
});
