'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const p = require('../src/press.js');
const raster = require('../src/raster.js');
const media = require('../src/media.js');

const settings = overrides => ({ ...p.defaults(), drift: 0, texture: 0, contrast: 0, ...overrides });
const flat = (w, h, value = 130) => new Uint8Array(w * h * 3).fill(value);
const tonal = (screen, v = 130) => p.separate(flat(517, 503, v), 517, 503, settings({ screen, count: 3 }));
const rgb = (...list) => new Uint8Array(list.flat());
const colors = rgb([0, 68, 255], [255, 21, 0], [255, 255, 255], [0, 0, 0], [255, 255, 0]);

test('defaults are fresh and independently mutable', () => {
  const a = p.defaults(), b = p.defaults();
  a.inks[0].angle = -50;
  assert.notEqual(a.inks[0].angle, b.inks[0].angle);
  assert.equal(p.validate(b), b);
});
test('physical dimensions round to hundredths of a millimeter', () => {
  assert.equal(p.mm(1800, 300), 152.4);
  assert.equal(p.mm(2250, 300), 190.5);
  assert.equal(p.mm(1, 600), 0.04);
});
test('RGB channels are read in display order', () => assert.deepEqual(p.rgb('#41FA09'), [65, 250, 9]));
test('noise is a deterministic per-coordinate and per-plate value', () => {
  const n = p.noise(451, 903, 3);
  assert(0 <= n && n < 1);
  assert.equal(n, p.noise(451, 903, 3));
  assert.notEqual(n, p.noise(451, 903, 2));
});
test('limits admit 12 megapixels but reject long axes or non-integers', () => {
  assert.deepEqual(p.dimensions(4000, 3000), { width: 4000, height: 3000 });
  for (const args of [[4001, 3000], [8193, 10], [0, 1], [1, -1], [4.2, 2], [Infinity, 2], [NaN, 1]]) {
    assert.throws(() => p.dimensions(...args), /dimensions/);
  }
});
for (const [key, value] of Object.entries({
  count: 4, separation: 'raw', contrast: Infinity, balance: -101, screen: 'fake', size: 3,
  drift: 21, paper: 'toString', texture: -1, ppi: 1201, inks: [], extra: null
})) {
  test('invalid setting rejected: ' + key, () => assert.throws(() => p.validate(settings({ [key]: value })), /settings/));
}
for (const [key, value] of Object.entries({ color: '#12efAB', density: -1, x: 44, y: -41, angle: -92, unknown: true })) {
  test('invalid plate field rejected: ' + key, () => {
    const s = settings(); s.inks[2][key] = value; assert.throws(() => p.validate(s), /ink/);
  });
}

