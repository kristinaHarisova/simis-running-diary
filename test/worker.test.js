import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.js';

function setup() {
  const objects = new Map();
  const env = {
    DIARY_PASSWORD: 'a sufficiently long password',
    SESSION_SECRET: 'a long randomly generated session secret for testing',
    LOGIN_LIMIT: { limit: async () => ({ success: true }) },
    ASSETS: { fetch: async request => new Response(new URL(request.url).pathname === '/lock.html' ? 'LOCKED' : 'PRIVATE') },
    POSTCARDS: {
      async put(key, value) { objects.set(key, { value, uploaded: new Date() }); },
      async get(key) {
        const object = objects.get(key);
        return object ? { body: object.value } : null;
      },
      async delete(key) { objects.delete(key); },
      async list({ prefix }) {
        return { objects: [...objects].filter(([key]) => key.startsWith(prefix)).map(([key, object]) => ({ key, uploaded: object.uploaded })), truncated: false };
      }
    }
  };
  const call = (path, options = {}) => worker.fetch(new Request('https://diary.example' + path, options), env);
  return { env, call };
}

async function login(call, password = 'a sufficiently long password') {
  return call('/api/login', {
    method: 'POST',
    headers: { Origin: 'https://diary.example', 'Content-Type': 'application/json' },
    body: JSON.stringify({ password })
  });
}

function image() {
  const bytes = new Uint8Array(24);
  bytes.set([137, 80, 78, 71, 13, 10, 26, 10]);
  bytes.set(new TextEncoder().encode('IHDR'), 12);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, 1080);
  view.setUint32(20, 1920);
  return bytes;
}

test('locks assets and private API, rejects bad passwords and enforces login limits', async () => {
  const { call, env } = setup();
  assert.equal(await (await call('/')).text(), 'LOCKED');
  assert.equal(await (await call('/static/simi.jpeg')).text(), 'LOCKED');
  assert.equal((await call('/api/postcards?stop=0')).status, 401);
  assert.equal((await login(call, 'wrong password')).status, 401);
  assert.equal((await call('/api/login', { method: 'POST', body: '{}' })).status, 403);
  env.LOGIN_LIMIT.limit = async () => ({ success: false });
  assert.equal((await login(call)).status, 429);
});

test('accepts an eight-character password but rejects a shorter configured password', async () => {
  const { call, env } = setup();
  env.DIARY_PASSWORD = '12345678';
  assert.equal((await login(call, '12345678')).status, 204);
  env.DIARY_PASSWORD = '1234567';
  assert.equal((await login(call, '1234567')).status, 503);
});

test('saves, lists, reads and deletes private postcards per stop', async () => {
  const { call } = setup();
  const signedIn = await login(call);
  assert.equal(signedIn.status, 204);
  const cookie = signedIn.headers.get('set-cookie').split(';')[0];
  assert.match(signedIn.headers.get('set-cookie'), /HttpOnly; Secure; SameSite=Strict/);
  assert.equal(await (await call('/', { headers: { Cookie: cookie } })).text(), 'PRIVATE');
  const headers = { Cookie: cookie, Origin: 'https://diary.example', 'Content-Type': 'image/png' };
  const saved = await call('/api/postcards?stop=3', { method: 'POST', headers, body: image() });
  assert.equal(saved.status, 201);
  const { id } = await saved.json();
  const list = await (await call('/api/postcards?stop=3', { headers: { Cookie: cookie } })).json();
  assert.equal(list.length, 1);
  assert.equal(list[0].id, id);
  assert.deepEqual(await (await call('/api/postcards?stop=4', { headers: { Cookie: cookie } })).json(), []);
  const url = `/api/postcards/3/${id}`;
  assert.equal((await call(url)).status, 401);
  assert.deepEqual(new Uint8Array(await (await call(url, { headers: { Cookie: cookie } })).arrayBuffer()), image());
  assert.equal((await call(url, { method: 'DELETE', headers: { Cookie: cookie } })).status, 403);
  assert.equal((await call(url, { method: 'DELETE', headers })).status, 204);
  assert.equal((await call(url, { headers: { Cookie: cookie } })).status, 404);
});

test('rejects invalid images, invalid stops, oversized uploads, and tampered sessions', async () => {
  const { call } = setup();
  const cookie = (await login(call)).headers.get('set-cookie').split(';')[0];
  const headers = { Cookie: cookie, Origin: 'https://diary.example', 'Content-Type': 'image/png' };
  assert.equal((await call('/api/postcards?stop=15', { method: 'POST', headers, body: image() })).status, 400);
  assert.equal((await call('/api/postcards?stop=0', { method: 'POST', headers, body: new Uint8Array(24) })).status, 400);
  assert.equal((await call('/api/postcards?stop=0', { method: 'POST', headers, body: new Uint8Array(10 * 1024 * 1024 + 1) })).status, 413);
  assert.equal((await call('/api/postcards?stop=0', { headers: { Cookie: cookie + 'x' } })).status, 401);
});
