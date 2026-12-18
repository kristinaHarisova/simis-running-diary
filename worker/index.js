const encoder = new TextEncoder();
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const COOKIE = '__Host-diary';
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const uuidPattern = new RegExp(`^${UUID}$`);

function response(body, status = 200, headers = {}) {
  return new Response(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers }
  });
}

function json(value, status = 200) {
  return response(JSON.stringify(value), status, { 'Content-Type': 'application/json; charset=utf-8' });
}

async function keyFor(secret) {
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

function encode(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function decode(value) {
  try {
    return Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), character => character.charCodeAt(0));
  } catch {
    return new Uint8Array();
  }
}

async function createSession(secret) {
  const expires = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
  const signature = await crypto.subtle.sign('HMAC', await keyFor(secret), encoder.encode('diary:' + expires));
  return `${expires}.${encode(signature)}`;
}

async function hasSession(request, secret) {
  const cookie = (request.headers.get('Cookie') || '').split(/;\s*/).find(part => part.startsWith(COOKIE + '='));
  const parts = cookie?.slice(COOKIE.length + 1).split('.') || [];
  if (parts.length !== 2 || !/^\d{10}$/.test(parts[0]) || !/^[A-Za-z0-9_-]{43}$/.test(parts[1]) || Number(parts[0]) <= Date.now() / 1000) return false;
  return crypto.subtle.verify('HMAC', await keyFor(secret), decode(parts[1]), encoder.encode('diary:' + parts[0]));
}

async function readLimited(request, limit) {
  if (Number(request.headers.get('Content-Length')) > limit) return null;
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader(), chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.byteLength; }
  return result;
}

function sameOrigin(request) {
  return request.headers.get('Origin') === new URL(request.url).origin;
}

async function validStop(value, bucket) {
  if (/^(?:[0-9]|1[0-4])$/.test(value || '')) return true;
  return uuidPattern.test(value || '') && !!(await bucket.get(`stops/${value}.json`));
}

async function savedStops(bucket) {
  const stops = [];
  let cursor;
  do {
    const page = await bucket.list({ prefix: 'stops/', cursor });
    for (const object of page.objects) {
      const saved = await bucket.get(object.key);
      if (saved) stops.push(JSON.parse(await saved.text()));
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return stops;
}

function stopDetails(data, allowMissingDate) {
  const city = typeof data?.city === 'string' ? data.city.trim() : '';
  const race = typeof data?.race === 'string' ? data.race.trim() : '';
  const iso = data?.iso;
  if (!city || city.length > 40 || !race || race.length > 100 ||
      typeof iso !== 'string' || (!iso && !allowMissingDate) ||
      (iso && (!/^2027-\d{2}-\d{2}$/.test(iso) || Number.isNaN(Date.parse(iso)) ||
        new Date(iso).toISOString().slice(0, 10) !== iso))) return null;
  return { city, race, iso };
}

function validPng(bytes) {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  return bytes.length >= 24 && signature.every((byte, i) => byte === bytes[i]) &&
    new TextDecoder().decode(bytes.slice(12, 16)) === 'IHDR' &&
    new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(16) === 1080 &&
    new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(20) === 1920;
}

function postcardDetails(data) {
  if (!data || typeof data !== 'object') return null;
  for (const [key, limit] of [['city', 40], ['date', 32], ['pace', 12], ['message', 180]]) {
    if (typeof data[key] !== 'string' || data[key].length > limit) return null;
  }
  for (const [key, min, max] of [['cropX', 0, 100], ['cropY', 0, 100], ['cropZoom', 1, 3]]) {
    if (typeof data[key] !== 'number' || !Number.isFinite(data[key]) || data[key] < min || data[key] > max) return null;
  }
  return { city: data.city, date: data.date, pace: data.pace, message: data.message,
    cropX: data.cropX, cropY: data.cropY, cropZoom: data.cropZoom };
}

export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch (error) {
      console.error('Diary request failed:', error);
      return json({ error: 'Server error' }, 500);
    }
  }
};

