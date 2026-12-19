'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const p = require('../src/press.js');
const pack = require('../src/pack.js');
const media = require('../src/media.js');
const { verify, readPNG, readZip } = require('../tools/verify.cjs');

function fixture(screen = 'dots', count = 2) {
  const pixels = Uint8Array.from({ length: 83 * 57 * 3 }, (_, i) => (i * 29 + Math.floor(i / 17)) % 256);
  return { pixels, width: 83, height: 57, name: '山林 & Sea', settings: { ...p.defaults(), screen, count } };
}
const json = obj => Buffer.from(JSON.stringify(obj));
const parse = bytes => JSON.parse(Buffer.from(bytes).toString());

test('CRC-32 matches the standard check string and an empty input', () => {
  assert.equal(pack.checksum(Buffer.from('123456789')), 'CBF43926');
  assert.equal(pack.crc32(new Uint8Array()), 0);
});
test('PNG codec emits exact RGB values and physical dimensions', async () => {
  const info = fixture();
  const b = await pack.png(info.pixels, 83, 57, 600);
  assert.deepEqual(media.identify(b), { type: 'image/png', width: 83, height: 57 });
  const decoded = readPNG(b);
  assert.equal(decoded.ppm, 23622); assert.equal(decoded.channels, 3);
  assert(decoded.pixels.equals(info.pixels));
});
test('gray export inverts coverage so solid ink prints black', async () => {
  const result = readPNG(await pack.png(Uint8Array.of(0, 1, 64, 127, 255), 5, 1, 300, true));
  assert.equal(result.channels, 1);
  assert.deepEqual([...result.pixels], [255, 254, 191, 128, 0]);
});
test('PNG rejects invalid arrays, resolution and broken chunk checksums', async () => {
  await assert.rejects(pack.png(Uint8Array.of(0), 2, 1, 300), /pixels/);
  await assert.rejects(pack.png(Uint8Array.of(0), 1, 1, 0, true), /ppi/);
  const img = await pack.png(Uint8Array.of(1, 2, 3), 1, 1, 144);
  img[20] ^= 1;
  assert.throws(() => readPNG(img), /png-crc/);
});
test('PNG preflight rejects animated and oversized rasters', async () => {
  const img = Buffer.from(await pack.png(Uint8Array.of(0, 4, 7), 1, 1, 72));
  img.write('acTL', 37);
  assert.throws(() => media.identify(img), /animation/);
  img.writeUInt32BE(8193, 16);
  assert.throws(() => media.identify(img), /dimensions/);
});
test('v1 projects embed actual pixels, full settings and a Unicode title', async () => {
  const source = fixture('lines', 3);
  const data = await pack.project(source);
  assert.match(parse(data).source, /^data:image\/png;base64,iVBOR/);
  assert.deepEqual(await pack.openProject(data), source);
});
test('paths and reserved device names do not become suggested output paths', () => {
  assert.equal(pack.basename('CON'), '_CON');
  assert.equal(pack.basename('........'), 'PrismPress');
  assert.equal(pack.basename('a/b:c\\d.png'), 'a-b-c-d.png');
  assert.equal(pack.basename('海边 '), '海边');
});
const damaged = {
  legacy: a => { a.version = 0; },
  remote: a => { a.source = 'https://invalid.invalid/photo'; },
  oversized: a => { a.width = 1000000; },
  mismatched: a => { a.height = 28; },
  malformed: a => { a.source = a.source.slice(0, -3); },
  badSourceCRC: a => {
    const bytes = Buffer.from(a.source.split(',')[1], 'base64'); bytes[70] ^= 0x40;
    a.source = 'data:image/png;base64,' + bytes.toString('base64');
  },
  extra: a => { a.nested = 1; },
  palette: a => { a.settings.inks[0].color = '#00000000'; },
  name: a => { a.name = 'line\nbreak'; },
  screen: a => { a.settings.screen = 'future'; },
  dimensions: a => { a.width = '83'; }
};
for (const [label, breakFile] of Object.entries(damaged)) {
  test('project decoder rejects ' + label, async () => {
    const obj = parse(await pack.project(fixture()));
    breakFile(obj); await assert.rejects(pack.openProject(json(obj)));
  });
}
for (const count of [2, 3]) for (const screen of p.screens) {
  test(count + '-ink ' + screen + ' kit verifies and all standalone PNGs match', async () => {
    const data = fixture(screen, count);
    const kit = await pack.output(data, 'kit');
    const audit = await verify(kit.bytes);
    assert.equal(audit.plates, count); assert.equal(audit.mode, screen);
    assert.equal(audit.checkedPixels, 83 * 57 * (count + 1));
    const files = readZip(kit.bytes);
    assert(files['composite.png'].equals((await pack.output(data, 'composite')).bytes));
    const manifest = parse(files['manifest.json']);
    assert.equal(manifest.widthMM, p.mm(83, 300));
    for (let i = 0; i < count; i++) {
      const record = manifest.plates[i];
      assert(files[record.file].equals((await pack.output(data, i)).bytes));
      assert.equal(record.coveragePercent, audit.coveragePercent[i]);
      assert.deepEqual(record.offsetPX, p.shift(data.settings.inks[i], i, data.settings.drift));
    }
    assert.deepEqual(await pack.openProject(files['project.prismpress.json']), data);
  });
}
test('archives reject unsafe entry names, duplicate metadata and truncated data', async () => {
  assert.throws(() => pack.zip({ '../project': Uint8Array.of(1) }), /entry/);
  const { bytes } = await pack.output(fixture(), 'kit');
  assert.throws(() => readZip(bytes.slice(0, -1)), /directory/);
  const changed = bytes.slice(); changed[50] ^= 64;
  assert.throws(() => readZip(changed), /entry-crc/);
  const dir = bytes.slice(); dir[dir.length - 12] = 1;
  assert.throws(() => readZip(dir), /entries/);
});
test('verifier rejects altered manifest even if archive CRC is updated', async () => {
  const files = readZip((await pack.output(fixture(), 'kit')).bytes);
  const meta = parse(files['manifest.json']);
  meta.widthMM = 0; files['manifest.json'] = json(meta);
  await assert.rejects(verify(pack.zip(files)), /manifest/);
});
for (const [file, expected] of [['composite.png', /wrong-composite/], ['plate-01.png', /wrong-plate/]]) {
  test('pixel audit catches replaced ' + file + ' even with consistent checksums', async () => {
    const files = readZip((await pack.output(fixture(), 'kit')).bytes);
    const meta = parse(files['manifest.json']);
    const channels = file.startsWith('plate') ? 1 : 3;
    const replacement = await pack.png(new Uint8Array(83 * 57 * channels), 83, 57, 300, channels === 1);
    files[file] = replacement;
    meta.files[file] = { bytes: replacement.length, crc32: pack.checksum(replacement) };
    files['manifest.json'] = json(meta);
    await assert.rejects(verify(pack.zip(files)), expected);
  });
}
test('unknown formats and inactive plates cannot be silently exported', async () => {
  for (const kind of ['jpeg', '0', -1, 2]) await assert.rejects(pack.output(fixture(), kind), /export/);
});