test('pure RGB accents, white paper and black key survive separation', () => {
  const [a, b] = p.separate(colors, 5, 1, settings({ screen: 'solid' }));
  assert.deepEqual(Array.from(a).slice(0, 4), [255, 0, 0, 255]);
  assert.deepEqual(Array.from(b).slice(0, 4), [0, 255, 0, 186]);
});
test('yellow moves from the warm plate to the third ink in three-color mode', () => {
  const [a, b, c] = p.separate(colors, 5, 1, settings({ count: 3, screen: 'solid' }));
  assert.equal(a[4], 0); assert(b[4] < 70); assert.equal(c[4], 255);
});
test('tonal separation maps equal brightness colors to the same masks', () => {
  const pixels = rgb([183, 0, 0], [0, 54, 0]);
  const tone = p.separate(pixels, 2, 1, settings({ separation: 'tone', screen: 'solid' }));
  const color = p.separate(pixels, 2, 1, settings({ separation: 'color', screen: 'solid' }));
  assert(tone.every(m => m[0] === m[1]));
  assert(color.some(m => m[0] !== m[1]));
});
test('positive balance trades plate 1 for plate 2', () => {
  const [a, b] = p.separate(flat(1, 1), 1, 1, settings({ screen: 'solid', balance: 52 }));
  const [c, d] = p.separate(flat(1, 1), 1, 1, settings({ screen: 'solid' }));
  assert(a[0] < c[0] && b[0] > d[0]);
});
test('contrast steepens the middle without inking white', () => {
  const a = p.separate(flat(1, 1), 1, 1, settings({ screen: 'solid', contrast: 80 }));
  const b = p.separate(flat(1, 1), 1, 1, settings({ screen: 'solid' }));
  assert(a[0][0] < b[0][0] && a[1][0] > b[1][0]);
  const blanks = p.separate(flat(2, 2, 255), 2, 2, settings({ contrast: -80 }));
  assert(blanks.every(m => m.every(v => v === 0)));
});
test('density zero disables a plate without changing the others', () => {
  const s = settings({ count: 3 });
  const before = p.separate(flat(12, 9), 12, 9, s);
  s.inks[1].density = 0;
  const after = p.separate(flat(12, 9), 12, 9, s);
  assert.equal(p.coverage(after[1]), 0);
  assert.deepEqual(after[0], before[0]); assert.deepEqual(after[2], before[2]);
});
test('offsets compose and clip without wrapping to the next row', () => {
  const s = settings({ count: 3, drift: 5, screen: 'solid' });
  Object.assign(s.inks[1], { x: -4, y: 2 });
  assert.deepEqual(p.shift(s.inks[1], 1, 5), { x: 1, y: 0 });
  assert.deepEqual(p.shift(s.inks[2], 2, 5), { x: -3, y: 5 });
  const a = p.separate(flat(3, 2, 0), 3, 2, s);
  assert.deepEqual([...a[1]], [0, 186, 186, 0, 186, 186]);
  assert.equal(p.coverage(a[2]), 0);
});
for (const screen of ['dots', 'lines', 'grain']) {
  test(screen + ' uses reproducible binary masks', () => {
    const masks = tonal(screen);
    assert(masks.every(a => a.includes(255) && a.includes(0) && a.every(v => v === 255 || v === 0)));
    assert.deepEqual(masks, tonal(screen));
  });
  test(screen + ' coverage follows the unscreened tone curve', () => {
    const masks = tonal(screen), model = tonal('solid');
    for (let i = 0; i < 3; i++) assert(Math.abs(p.coverage(masks[i]) - p.coverage(model[i])) < 1.5);
  });
}
test('changing pitch or angle changes an actual screen', () => {
  const s = settings(), pixels = flat(91, 76);
  const get = () => p.separate(pixels, 91, 76, s)[0];
  const first = get(); s.size = 22;
  const second = get(); s.inks[0].angle = -62;
  assert.notDeepEqual(first, second); assert.notDeepEqual(second, get());
});
test('proof multiplies pigment colors and leaves unprinted paper unaltered', () => {
  const s = settings({ paper: 'white' });
  s.inks[0].color = '#FF8080'; s.inks[1].color = '#8080FF';
  const proof = p.composite([Uint8Array.of(0, 255, 255), Uint8Array.of(0, 0, 255)], 3, 1, s);
  assert.deepEqual([...proof], [255, 255, 255, 255, 128, 128, 128, 64, 128]);
});
test('paper texture changes the proof, never the plates', () => {
  const s = settings(), pixels = flat(30, 22);
  const masks = p.separate(pixels, 30, 22, s);
  const proof = () => p.composite(masks, 30, 22, s);
  const before = proof();
  s.texture = 50; s.paper = 'kraft';
  assert.notDeepEqual(proof(), before);
  assert.deepEqual(proof(), proof()); assert.deepEqual(masks, p.separate(pixels, 30, 22, s));
});
test('malformed arrays and bogus preview scaling are rejected', () => {
  assert.throws(() => p.separate(flat(2, 2), 5, 5, settings()), /source/);
  assert.throws(() => p.separate(flat(2, 2), 2, 2, settings(), 0), /scale/);
  assert.throws(() => p.composite([new Uint8Array(2)], 2, 1, settings()), /plates/);
});
test('raster queue replaces source and preserves RGBA alpha', async () => {
  const run = raster(p);
  await run({ action: 'load', image: { width: 5, height: 1, pixels: colors } });
  const s = settings({ screen: 'solid' });
  const preview = plate => run({ action: 'preview', plate, settings: s });
  const source = await preview('source');
  assert.deepEqual([...source.rgba.slice(0, 4)], [0, 68, 255, 255]);
  const black = await preview(0);
  assert.deepEqual([...black.rgba.slice(0, 4)], [0, 0, 0, 255]);
  const proof = await preview('composite');
  s.inks[0].color = '#FFFFFF';
  assert.notDeepEqual((await preview('composite')).rgba, proof.rgba);
  await run({ action: 'load', image: { width: 1, height: 1, pixels: flat(1, 1, 255) } });
  assert.equal((await preview(0)).coverage, 0);
});
test('JPEG SOF preflight supports progressive images without decoding pixels', () => {
  const b = Uint8Array.of(255, 216, 255, 224, 0, 4, 0, 0, 255, 194, 0, 8, 8, 0, 80, 1, 0, 3);
  assert.deepEqual(media.identify(b), { width: 256, height: 80, type: 'image/jpeg' });
});
test('WebP preflight reads VP8X, VP8 and VP8L sizes; rejects animations', () => {
  const b = Buffer.alloc(32);
  b.write('RIFF'); b.write('WEBPVP8X', 8); b[24] = 54; b[27] = 89;
  assert.deepEqual(media.identify(b), { width: 55, height: 90, type: 'image/webp' });
  b[20] = 2; assert.throws(() => media.identify(b), /animation/);
  b.write('VP8L', 12); b[20] = 47; b.writeUInt32LE(120 | (238 << 14), 21);
  assert.deepEqual(media.identify(b), { width: 121, height: 239, type: 'image/webp' });
  b.write('VP8 ', 12); b.writeUIntLE(0x2a019d, 23, 3); b.writeUInt16LE(10, 26); b.writeUInt16LE(11, 28);
  assert.deepEqual(media.identify(b), { width: 10, height: 11, type: 'image/webp' });
});
test('unsupported image and truncated JPEG are rejected', () => {
  for (const b of [Buffer.from('<svg xmlns="x"/>'), Buffer.alloc(4), Buffer.from('ffd8ffeaffff000000000000', 'hex')])
    assert.throws(() => media.identify(b), /image/);
});
