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
      async put(key, value, options = {}) { objects.set(key, { value, uploaded: new Date(), httpMetadata: options.httpMetadata }); },
      async get(key) {
        const object = objects.get(key);
        return object ? { body: object.value, httpMetadata: object.httpMetadata, text: async () => String(object.value) } : null;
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
  assert.equal((await call(`/api/editable-postcards/3/${id}`, { headers: { Cookie: cookie } })).status, 404);
  assert.equal((await call(url, { method: 'DELETE', headers: { Cookie: cookie } })).status, 403);
  assert.equal((await call(url, { method: 'DELETE', headers })).status, 204);
  assert.equal((await call(url, { headers: { Cookie: cookie } })).status, 404);
});

test('stores editable postcard data and its source photo alongside the finished PNG', async () => {
  const { call } = setup();
  const cookie = (await login(call)).headers.get('set-cookie').split(';')[0];
  const headers = { Cookie: cookie, Origin: 'https://diary.example' };
  const details = { city: 'Luxor', date: 'dnes', pace: '5:00', message: 'Ahoj', cropX: 15, cropY: 75, cropZoom: 2 };
  const form = new FormData();
  form.append('details', JSON.stringify(details));
  form.append('photo', new Blob(['original photo'], { type: 'image/jpeg' }), 'photo.jpg');
  form.append('png', new Blob([image()], { type: 'image/png' }), 'postcard.png');
  assert.equal((await call('/api/editable-postcards?stop=0', { method: 'POST', body: form })).status, 401);
  const saved = await call('/api/editable-postcards?stop=0', { method: 'POST', headers, body: form });
  assert.equal(saved.status, 201);
  const { id } = await saved.json();
  const base = `/api/editable-postcards/0/${id}`;
  assert.deepEqual(await (await call(base, { headers })).json(), details);
  const photo = await call(`${base}/photo`, { headers });
  assert.equal(photo.headers.get('content-type'), 'image/jpeg');
  assert.equal(await photo.text(), 'original photo');
  assert.deepEqual(new Uint8Array(await (await call(`/api/postcards/0/${id}`, { headers })).arrayBuffer()), image());
  assert.equal((await call(base)).status, 401);
  assert.equal((await (await call('/api/postcards?stop=0', { headers })).json())[0].id, id);
});

test('stores and restores a video source with the editable postcard', async () => {
  const { call } = setup();
  const cookie = (await login(call)).headers.get('set-cookie').split(';')[0];
  const headers = { Cookie: cookie, Origin: 'https://diary.example' };
  const form = new FormData();
  form.append('details', JSON.stringify({ city: 'Luxor', date: '', pace: '', message: '', cropX: 50, cropY: 50, cropZoom: 1 }));
  form.append('photo', new Blob(['original video'], { type: 'video/mp4' }), 'video.mp4');
  form.append('png', new Blob([image()], { type: 'image/png' }), 'postcard.png');
  const saved = await call('/api/editable-postcards?stop=0', { method: 'POST', headers, body: form });
  assert.equal(saved.status, 201);
  const { id } = await saved.json();
  const video = await call(`/api/editable-postcards/0/${id}/photo`, { headers });
  assert.equal(video.headers.get('content-type'), 'video/mp4');
  assert.equal(await video.text(), 'original video');
  assert.equal((await call(`/api/editable-postcards/0/${id}/photo`)).status, 401);
});

test('rejects unsupported and oversized video sources', async () => {
  const { call } = setup();
  const cookie = (await login(call)).headers.get('set-cookie').split(';')[0];
  const headers = { Cookie: cookie, Origin: 'https://diary.example' };
  const form = new FormData();
  form.append('details', JSON.stringify({ city: 'Luxor', date: '', pace: '', message: '', cropX: 50, cropY: 50, cropZoom: 1 }));
  form.append('png', new Blob([image()], { type: 'image/png' }), 'postcard.png');
  form.set('photo', new Blob(['video'], { type: 'video/unsupported' }), 'video');
  assert.equal((await call('/api/editable-postcards?stop=0', { method: 'POST', headers, body: form })).status, 400);
  form.set('photo', new Blob([new Uint8Array(10 * 1024 * 1024 + 1)], { type: 'video/mp4' }), 'video.mp4');
  assert.equal((await call('/api/editable-postcards?stop=0', { method: 'POST', headers, body: form })).status, 413);
  assert.deepEqual(await (await call('/api/postcards?stop=0', { headers })).json(), []);
});