async function handle(request, env) {
  if (!env.DIARY_PASSWORD || env.DIARY_PASSWORD.length < 8 || env.DIARY_PASSWORD.length > 256 || !env.SESSION_SECRET || env.SESSION_SECRET.length < 32) {
    console.error('DIARY_PASSWORD (8-256 characters) and SESSION_SECRET (32+ characters) must be configured.');
    return response('Diary is not configured.', 503);
  }

  const url = new URL(request.url);
  if (url.pathname === '/api/login' && request.method === 'POST') {
    if (!sameOrigin(request)) return json({ error: 'Invalid origin' }, 403);
    const limit = await env.LOGIN_LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') || 'unknown' });
    if (!limit.success) return json({ error: 'Too many attempts' }, 429);
    const bytes = await readLimited(request, 2048);
    if (!bytes) return json({ error: 'Request too large' }, 413);
    let data;
    try { data = JSON.parse(new TextDecoder().decode(bytes)); }
    catch { return json({ error: 'Invalid request' }, 400); }
    if (typeof data?.password !== 'string' || data.password.length > 256) return json({ error: 'Invalid request' }, 400);
    const key = await keyFor(env.SESSION_SECRET);
    const expected = await crypto.subtle.sign('HMAC', key, encoder.encode(env.DIARY_PASSWORD));
    const valid = await crypto.subtle.verify('HMAC', key, expected, encoder.encode(data.password));
    if (!valid) return json({ error: 'Incorrect password' }, 401);
    const token = await createSession(env.SESSION_SECRET);
    return response(null, 204, { 'Set-Cookie': `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_SECONDS}` });
  }

  const authenticated = await hasSession(request, env.SESSION_SECRET);
  if (!authenticated) {
    if (url.pathname.startsWith('/api/')) return json({ error: 'Unlock the diary first' }, 401);
    if (request.method !== 'GET' && request.method !== 'HEAD') return response('Unauthorized', 401);
    const lockUrl = new URL('/lock.html', url);
    const lock = await env.ASSETS.fetch(new Request(lockUrl, { method: request.method }));
    return response(lock.body, lock.status, { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow' });
  }

  if (url.pathname.startsWith('/api/') && request.method !== 'GET' && !sameOrigin(request)) {
    return json({ error: 'Invalid origin' }, 403);
  }
  if (url.pathname === '/api/logout' && request.method === 'POST') {
    return response(null, 204, { 'Set-Cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0` });
  }
  if (url.pathname === '/api/intro' && request.method === 'GET') {
    const saved = await env.POSTCARDS.get('diary/intro.json');
    return json(saved ? JSON.parse(await saved.text()) : { text: null });
  }
  if (url.pathname === '/api/intro' && request.method === 'PUT') {
    const bytes = await readLimited(request, 32768);
    if (!bytes) return json({ error: 'Request too large' }, 413);
    let data;
    try { data = JSON.parse(new TextDecoder().decode(bytes)); }
    catch { return json({ error: 'Invalid request' }, 400); }
    if (typeof data?.text !== 'string' || data.text.length > 4000) return json({ error: 'Invalid intro' }, 400);
    await env.POSTCARDS.put('diary/intro.json', JSON.stringify({ text: data.text }), { httpMetadata: { contentType: 'application/json' } });
    return json({ text: data.text });
  }
  if (url.pathname === '/api/stops' && request.method === 'GET') {
    return json(await savedStops(env.POSTCARDS));
  }
  const stopEdit = new RegExp(`^/api/stops/([0-9]|1[0-3]|${UUID})$`).exec(url.pathname);
  if (stopEdit && request.method === 'DELETE') {
    const saved = await env.POSTCARDS.get(`stops/${stopEdit[1]}.json`);
    if (!saved && uuidPattern.test(stopEdit[1])) return json({ error: 'Stop not found' }, 404);
    const stop = saved ? JSON.parse(await saved.text()) : { id: stopEdit[1] };
    await env.POSTCARDS.put(`stops/${stop.id}.json`, JSON.stringify({ ...stop, deleted: true }), { httpMetadata: { contentType: 'application/json' } });
    return response(null, 204);
  }
  if ((url.pathname === '/api/stops' && request.method === 'POST') || (stopEdit && request.method === 'PUT')) {
    if (stopEdit && uuidPattern.test(stopEdit[1]) && !await env.POSTCARDS.get(`stops/${stopEdit[1]}.json`)) {
      return json({ error: 'Stop not found' }, 404);
    }
    const bytes = await readLimited(request, 2048);
    if (!bytes) return json({ error: 'Request too large' }, 413);
    let data;
    try { data = JSON.parse(new TextDecoder().decode(bytes)); }
    catch { return json({ error: 'Invalid request' }, 400); }
    const details = stopDetails(data, !!stopEdit);
    if (!details) return json({ error: 'Invalid stop' }, 400);
    const stop = { id: stopEdit ? stopEdit[1] : crypto.randomUUID(), ...details };
    await env.POSTCARDS.put(`stops/${stop.id}.json`, JSON.stringify(stop), { httpMetadata: { contentType: 'application/json' } });
    return json(stop, stopEdit ? 200 : 201);
  }
  if (url.pathname === '/api/finish' && request.method === 'GET') {
    const stops = await savedStops(env.POSTCARDS);
    const deleted = new Set(stops.filter(stop => stop.deleted).map(stop => stop.id));
    const ids = [...Array(14).keys()].map(String).filter(id => !deleted.has(id))
      .concat(stops.filter(stop => uuidPattern.test(stop.id) && !stop.deleted).map(stop => stop.id));
    const results = await Promise.all(ids.map(stop => env.POSTCARDS.list({ prefix: `postcards/${stop}/`, limit: 1 })));
    const completed = results.filter(result => result.objects.length > 0).length;
    return json({ completed, total: ids.length, unlocked: completed === ids.length });
  }
  if (url.pathname === '/api/postcards' && request.method === 'GET') {
    const stop = url.searchParams.get('stop');
    if (!await validStop(stop, env.POSTCARDS)) return json({ error: 'Invalid stop' }, 400);
    const cards = [];
    let cursor;
    do {
      const page = await env.POSTCARDS.list({ prefix: `postcards/${stop}/`, cursor });
      for (const object of page.objects) {
        const id = object.key.slice(`postcards/${stop}/`.length).replace(/\.png$/, '');
        if (/^[0-9a-f-]{36}$/.test(id)) cards.push({ id, created: object.uploaded.toISOString() });
      }
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
    cards.sort((a, b) => b.created.localeCompare(a.created));
    return json(cards);
  }
  if (url.pathname === '/api/postcards' && request.method === 'POST') {
    const stop = url.searchParams.get('stop');
    if (!await validStop(stop, env.POSTCARDS) || request.headers.get('Content-Type') !== 'image/png') return json({ error: 'Invalid postcard' }, 400);
    const bytes = await readLimited(request, MAX_IMAGE_BYTES);
    if (!bytes) return json({ error: 'Postcard too large' }, 413);
    if (!validPng(bytes)) return json({ error: 'Invalid postcard image' }, 400);
    const id = crypto.randomUUID();
    await env.POSTCARDS.put(`postcards/${stop}/${id}.png`, bytes, { httpMetadata: { contentType: 'image/png' } });
    return json({ id }, 201);
  }
  if (url.pathname === '/api/editable-postcards' && request.method === 'POST') {
    const stop = url.searchParams.get('stop');
    const contentType = request.headers.get('Content-Type') || '';
    if (!await validStop(stop, env.POSTCARDS) || !contentType.startsWith('multipart/form-data;')) return json({ error: 'Invalid postcard' }, 400);
    const bytes = await readLimited(request, 2 * MAX_IMAGE_BYTES + 32768);
    if (!bytes) return json({ error: 'Postcard too large' }, 413);
    let form, data;
    try {
      form = await new Response(bytes, { headers: { 'Content-Type': contentType } }).formData();
      data = postcardDetails(JSON.parse(form.get('details')));
    } catch { return json({ error: 'Invalid postcard' }, 400); }
    const photo = form.get('photo'), png = form.get('png');
    if (!data || !(photo instanceof Blob) || !(png instanceof Blob) ||
        !/^(?:image\/(?:jpeg|png|webp|gif|avif|heic|heif)|video\/(?:mp4|quicktime|webm|ogg))$/i.test(photo.type) || photo.size === 0) {
      return json({ error: 'Invalid postcard' }, 400);
    }
    if (photo.size > MAX_IMAGE_BYTES || png.size > MAX_IMAGE_BYTES) return json({ error: 'Postcard too large' }, 413);
    const pngBytes = new Uint8Array(await png.arrayBuffer());
    if (!validPng(pngBytes)) return json({ error: 'Invalid postcard image' }, 400);
    const id = crypto.randomUUID();
    await env.POSTCARDS.put(`editable/${stop}/${id}.json`, JSON.stringify(data), { httpMetadata: { contentType: 'application/json' } });
    await env.POSTCARDS.put(`photos/${stop}/${id}`, await photo.arrayBuffer(), { httpMetadata: { contentType: photo.type } });
    await env.POSTCARDS.put(`postcards/${stop}/${id}.png`, pngBytes, { httpMetadata: { contentType: 'image/png' } });
    return json({ id }, 201);
  }
  const editable = new RegExp(`^/api/editable-postcards/([0-9]|1[0-4]|${UUID})/(${UUID})(/photo)?$`).exec(url.pathname);
  if (editable && request.method === 'GET') {
    if (!await env.POSTCARDS.get(`postcards/${editable[1]}/${editable[2]}.png`)) return json({ error: 'Postcard not found' }, 404);
    const key = editable[3] ? `photos/${editable[1]}/${editable[2]}` : `editable/${editable[1]}/${editable[2]}.json`;
    const object = await env.POSTCARDS.get(key);
    if (!object) return json({ error: 'Editable postcard not found' }, 404);
    if (!editable[3]) return json(JSON.parse(await object.text()));
    return response(object.body, 200, { 'Content-Type': object.httpMetadata.contentType });
  }
  const image = new RegExp(`^/api/postcards/([0-9]|1[0-4]|${UUID})/(${UUID})$`).exec(url.pathname);
  if (image && request.method === 'GET') {
    const object = await env.POSTCARDS.get(`postcards/${image[1]}/${image[2]}.png`);
    if (!object) return json({ error: 'Postcard not found' }, 404);
    return response(object.body, 200, { 'Content-Type': 'image/png' });
  }
  if (image && request.method === 'DELETE') {
    await env.POSTCARDS.delete(`postcards/${image[1]}/${image[2]}.png`);
    return response(null, 204);
  }
  if (url.pathname.startsWith('/api/')) return json({ error: 'Not found' }, 404);
  const asset = await env.ASSETS.fetch(request);
  const headers = new Headers(asset.headers);
  headers.set('Cache-Control', 'private, no-store');
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  return new Response(asset.body, { status: asset.status, headers });
}
