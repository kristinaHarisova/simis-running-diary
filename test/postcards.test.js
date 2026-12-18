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
  element('storyCanvas').toBlob = callback => callback({ type: 'image/png' });
  element('postcardForm').reset = () => {};
  element('modal').hidden = true;
  element('finishModal').hidden = true;
  const document = {
    activeElement: null,
    body: { style: {} },
    fonts: { ready: options.fontsReady || new Promise(() => {}) },
    createElement: tag => {
      const item = element(`${tag}-${Object.keys(elements).length}`);
      return item;
    },
    querySelector: selector => element(selector.slice(1))
  };
  const window = {};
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
    FormData: class {
      constructor() { this.values = {}; }
      append(key, value) { this.values[key] = value; }
    },
    Path2D: class { constructor(data) { this.data = data; } },
    addEventListener() {},
    fetch: options.fetch || (async () => ({ ok: true, json: async () => [] })),
    alert: options.alert, setTimeout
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

test('restores the latest editable postcard and ignores stale responses', async () => {
  const pending = [];
  const { element } = postcardEditor({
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
  assert.equal(element('cropX').value, '10');
  assert.equal(element('cropY').value, '90');
  assert.equal(element('cropZoom').value, '2');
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
  assert.equal(element('shareCard').hidden, true);
});

test('shares the saved PNG through the device share sheet', async () => {
  const shared = [];
  class File {
    constructor(parts, name, options) { this.parts = parts; this.name = name; this.type = options.type; }
  }
  const { element } = postcardEditor({
    fontsReady: Promise.resolve(), File,
    navigator: {
      canShare: ({ files }) => files.length === 1 && files[0].type === 'image/png',
      share: data => { shared.push(data); return Promise.resolve(); }
    }
  });
  element('cardPhoto').files = [{ width: 1200, height: 800 }];
  element('cardPhoto').handlers.change();
  await element('postcardForm').handlers.submit({ preventDefault() {} });
  assert.equal(element('shareCard').hidden, false);
  const pending = element('shareCard').handlers.click();
  assert.equal(shared.length, 1);
  assert.equal(shared[0].files[0].name, 'pohladnica.png');
  assert.equal(shared[0].files[0].parts[0].type, 'image/png');
  await pending;
  element('modal').handlers.click({ target: { closest: () => true } });
  assert.equal(element('shareCard').hidden, true);
});

test('keeps the download fallback when file sharing is unsupported', async () => {
  class File { constructor(parts, name, options) { this.type = options.type; } }
  const { element } = postcardEditor({
    fontsReady: Promise.resolve(), File,
    navigator: { canShare: () => false, share() {} }
  });
  element('cardPhoto').files = [{ width: 1200, height: 800 }];
  element('cardPhoto').handlers.change();
  await element('postcardForm').handlers.submit({ preventDefault() {} });
  assert.equal(element('shareCard').hidden, true);
  assert.equal(element('downloadCard').hidden, false);
  assert.match(element('cardStatus').textContent, /zo súborov do Fotiek/);
});

test('reports share failures but not cancellation', async () => {
  let failure = Object.assign(new Error('Cancelled'), { name: 'AbortError' });
  const { element } = postcardEditor({
    fontsReady: Promise.resolve(), File: class {},
    navigator: { canShare: () => true, share: async () => { throw failure; } }
  });
  element('cardPhoto').files = [{ width: 1200, height: 800 }];
  element('cardPhoto').handlers.change();
  await element('postcardForm').handlers.submit({ preventDefault() {} });
  const previousStatus = element('cardStatus').textContent;
  await element('shareCard').handlers.click();
  assert.equal(element('cardStatus').textContent, previousStatus);
  failure = new Error('Share failed');
  await element('shareCard').handlers.click();
  assert.match(element('cardStatus').textContent, /Zdieľanie sa nepodarilo/);
  assert.equal(element('downloadCard').hidden, false);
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

test('draws the selected city stamp motif on the background even with a photo', () => {
  const { element, calls } = postcardEditor();
  const motifs = [];
  for (const id of ['0', '1']) {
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
  }
  assert.notEqual(motifs[0], motifs[1]);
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

test('zooms and positions the crop within the image and resets it for a new photo', () => {
  const { element, calls } = postcardEditor();
  element('cardPhoto').files = [{ width: 1200, height: 800 }];
  element('cardPhoto').handlers.change();
  assert.equal(element('cropButton').hidden, false);
  element('cropButton').handlers.click();
  assert.equal(element('cropPanel').hidden, false);

  element('cropZoom').value = '2';
  element('cropX').value = '100';
  element('cropY').value = '0';
  calls.length = 0;
  element('cropZoom').handlers.input();
  const [sx, sy, sw, sh] = calls.find(call => call.type === 'image').args;
  assert.equal(sx + sw, 1200);
  assert.equal(sy, 0);
  assert.ok(sw < 600);
  assert.equal(sh, 400);

  element('cardPhoto').handlers.change();
  assert.equal(element('cropX').value, '50');
  assert.equal(element('cropY').value, '50');
  assert.equal(element('cropZoom').value, '1');
  assert.equal(element('cropPanel').hidden, true);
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