test('rejects invalid editable data without creating a postcard', async () => {
  const { call } = setup();
  const cookie = (await login(call)).headers.get('set-cookie').split(';')[0];
  const headers = { Cookie: cookie, Origin: 'https://diary.example' };
  const form = new FormData();
  form.append('details', JSON.stringify({ city: 'Luxor', date: '', pace: '', message: '', cropX: 101, cropY: 50, cropZoom: 1 }));
  form.append('photo', new Blob(['photo'], { type: 'image/jpeg' }), 'photo.jpg');
  form.append('png', new Blob([image()], { type: 'image/png' }), 'postcard.png');
  assert.equal((await call('/api/editable-postcards?stop=0', { method: 'POST', headers, body: form })).status, 400);
  assert.deepEqual(await (await call('/api/postcards?stop=0', { headers })).json(), []);
});

test('does not publish an editable postcard if its source photo cannot be saved', async () => {
  const { call, env } = setup();
  const cookie = (await login(call)).headers.get('set-cookie').split(';')[0];
  const headers = { Cookie: cookie, Origin: 'https://diary.example' };
  const form = new FormData();
  form.append('details', JSON.stringify({ city: 'Luxor', date: '', pace: '', message: '', cropX: 50, cropY: 50, cropZoom: 1 }));
  form.append('photo', new Blob(['photo'], { type: 'image/jpeg' }), 'photo.jpg');
  form.append('png', new Blob([image()], { type: 'image/png' }), 'postcard.png');
  const put = env.POSTCARDS.put;
  env.POSTCARDS.put = async (key, ...args) => {
    if (key.startsWith('photos/')) throw new Error('Photo storage failed');
    return put(key, ...args);
  };
  assert.equal((await call('/api/editable-postcards?stop=0', { method: 'POST', headers, body: form })).status, 500);
  assert.deepEqual(await (await call('/api/postcards?stop=0', { headers })).json(), []);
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

test('creates and edits stops without changing postcard identities', async () => {
  const { call } = setup();
  const cookie = (await login(call)).headers.get('set-cookie').split(';')[0];
  const headers = { Cookie: cookie, Origin: 'https://diary.example', 'Content-Type': 'application/json' };
  const details = { city: 'Žilina', race: 'Večerný beh', iso: '2027-05-10' };
  assert.equal((await call('/api/stops', { method: 'POST', headers, body: JSON.stringify({ ...details, iso: '2027-02-30' }) })).status, 400);
  assert.equal((await call('/api/stops', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(details) })).status, 401);
  const created = await call('/api/stops', { method: 'POST', headers, body: JSON.stringify(details) });
  assert.equal(created.status, 201);
  const stop = await created.json();
  const imageHeaders = { ...headers, 'Content-Type': 'image/png' };
  assert.equal((await call(`/api/postcards?stop=${stop.id}`, { method: 'POST', headers: imageHeaders, body: image() })).status, 201);
  const changed = { ...details, city: 'Trenčín', iso: '2027-04-01' };
  assert.equal((await call(`/api/stops/${stop.id}`, { method: 'PUT', headers, body: JSON.stringify(changed) })).status, 200);
  assert.equal((await call('/api/stops/3', { method: 'PUT', headers, body: JSON.stringify({ ...details, iso: '' }) })).status, 200);
  const stops = await (await call('/api/stops', { headers: { Cookie: cookie } })).json();
  assert.deepEqual(stops.find(item => item.id === stop.id), { id: stop.id, ...changed });
  assert.equal(stops.find(item => item.id === '3').iso, '');
  assert.equal((await (await call(`/api/postcards?stop=${stop.id}`, { headers: { Cookie: cookie } })).json()).length, 1);
  assert.equal((await call('/api/stops/15', { method: 'PUT', headers, body: JSON.stringify(details) })).status, 404);
});

test('finish unlocks only when all original and added stops have a postcard', async () => {
  const { call } = setup();
  const cookie = (await login(call)).headers.get('set-cookie').split(';')[0];
  const headers = { Cookie: cookie, Origin: 'https://diary.example', 'Content-Type': 'image/png' };
  const progress = async () => (await call('/api/finish', { headers: { Cookie: cookie } })).json();
  assert.deepEqual(await progress(), { completed: 0, total: 14, unlocked: false });
  for (let i = 0; i < 14; i++) {
    assert.equal((await call(`/api/postcards?stop=${i}`, { method: 'POST', headers, body: image() })).status, 201);
  }
  assert.deepEqual(await progress(), { completed: 14, total: 14, unlocked: true });
  const added = await (await call('/api/stops', { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ city: 'Nitra', race: 'Beh', iso: '2027-06-01' }) })).json();
  assert.deepEqual(await progress(), { completed: 14, total: 15, unlocked: false });
  const card = await (await call(`/api/postcards?stop=${added.id}`, { method: 'POST', headers, body: image() })).json();
  assert.deepEqual(await progress(), { completed: 15, total: 15, unlocked: true });
  await call(`/api/postcards/${added.id}/${card.id}`, { method: 'DELETE', headers });
  assert.deepEqual(await progress(), { completed: 14, total: 15, unlocked: false });
});

