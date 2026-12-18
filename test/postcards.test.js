import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

function postcardEditor(options = {}) {
  const calls = [];
  const context = {
    font: '',
    createLinearGradient: () => ({
      addColorStop(offset, color) { calls.push({ type: 'colorStop', offset, color }); }
    }),
    fillRect(x, y, width, height) { calls.push({ type: 'rect', x, y, width, height, color: this.fillStyle }); },
    save() {}, restore() {},
    translate(x, y) { calls.push({ type: 'translate', x, y }); },
    scale() {}, rotate(angle) { calls.push({ type: 'rotate', angle }); },
    drawImage(image, ...args) { calls.push({ type: 'image', args }); },
    stroke(path) { if (path) calls.push({ type: 'path', path: path.data, color: this.strokeStyle }); },
    strokeRect() {}, setLineDash() {}, beginPath() {}, arc() {},
    measureText(text) {
      return { width: text.length * Number(this.font.match(/(\d+)px/)?.[1] || 1) * 0.6 };
    },
    fillText(text, x, y) { calls.push({ text, x, y }); }
  };
  const elements = {};
  function element(id) {
    return elements[id] ||= {
      value: '', hidden: false, textContent: '', dataset: {},
      children: [],
      style: { setProperty() {} },
      handlers: {},
      addEventListener(type, handler) { this.handlers[type] = handler; },
      setAttribute(name, value) { this[name] = value; },
      removeAttribute(name) { delete this[name]; },
      append(child) { this.children.push(child); },
      replaceChildren() { this.children = []; },
      click() { calls.push({ type: 'click', id, href: this.href, download: this.download }); },
      focus() {},
      querySelector() { return element('close'); }
    };
  }
  element('storyCanvas').getContext = () => context;
  element('storyCanvas').toBlob = options.toBlob || (callback => callback({ type: 'image/png' }));
  element('photoTarget').offsetWidth = 930;
  element('photoTarget').offsetHeight = 770;
  element('photoTarget').getBoundingClientRect = () => ({ left: 0, top: 0, width: 930, height: 770 });
  element('photoTarget').setPointerCapture = () => {};
  element('postcardForm').reset = () => {};
  element('modal').hidden = true;
  element('finishModal').hidden = true;
  const document = {
    activeElement: null,
    body: { style: {} },
    fonts: { ready: options.fontsReady || new Promise(() => {}) },
    createElement: tag => {
      if (tag === 'video' && options.videoFactory) return options.videoFactory();
      if (tag === 'canvas' && options.canvasFactory) return options.canvasFactory();
      const item = element(`${tag}-${Object.keys(elements).length}`);
      return item;
    },
    querySelector: selector => element(selector.slice(1))
  };
  const window = options.window || {};
  let selectedFile;
  const blobURL = {
    createObjectURL(file) { selectedFile = file; return file.type === 'image/png' ? 'blob:card' : 'blob:photo'; },
    revokeObjectURL(url) { calls.push({ type: 'revoke', url }); }
  };
  class Image {
    set src(value) {
      this.naturalWidth = selectedFile.width;
      this.naturalHeight = selectedFile.height;
      this.onload();
    }
  }
  runInNewContext(readFileSync(new URL('../public/postcards.js', import.meta.url), 'utf8'), {
    window, document, Image, URL: blobURL, navigator: options.navigator || {}, File: options.File,
    MediaRecorder: window.MediaRecorder, Blob, AbortController,
    FormData: class {
      constructor() { this.values = {}; }
      append(key, value) { this.values[key] = value; }
    },
    Path2D: class { constructor(data) { this.data = data; } },
    addEventListener() {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    fetch: options.fetch || (async () => ({ ok: true, json: async () => [] })),
    alert: options.alert, setTimeout, clearTimeout
  });
  window.setupPostcards({
    RACES: options.races || [
      { city: 'Luxor', when: '8. januára 2027' },
      { city: 'Madeira', when: '31. januára 2027' }
    ],
    N: 14,
    editStop: options.editStop,
    deleteStop: options.deleteStop
  });
  element('gStops').handlers.click({ target: { closest: () => ({ dataset: { i: '0' }, focus() {} }) } });
  return { element, calls };
}

test('previews, crops, and releases a video source', async () => {
  let video;
  const { element, calls } = postcardEditor({
    videoFactory: () => video = {
      videoWidth: 1200, videoHeight: 800, duration: 5, paused: true,
      set src(value) { this.onloadeddata?.(); },
      play() { this.paused = false; return Promise.resolve(); },
      pause() { this.paused = true; }
    }
  });
  element('cardPhoto').files = [{ type: 'video/mp4', size: 100 }];
  element('cardPhoto').handlers.change();
  assert.equal(element('videoToggle').hidden, false);
  assert.equal(element('photoTargetLabel').textContent, 'Zmeniť fotku alebo video');
  element('videoToggle').handlers.click();
  await Promise.resolve();
  assert.equal(element('videoToggle')['aria-label'], 'Pozastaviť video');
  const pauseIcon = element('videoToggleIcon').d;
  element('videoToggle').handlers.click();
  assert.equal(video.paused, true);
  assert.equal(element('videoToggle')['aria-label'], 'Prehrať so zvukom');
  assert.notEqual(element('videoToggleIcon').d, pauseIcon);
  element('videoToggle').handlers.click();
  await Promise.resolve();
  element('photoTarget').handlers.keydown({ key: '+', preventDefault() {} });
  const [, , , height] = calls.filter(call => call.type === 'image').at(-1).args;
  assert.ok(height < 800);
  element('modal').handlers.click({ target: { closest: () => true } });
  assert.equal(video.paused, true);
  assert.equal(element('videoToggle')['aria-label'], 'Prehrať so zvukom');
  assert.ok(calls.some(call => call.type === 'revoke' && call.url === 'blob:photo'));
});

test('restores a saved video and reports when video export is unsupported', async () => {
  const { element } = postcardEditor({
    videoFactory: () => ({
      videoWidth: 1200, videoHeight: 800, duration: 5,
      set src(value) { this.onloadeddata?.(); },
      play() { return Promise.resolve(); },
      pause() {}
    }),
    fetch: async url => url.startsWith('/api/postcards?')
      ? { ok: true, json: async () => [{ id: 'saved' }] }
      : url.endsWith('/photo')
        ? { ok: true, blob: async () => ({ type: 'video/webm' }) }
        : { ok: true, json: async () => ({ city: 'Funchal', date: '', pace: '', message: '', cropX: 50, cropY: 50, cropZoom: 1 }) }
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(element('videoToggle').hidden, false);
  assert.equal(element('cardCity').value, 'Funchal');
  await element('postcardForm').handlers.submit({ preventDefault() {} });
  assert.match(element('cardStatus').textContent, /prehliadač nevie vytvoriť video/);
  assert.equal(element('downloadCard').hidden, true);
});

test('rejects an oversized photo before attempting to decode it', () => {
  const { element } = postcardEditor();
  element('cardPhoto').files = [{ type: 'image/jpeg', size: 10 * 1024 * 1024 + 1 }];
  element('cardPhoto').handlers.change();
  assert.match(element('cardStatus').textContent, /10 MB/);
});

function videoRecordingOptions(recordedSize = 100) {
  const tracks = () => [{ stop() {} }];
  class MediaRecorder {
    static isTypeSupported(type) { return type.startsWith('video/mp4'); }
    constructor(stream, options) { this.mimeType = options.mimeType; this.state = 'inactive'; }
    start() { this.state = 'recording'; }
    stop() {
      this.state = 'inactive';
      this.ondataavailable?.({ data: new Blob([new Uint8Array(recordedSize)]) });
      this.onstop?.();
    }
  }
  class AudioContext {
    resume() { return Promise.resolve(); }
    close() { return Promise.resolve(); }
    createMediaElementSource() { return { connect() {} }; }
    createMediaStreamDestination() { return { stream: { getAudioTracks: tracks } }; }
  }
  return {
    window: { MediaRecorder, AudioContext },
    fontsReady: Promise.resolve(),
    videoFactory: () => ({
      videoWidth: 1200, videoHeight: 800, duration: 5, paused: true,
      set src(value) { this.onloadeddata?.(); },
      play() {
        this.paused = false;
        if (!this.loop) setImmediate(() => this.onended?.());
        return Promise.resolve();
      },
      pause() { this.paused = true; },
      removeAttribute() {}, load() {}
    }),
    canvasFactory: () => ({
      getContext: () => ({ drawImage() {}, createLinearGradient: () => ({ addColorStop() {} }),
        fillRect() {}, save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, stroke() {},
        strokeRect() {}, setLineDash() {}, beginPath() {}, arc() {}, fillText() {},
        measureText: text => ({ width: text.length * 10 }) }),
      captureStream: () => ({ addTrack() {}, getTracks: tracks }),
      toBlob: callback => callback(new Blob(['png'], { type: 'image/png' }))
    })
  };
}

test('previews a large video and saves a compressed source', async () => {
  const requests = [];
  const options = videoRecordingOptions();
  options.fetch = async (url, request) => {
    if (request?.method === 'POST') requests.push(request);
    return { ok: true, json: async () => [] };
  };
  const { element } = postcardEditor(options);
  element('cardPhoto').files = [{ type: 'video/quicktime', size: 11 * 1024 * 1024 }];
  element('cardPhoto').handlers.change();
  assert.equal(element('photoTargetLabel').textContent, 'Zmeniť fotku alebo video');
  await element('postcardForm').handlers.submit({ preventDefault() {} });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].body.values.photo.type, 'video/mp4');
  assert.equal(requests[0].body.values.photo.size, 100);
  assert.match(element('cardStatus').textContent, /uložená v denníku/);
});

test('shares and saves the compressed source after preparing a large video', async () => {
  const requests = [], shared = [];
  const options = videoRecordingOptions();
  options.File = class { constructor(parts, name, options) { this.type = options.type; } };
  options.navigator = { canShare: () => true, share: async data => { shared.push(data); } };
  options.fetch = async (url, request) => {
    if (request?.method === 'POST') requests.push(request);
    return { ok: true, json: async () => [] };
  };
  const { element } = postcardEditor(options);
  element('cardPhoto').files = [{ type: 'video/mp4', size: 11 * 1024 * 1024 }];
  element('cardPhoto').handlers.change();
  await element('shareCard').handlers.click();
  assert.equal(requests.length, 0);
  await element('shareCard').handlers.click();
  assert.equal(shared.length, 1);
  assert.equal(requests[0].body.values.photo.type, 'video/mp4');
  assert.equal(requests[0].body.values.photo.size, 100);
});

test('does not upload when compressed video is still too large', async () => {
  const requests = [];
  const options = videoRecordingOptions(10 * 1024 * 1024 + 1);
  options.fetch = async (url, request) => {
    if (request?.method === 'POST') requests.push(request);
    return { ok: true, json: async () => [] };
  };
  const { element } = postcardEditor(options);
  element('cardPhoto').files = [{ type: 'video/mp4', size: 11 * 1024 * 1024 }];
  element('cardPhoto').handlers.change();
  await element('postcardForm').handlers.submit({ preventDefault() {} });
  assert.equal(requests.length, 0);
  assert.match(element('cardStatus').textContent, /zmenšiť pod 10 MB/);
});

test('restores the latest editable postcard and ignores stale responses', async () => {
  const pending = [];
  const { element, calls } = postcardEditor({
    races: [{ id: '0', city: 'Luxor' }, { id: '1', city: 'Madeira' }],
    fetch: url => new Promise(resolve => pending.push({ url, resolve }))
  });
  element('gStops').handlers.click({ target: { closest: () => ({ dataset: { i: '1' } }) } });
  assert.deepEqual(pending.map(request => request.url), ['/api/postcards?stop=0', '/api/postcards?stop=1']);
  pending[1].resolve({ ok: true, json: async () => [{ id: 'card-1' }, { id: 'card-2' }] });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(pending[2].url, '/api/editable-postcards/1/card-1');
  pending[2].resolve({ ok: true, json: async () => ({ city: 'Funchal', date: 'dnes', pace: '5:00', message: 'Ahoj', cropX: 10, cropY: 90, cropZoom: 2 }) });
  await new Promise(resolve => setImmediate(resolve));
  pending[3].resolve({ ok: true, blob: async () => ({ width: 1200, height: 800, type: 'image/jpeg' }) });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(element('cardCity').value, 'Funchal');
  assert.equal(element('cardDate').value, 'dnes');
  assert.equal(element('cardPace').value, '5:00');
  assert.equal(element('cardMessage').value, 'Ahoj');
  const [sx, sy, sw, sh] = calls.filter(call => call.type === 'image').at(-1).args;
  assert.ok(Math.abs(sx - (1200 - sw) * .1) < 1e-8);
  assert.ok(Math.abs(sy - (800 - sh) * .9) < 1e-8);
  assert.equal(sh, 400);
  assert.equal(element('postcardEditor').hidden, false);
  pending[0].resolve({ ok: true, json: async () => [{ id: 'old' }] });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(element('cardCity').value, 'Funchal');
});

test('shows only the latest legacy image and allows creating a replacement', async () => {
  const { element } = postcardEditor({
    fetch: async url => url.startsWith('/api/postcards?')
      ? { ok: true, json: async () => [{ id: 'latest' }, { id: 'older' }] }
      : { ok: false, status: 404 }
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(element('legacyImage').src, '/api/postcards/0/latest');
  assert.equal(element('legacyPostcard').hidden, false);
  assert.equal(element('postcardEditor').hidden, true);
  element('replaceLegacy').handlers.click();
  assert.equal(element('legacyPostcard').hidden, true);
  assert.equal(element('postcardEditor').hidden, false);
});

test('shows an error when saved postcards cannot be loaded', async () => {
  const { element } = postcardEditor({ fetch: async () => ({ ok: false, status: 401 }) });
  await new Promise(resolve => setImmediate(resolve));
  assert.match(element('savedCardsStatus').textContent, /zamknutý/);
});

test('saves editable details and photo and downloads the finished PNG', async () => {
  const requests = [];
  const { element, calls } = postcardEditor({
    fontsReady: Promise.resolve(),
    fetch: async (url, options) => {
      requests.push({ url, options });
      return { ok: true, json: async () => [] };
    }
  });
  element('cardPhoto').files = [{ width: 1200, height: 800 }];
  element('cardPhoto').handlers.change();
  await element('postcardForm').handlers.submit({ preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  const upload = requests.find(request => request.options?.method === 'POST');
  assert.equal(upload.url, '/api/editable-postcards?stop=0');
  assert.equal(upload.options.body.values.png.type, 'image/png');
  assert.equal(upload.options.body.values.photo.width, 1200);
  assert.equal(JSON.parse(upload.options.body.values.details).city, 'Luxor');
  assert.ok(calls.some(call => call.type === 'click' && call.id === 'downloadCard' && call.href === 'blob:card' && call.download === 'pohladnica.png'));
  assert.equal(element('downloadCard').hidden, false);
  assert.equal(element('shareCard').disabled, true);
});

test('shares the current PNG immediately and saves it without downloading first', async () => {
  const shared = [], requests = [];
  class File {
    constructor(parts, name, options) { this.parts = parts; this.name = name; this.type = options.type; }
  }
  const { element } = postcardEditor({
    fontsReady: Promise.resolve(), File,
    navigator: {
      canShare: ({ files }) => files.length === 1 && files[0].type === 'image/png',
      share: data => { shared.push(data); return Promise.resolve(); }
    },
    fetch: async (url, options) => {
      if (options?.method === 'POST') requests.push({ url, options });
      return { ok: true, json: async () => [] };
    }
  });
  assert.equal(element('shareCard').disabled, true);
  element('cardPhoto').files = [{ width: 1200, height: 800 }];
  element('cardPhoto').handlers.change();
  await new Promise(resolve => setTimeout(resolve, 200));
  assert.equal(element('shareCard').disabled, false);
  const pending = element('shareCard').handlers.click();
  assert.equal(shared.length, 1);
  assert.equal(requests.length, 1);
  assert.equal(shared[0].files[0].name, 'pohladnica.png');
  assert.equal(shared[0].files[0].parts[0].type, 'image/png');
  assert.equal(requests[0].options.body.values.png, shared[0].files[0]);
  assert.equal(JSON.parse(requests[0].options.body.values.details).city, 'Luxor');
  await pending;
  assert.equal(element('downloadCard').hidden, true);
  assert.match(element('cardStatus').textContent, /uložená v denníku/);
  element('modal').handlers.click({ target: { closest: () => true } });
  assert.equal(element('shareCard').disabled, true);
});

test('keeps sharing disabled if the postcard is closed while sharing', async () => {
  let finishShare;
  const { element } = postcardEditor({
    fontsReady: Promise.resolve(), File: class {},
    navigator: { canShare: () => true, share: () => new Promise(resolve => { finishShare = resolve; }) }
  });
  element('cardPhoto').files = [{ width: 1200, height: 800 }];
  element('cardPhoto').handlers.change();
  await new Promise(resolve => setTimeout(resolve, 200));
  const pending = element('shareCard').handlers.click();
  element('modal').handlers.click({ target: { closest: () => true } });
  finishShare();
  await pending;
  assert.equal(element('shareCard').disabled, true);
});

test('keeps the download fallback when file sharing is unsupported', async () => {
  class File { constructor(parts, name, options) { this.type = options.type; } }
  const { element } = postcardEditor({
    fontsReady: Promise.resolve(), File,
    navigator: { canShare: () => false, share() {} }
  });
  element('cardPhoto').files = [{ width: 1200, height: 800 }];
  element('cardPhoto').handlers.change();
  await new Promise(resolve => setTimeout(resolve, 200));
  assert.equal(element('shareCard').disabled, true);
  assert.match(element('cardStatus').textContent, /Zdieľanie tu nie je dostupné/);
  await element('postcardForm').handlers.submit({ preventDefault() {} });
  assert.equal(element('shareCard').disabled, true);
  assert.equal(element('downloadCard').hidden, false);
});

test('reports share failures but not cancellation', async () => {
  let failure = Object.assign(new Error('Cancelled'), { name: 'AbortError' });
  const { element } = postcardEditor({
    fontsReady: Promise.resolve(), File: class {},
    navigator: { canShare: () => true, share: async () => { throw failure; } }
  });
  element('cardPhoto').files = [{ width: 1200, height: 800 }];
  element('cardPhoto').handlers.change();
  await new Promise(resolve => setTimeout(resolve, 200));
  await element('shareCard').handlers.click();
  assert.match(element('cardStatus').textContent, /uložená v denníku/);
  assert.doesNotMatch(element('cardStatus').textContent, /Zdieľanie sa nepodarilo/);
  failure = new Error('Share failed');
  await element('shareCard').handlers.click();
  assert.match(element('cardStatus').textContent, /Zdieľanie sa nepodarilo/);
  assert.equal(element('downloadCard').hidden, true);
});

test('discards stale share images after editing the postcard and its photo crop', async () => {
  const blobs = [], shared = [], requests = [];
  const { element } = postcardEditor({
    fontsReady: Promise.resolve(), File: class { constructor(parts) { this.parts = parts; } },
    toBlob: callback => blobs.push(callback),
    navigator: { canShare: () => true, share: async data => shared.push(data) },
    fetch: async (url, options) => {
      if (options?.method === 'POST') requests.push(options);
      return { ok: true, json: async () => [] };
    }
  });
  element('cardPhoto').files = [{ width: 1200, height: 800 }];
  element('cardPhoto').handlers.change();
  await new Promise(resolve => setTimeout(resolve, 200));
  element('cardMessage').value = 'Nový text';
  element('cardMessage').handlers.input();
  element('photoTarget').handlers.keydown({ key: '+', preventDefault() {} });
  blobs[0]({ type: 'image/png', version: 'old' });
  await new Promise(resolve => setTimeout(resolve, 200));
  assert.equal(element('shareCard').disabled, true);
  blobs[1]({ type: 'image/png', version: 'new' });
  await new Promise(resolve => setImmediate(resolve));
  await element('shareCard').handlers.click();
  assert.equal(shared[0].files[0].parts[0].version, 'new');
  const details = JSON.parse(requests[0].body.values.details);
  assert.equal(details.message, 'Nový text');
  assert.equal(details.cropZoom, 1.1);
});

test('reports diary save errors even when sharing succeeds', async () => {
  const { element } = postcardEditor({
    fontsReady: Promise.resolve(), File: class {},
    navigator: { canShare: () => true, share: async () => {} },
    fetch: async (url, options) => options?.method === 'POST' ? { ok: false, status: 413 } : { ok: true, json: async () => [] }
  });
  element('cardPhoto').files = [{ width: 1200, height: 800 }];
  element('cardPhoto').handlers.change();
  await new Promise(resolve => setTimeout(resolve, 200));
  await element('shareCard').handlers.click();
  assert.match(element('cardStatus').textContent, /nepodarilo uložiť do denníka/);
  assert.match(element('cardStatus').textContent, /príliš veľká/);
});

test('does not report success or download if saving fails', async () => {
  const { element, calls } = postcardEditor({
    fontsReady: Promise.resolve(),
    fetch: async (url, options) => options?.method === 'POST' ? { ok: false, status: 413 } : { ok: true, json: async () => [] }
  });
  element('cardPhoto').files = [{ width: 1200, height: 800 }];
  element('cardPhoto').handlers.change();
  await element('postcardForm').handlers.submit({ preventDefault() {} });
  assert.match(element('cardStatus').textContent, /príliš veľká/);
  assert.ok(!calls.some(call => call.type === 'click' && call.id === 'downloadCard'));
});

test('edit mode selects or removes a stop instead of opening a postcard', () => {
  let editing = false;
  const edited = [], removed = [];
  const { element } = postcardEditor({
    editStop: id => { if (!editing) return false; edited.push(id); return true; },
    deleteStop: id => removed.push(id)
  });
  element('modal').hidden = true;
  editing = true;
  const stop = { dataset: { i: '1' } };
  element('gStops').handlers.click({ target: { closest: selector => selector === '.stop' ? stop : null } });
  assert.equal(element('modal').hidden, true);
  assert.deepEqual(edited, [1]);
  const cross = { dataset: { i: '1' } };
  let prevented = false;
  element('gStops').handlers.keydown({
    key: 'Enter', preventDefault() { prevented = true; },
    target: { closest: selector => selector === '.stop-delete' ? cross : null }
  });
  assert.equal(prevented, true);
  assert.deepEqual(removed, [1]);
  editing = false;
  element('gStops').handlers.click({ target: { closest: selector => selector === '.stop' ? stop : null } });
  assert.equal(element('modal').hidden, false);
});

test('keeps the finish closed until the server confirms every postcard is saved', async () => {
  let unlocked = false;
  const messages = [];
  const { element } = postcardEditor({
    fetch: async () => ({ ok: true, json: async () => ({ unlocked, completed: 13, total: 14 }) }),
    alert: message => messages.push(message)
  });
  element('modal').hidden = true;
  const finish = { dataset: { i: '14' }, focus() {} };
  element('gStops').handlers.click({ target: { closest: () => finish } });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(element('finishModal').hidden, true);
  assert.match(messages[0], /13 \/ 14/);
  unlocked = true;
  element('gStops').handlers.click({ target: { closest: () => finish } });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(element('finishModal').hidden, false);
  assert.equal(element('modal').hidden, true);
});

test('added runs do not claim the marathon distance', () => {
  const { calls } = postcardEditor({ races: [{ id: '550e8400-e29b-41d4-a716-446655440000', city: 'Nitra', when: '1. júna 2027' }] });
  assert.ok(calls.some(call => call.text === '—' && call.y === 1355));
  assert.ok(calls.some(call => call.text === 'BEH'));
  assert.ok(!calls.some(call => call.text === '42,195'));
});

test('edited original stops do not keep an unrelated city stamp or assumed race distance', () => {
  const { calls } = postcardEditor({ races: [{
    id: '0', art: 0, artCity: 'Luxor', originalRace: 'Luxor Marathon',
    city: 'Nitra', race: 'Nočný beh', when: '1. júna 2027'
  }] });
  assert.ok(calls.some(call => call.text === 'BEŽECKÁ ZASTÁVKA'));
  assert.ok(calls.some(call => call.text === '—' && call.y === 1355));
  assert.ok(!calls.some(call => call.text === 'CHRÁM V LUXORE'));
});

test('draws distinct destination colors and stamp motifs on the background even with a photo', () => {
  const races = Array.from({ length: 14 }, (_, id) => ({ id: String(id), city: `City ${id}` }));
  const { element, calls } = postcardEditor({ races });
  const motifs = [], colors = [];
  for (const { id } of races) {
    element('gStops').handlers.click({ target: { closest: () => ({ dataset: { i: id } }) } });
    element('cardPhoto').files = [{ width: 1200, height: 800 }];
    element('cardPhoto').handlers.change();
    calls.length = 0;
    element('cardPace').handlers.input();
    const background = calls.find(call => call.type === 'path' && call.color === 'rgba(255,255,255,.12)');
    const stamp = calls.find(call => call.type === 'path' && call.color === 'rgba(255,255,255,.9)');
    assert.ok(background && stamp);
    assert.equal(background.path, stamp.path);
    assert.ok(calls.indexOf(background) < calls.findIndex(call => call.type === 'image'));
    motifs.push(background.path);
    colors.push(calls.find(call => call.type === 'colorStop' && call.offset === 0).color);
  }
  assert.equal(new Set(motifs).size, races.length);
  assert.equal((motifs[0].match(/M\d+ \d+ L\d+ \d+ L\d+ \d+ Z/g) || []).length, 2);
  const rgb = color => color.slice(1).match(/../g).map(channel => parseInt(channel, 16));
  for (let i = 0; i < colors.length; i++) {
    for (let j = i + 1; j < colors.length; j++) {
      const difference = Math.hypot(...rgb(colors[i]).map((channel, k) => channel - rgb(colors[j])[k]));
      assert.ok(difference >= 45, `Destination colors ${i} and ${j} are too similar`);
    }
  }
});

test('centers landscape and portrait photos inside the tilted landscape polaroid', () => {
  const { element, calls } = postcardEditor();
  const luxorColor = calls.find(call => call.type === 'colorStop' && call.offset === 0).color;
  element('gStops').handlers.click({ target: { closest: () => ({ dataset: { i: '1' } }) } });
  for (const [width, height] of [[1200, 800], [800, 1200]]) {
    calls.length = 0;
    element('cardPhoto').files = [{ width, height }];
    element('cardPhoto').handlers.change();
    const color = calls.find(call => call.type === 'colorStop' && call.offset === 0).color;
    assert.notEqual(color, luxorColor);
    const image = calls.find(call => call.type === 'image');
    const [sx, sy, sw, sh, dx, dy, dw, dh] = image.args;
    assert.equal(sx * 2 + sw, width);
    assert.equal(sy * 2 + sh, height);
    assert.deepEqual([dx, dy, dw, dh], [-435, -355, 870, 650]);
    assert.ok(Math.abs(sw / sh - 870 / 650) < 1e-10);
    assert.ok(calls.some(call => call.type === 'rotate' && call.angle === -.035));
  }
});

test('drags and zooms the photo, suppresses the drag click, and resets for a new photo', async () => {
  const requests = [];
  const { element, calls } = postcardEditor({
    fontsReady: Promise.resolve(),
    fetch: async (url, options) => { requests.push({ url, options }); return { ok: true, json: async () => [] }; }
  });
  const target = element('photoTarget');
  const pointer = (id, x, y) => ({ pointerId: id, pointerType: 'mouse', button: 0, clientX: x, clientY: y });
  target.handlers.click({ detail: 1 });
  assert.equal(calls.filter(call => call.type === 'click' && call.id === 'cardPhoto').length, 1);
  element('cardPhoto').files = [{ width: 1200, height: 800 }];
  element('cardPhoto').handlers.change();
  let prevented = false;
  target.handlers.wheel({ clientX: 465, clientY: 355, deltaY: -10000, preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  target.handlers.pointerdown(pointer(1, 465, 355));
  target.handlers.pointermove(pointer(1, 5000, -5000));
  target.handlers.pointerup(pointer(1, 5000, -5000));
  target.handlers.click({ detail: 1 });
  assert.equal(calls.filter(call => call.type === 'click' && call.id === 'cardPhoto').length, 1);
  const [sx, sy, sw, sh] = calls.filter(call => call.type === 'image').at(-1).args;
  assert.equal(sx, 0);
  assert.ok(Math.abs(sy + sh - 800) < 1e-8);
  assert.ok(Math.abs(sh - 800 / 3) < 1e-8);
  await element('postcardForm').handlers.submit({ preventDefault() {} });
  const details = JSON.parse(requests.find(request => request.options?.method === 'POST').options.body.values.details);
  assert.equal(details.cropZoom, 3);
  assert.equal(details.cropX, 0);
  assert.equal(details.cropY, 100);
  element('cardPhoto').handlers.change();
  const [resetX, resetY, resetWidth, resetHeight] = calls.filter(call => call.type === 'image').at(-1).args;
  assert.ok(Math.abs(resetX * 2 + resetWidth - 1200) < 1e-8);
  assert.ok(Math.abs(resetY * 2 + resetHeight - 800) < 1e-8);
  target.handlers.click({ detail: 1 });
  assert.equal(calls.filter(call => call.type === 'click' && call.id === 'cardPhoto').length, 2);
});

test('pinches and pans with touch and supports keyboard adjustment', () => {
  const { element, calls } = postcardEditor();
  const target = element('photoTarget');
  const pointer = (id, x, y) => ({ pointerId: id, pointerType: 'touch', clientX: x, clientY: y });
  element('cardPhoto').files = [{ width: 1200, height: 800 }];
  element('cardPhoto').handlers.change();
  target.handlers.pointerdown(pointer(1, 365, 355));
  target.handlers.pointerdown(pointer(2, 565, 355));
  target.handlers.pointermove(pointer(2, 765, 355));
  let image = calls.filter(call => call.type === 'image').at(-1).args;
  assert.ok(Math.abs(image[3] - 400) < 1e-8);
  target.handlers.pointermove(pointer(2, 665, 355));
  image = calls.filter(call => call.type === 'image').at(-1).args;
  assert.ok(Math.abs(image[3] - 800 / 1.5) < 1e-8);
  target.handlers.pointerup(pointer(2, 665, 355));
  target.handlers.pointermove(pointer(1, 405, 355));
  target.handlers.pointerup(pointer(1, 405, 355));
  const dragged = calls.filter(call => call.type === 'image').at(-1).args;
  assert.ok(dragged[0] < image[0]);
  let prevented = false;
  target.handlers.keydown({ key: '-', preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  image = calls.filter(call => call.type === 'image').at(-1).args;
  assert.ok(image[3] > dragged[3]);
});

test('prefills the selected race date and allows editing it', () => {
  const { element, calls } = postcardEditor();
  assert.equal(element('cardDate').value, '8. januára 2027');
  assert.ok(calls.some(call => call.text === '8. januára 2027' && call.x === 84 && call.y === 335));

  element('gStops').handlers.click({ target: { closest: () => ({ dataset: { i: '1' } }) } });
  assert.equal(element('cardDate').value, '31. januára 2027');
  element('cardDate').value = '1. februára 2027';
  element('cardDate').handlers.input();
  assert.ok(calls.some(call => call.text === '1. februára 2027' && call.x === 84 && call.y === 335));
});

test('draws distance and editable pace on the postcard', () => {
  const { element, calls } = postcardEditor();
  calls.length = 0;
  element('cardPace').value = '5:12';
  element('cardPace').handlers.input();
  assert.ok(calls.some(call => call.text === '42,195' && call.y === 1355));
  assert.ok(calls.some(call => call.text === '5:12' && call.y === 1355));
});

test('draws the diary title only in the upper right', () => {
  const { calls } = postcardEditor();
  const titles = calls.filter(call => call.text === "ŠIMI'S RUNNING DIARY");
  assert.equal(titles.length, 1);
  assert.equal(titles[0].x, 1000);
  assert.equal(titles[0].y, 90);
});

test('draws the stamp, postmark and postal code in the lower right', () => {
  const { calls } = postcardEditor();
  assert.ok(calls.some(call => call.type === 'translate' && call.x === 785 && call.y === 1430));
  assert.ok(calls.some(call => call.type === 'translate' && call.x === 795 && call.y === 1650));
  assert.ok(calls.some(call => call.text === '85951' && call.x === 790 && call.y === 1710));
  assert.ok(calls.some(call => call.text === 'PSČ' && call.x === 790 && call.y === 1685));
});

test('draws the signature without the footer slogan', () => {
  const { calls } = postcardEditor();
  const signature = calls.find(call => call.text === 's láskou, Šimi ♡');
  assert.equal(signature.x, 84);
  assert.ok(signature.y < 1720);
  assert.ok(!calls.some(call => call.text === 'ONE CITY. ONE MARATHON. ONE STORY.'));
});

test('preserves line breaks and blank lines in the message', () => {
  const { element, calls } = postcardEditor();
  const message = 'Prvý riadok\n\nTretí riadok\nŠtvrtý\nPiaty';
  calls.length = 0;
  element('cardMessage').value = message;
  element('cardMessage').handlers.input();
  assert.equal(element('cardMessage').value, message);
  const lines = calls.filter(call => typeof call.text === 'string' && call.x === 84 && call.y >= 1500 && call.y < 1660);
  assert.deepEqual(lines.map(call => call.text), ['Prvý riadok', '', 'Tretí riadok', 'Štvrtý', 'Piaty']);
  assert.deepEqual(lines.map(call => call.y), [1500, 1532, 1564, 1596, 1628]);
});

test('draws white writing lines that follow the message line spacing', () => {
  const { element, calls } = postcardEditor();
  for (const [message, expected] of [['', [1538, 1578, 1618, 1658]], ['a\nb\nc\nd\ne', [1530, 1562, 1594, 1626, 1658]]]) {
    calls.length = 0;
    element('cardMessage').value = message;
    element('cardMessage').handlers.focus();
    const rules = calls.filter(call => call.type === 'rect' && call.color === 'rgba(255,255,255,.55)');
    assert.deepEqual(rules.map(rule => rule.y), expected);
    assert.ok(rules.every(rule => rule.x === 84 && rule.width === 590));
  }
});

test('wraps a single message into at most four lines without losing long words', () => {
  const { element, calls } = postcardEditor();
  const message = 'A long marathon story ' + 'W'.repeat(150);
  calls.length = 0;
  element('cardMessage').value = message;
  element('cardMessage').handlers.input();
  const lines = calls.filter(call => call.text && call.x === 84 && call.y >= 1500 && call.y <= 1620);
  assert.ok(lines.length > 1 && lines.length <= 4);
  assert.equal(lines.map(line => line.text).join('').replace(/\s/g, ''), message.replace(/\s/g, ''));
});
