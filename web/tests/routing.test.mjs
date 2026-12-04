import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

let server, routes, api;

before(async () => {
  server = await createServer({
    define: { 'import.meta.env.VITE_CATALOG_MODE': JSON.stringify('api') },
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: 'custom',
  });
  routes = await server.ssrLoadModule('/src/routes.ts');
  api = await server.ssrLoadModule('/src/shared/api/client.ts');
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