test('stores the introduction privately and validates its length', async () => {
  const { call } = setup();
  assert.equal((await call('/api/intro')).status, 401);
  const cookie = (await login(call)).headers.get('set-cookie').split(';')[0];
  const headers = { Cookie: cookie, Origin: 'https://diary.example', 'Content-Type': 'application/json' };
  assert.deepEqual(await (await call('/api/intro', { headers })).json(), { text: null });
  const text = 'Nový úvod\n\n<text> ♡';
  assert.equal((await call('/api/intro', { method: 'PUT', headers, body: JSON.stringify({ text }) })).status, 200);
  assert.deepEqual(await (await call('/api/intro', { headers })).json(), { text });
  assert.equal((await call('/api/intro', { method: 'PUT', headers, body: JSON.stringify({ text: 'a'.repeat(4001) }) })).status, 400);
  assert.deepEqual(await (await call('/api/intro', { headers })).json(), { text });
  assert.equal((await call('/api/intro', { method: 'PUT', headers: { Cookie: cookie }, body: '{}' })).status, 403);
});

test('removing original and added stops preserves postcards and excludes them from finish progress', async () => {
  const { call } = setup();
  const cookie = (await login(call)).headers.get('set-cookie').split(';')[0];
  const headers = { Cookie: cookie, Origin: 'https://diary.example', 'Content-Type': 'image/png' };
  const saved = await (await call('/api/postcards?stop=0', { method: 'POST', headers, body: image() })).json();
  const added = await (await call('/api/stops', { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ city: 'Nitra', race: 'Beh', iso: '2027-06-01' }) })).json();
  const addedCard = await (await call(`/api/postcards?stop=${added.id}`, { method: 'POST', headers, body: image() })).json();
  for (const id of ['0', added.id]) {
    assert.equal((await call(`/api/stops/${id}`, { method: 'DELETE', headers })).status, 204);
  }
  assert.deepEqual(await (await call('/api/finish', { headers })).json(), { completed: 0, total: 13, unlocked: false });
  assert.deepEqual(new Uint8Array(await (await call(`/api/postcards/0/${saved.id}`, { headers })).arrayBuffer()), image());
  assert.deepEqual(new Uint8Array(await (await call(`/api/postcards/${added.id}/${addedCard.id}`, { headers })).arrayBuffer()), image());
  const stops = await (await call('/api/stops', { headers })).json();
  assert.equal(stops.find(stop => stop.id === '0').deleted, true);
  assert.equal(stops.find(stop => stop.id === added.id).deleted, true);
});
