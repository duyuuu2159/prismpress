/* Independent container and pixel checks. Reads in memory; never extracts.
 * Accepts only the narrow stored-ZIP / unfiltered-PNG profile we write. */
'use strict';
const fs = require('node:fs/promises');
const { inflateSync } = require('node:zlib');
const { isDeepStrictEqual } = require('node:util');
const pack = require('../src/pack.js');
const engine = require('../src/press.js');
const { check } = engine;
const MAX = 132000000;
const allowed = ['composite.png', 'plate-01.png', 'plate-02.png', 'plate-03.png',
  'project.prismpress.json', 'manifest.json'];

function readZip(input) {
  const b = Buffer.from(input.buffer, input.byteOffset, input.byteLength);
  check(b.length >= 22 && b.length <= MAX, 'kit-size');
  const end = b.length - 22;
  check(b.readUInt32LE(end) === 0x06054b50 && b.readUInt32LE(end + 4) === 0 &&
    b.readUInt16LE(end + 20) === 0, 'directory');
  const count = b.readUInt16LE(end + 10);
  check((count === 5 || count === 6) && b.readUInt16LE(end + 8) === count, 'entries');
  const directory = b.readUInt32LE(end + 16);
  check(b.readUInt32LE(end + 12) + directory === end, 'directory-size');
  const entries = {};
  let offset = 0, c = directory;
  for (let i = 0; i < count; i++) {
    check(c + 46 <= end && b.readUInt32LE(c) === 0x02014b50, 'index');
    check(offset + 30 <= directory && b.readUInt32LE(offset) === 0x04034b50, 'local');
    check(b.readUInt32LE(c + 42) === offset && b.subarray(c + 6, c + 32).equals(b.subarray(offset + 4, offset + 30)), 'header');
    check(b.readUInt32LE(c + 8) === 0 && b.readUInt16LE(c + 30) === 0 &&
      b.readUInt32LE(c + 32) === 0, 'profile');
    const length = b.readUInt16LE(c + 28);
    const name = b.subarray(c + 46, c + 46 + length);
    const key = name.toString('utf8');
    check(allowed.includes(key) && !entries[key] && name.equals(b.subarray(offset + 30, offset + 30 + length)), 'entry-name');
    const size = b.readUInt32LE(c + 20);
    check(size === b.readUInt32LE(c + 24), 'entry-length');
    offset += 30 + length;
    check(offset + size <= directory, 'entry-overrun');
    entries[key] = b.subarray(offset, offset + size);
    check(pack.crc32(entries[key]) === b.readUInt32LE(c + 16), 'entry-crc');
    offset += size;
    c += 46 + length;
  }
  check(offset === directory && c === end && entries['manifest.json'] && entries['project.prismpress.json'], 'directory-coverage');
  return entries;
}

function readPNG(input) {
  const b = Buffer.from(input.buffer, input.byteOffset, input.byteLength);
  check(b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a', 'png-magic');
  const chunks = {};
  let p = 8;
  for (const tag of ['IHDR', 'pHYs', 'IDAT', 'IEND']) {
    check(p + 12 <= b.length, 'png-length');
    const n = b.readUInt32BE(p), end = p + n + 8;
    check(end + 4 <= b.length && b.toString('latin1', p + 4, p + 8) === tag, 'png-chunk');
    check(pack.crc32(b.subarray(p + 4, end)) === b.readUInt32BE(end), 'png-crc');
    chunks[tag] = b.subarray(p + 8, end);
    p = end + 4;
  }
  const { IHDR, pHYs, IDAT, IEND } = chunks;
  check(p === b.length && IEND.length === 0 && IHDR.length === 13 && pHYs.length === 9, 'png-profile');
  const width = IHDR.readUInt32BE(0), height = IHDR.readUInt32BE(4);
  engine.dimensions(width, height);
  check(IHDR[8] === 8 && [0, 2].includes(IHDR[9]) && IHDR.readUIntBE(10, 3) === 0, 'png-format');
  const ppm = pHYs.readUInt32BE(0);
  check(pHYs[8] === 1 && pHYs.readUInt32BE(4) === ppm && ppm > 0, 'png-resolution');
  const channels = IHDR[9] === 2 ? 3 : 1, stride = width * channels;
  const expected = (stride + 1) * height;
  const { buffer: raw, engine: decoder } = inflateSync(IDAT, { maxOutputLength: expected, info: true });
  check(raw.length === expected && decoder.bytesWritten === IDAT.length, 'png-deflate');
  const pixels = Buffer.allocUnsafe(stride * height);
  for (let i = 0; i < height; i++) {
    const row = i * (stride + 1);
    check(raw[row] === 0, 'png-filter');
    raw.copy(pixels, i * stride, row + 1, row + 1 + stride);
  }
  return { width, height, ppm, channels, pixels };
}

async function verify(input) {
  const entries = readZip(input);
  const doc = await pack.openProject(entries['project.prismpress.json']);
  const { width, height, settings, pixels } = doc;
  const manifest = JSON.parse(entries['manifest.json'].toString('utf8'));
  delete entries['manifest.json'];
  check(Object.keys(entries).length === settings.count + 2, 'plate-count');
  const originals = engine.separate(pixels, width, height, settings);
  check(isDeepStrictEqual(manifest, pack.manifest(doc, originals, entries)), 'manifest');
  function read(name, channels) {
    check(entries[name], 'missing-image');
    const image = readPNG(entries[name]);
    check(image.width === width && image.height === height && channels === image.channels &&
      image.ppm === Math.round(settings.ppi / 0.0254), 'image-metadata');
    return image.pixels;
  }
  const masks = originals.map((original, i) => {
    const plate = read('plate-0' + (i + 1) + '.png', 1);
    for (let j = 0; j < plate.length; j++) {
      plate[j] = 255 - plate[j];
      if (plate[j] !== original[j]) throw new Error('wrong-plate');
    }
    return plate;
  });
  // Rebuild the proof from the decoded print files, not from the project masks.
  const composite = read('composite.png', 3);
  check(composite.equals(engine.composite(masks, width, height, settings)), 'wrong-composite');
  return {
    verified: true, width, height, ppi: settings.ppi, mode: settings.screen,
    plates: masks.length, coveragePercent: masks.map(engine.coverage),
    compositePixelsCRC32: pack.checksum(composite), checkedPixels: width * height * (masks.length + 1)
  };
}

if (require.main === module) {
  if (process.argv.length !== 3) {
    console.error('Usage: node tools/verify.cjs <press-kit.zip>');
    process.exitCode = 2;
  } else {
    const file = process.argv[2];
    (async () => {
      check((await fs.stat(file)).size <= MAX, 'size');
      console.log(JSON.stringify(await verify(await fs.readFile(file))));
    })().catch(error => {
      const reason = /^[a-z-]+$/.test(error.message) ? error.message : 'invalid-file';
      console.error('Not a valid PrismPress press kit: ' + reason);
      process.exitCode = 1;
    });
  }
}
module.exports = { verify, readZip, readPNG };
