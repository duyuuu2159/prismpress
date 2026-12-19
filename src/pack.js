/* PrismPress • lossless, self-contained projects and production files.
 * Formats deliberately use a small, inspectable subset of PNG and ZIP. */
function createPack(press) {
  'use strict';
  const { check, dimensions, validate, exactShape, LIMIT } = press;
  const utf8 = new TextEncoder();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const signature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
  const dataPrefix = 'data:image/png;base64,';
  const word = n => Uint8Array.of(n >>> 24, n >>> 16, n >>> 8, n);
  const view = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const stringify = data => utf8.encode(JSON.stringify(data, null, 2) + '\n');
  const plateName = i => 'plate-0' + (i + 1) + '.png';
  const crcTable = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let x = i;
    for (let b = 0; b < 8; b++) x = (x & 1) ? (x >>> 1) ^ 0xedb88320 : x >>> 1;
    crcTable[i] = x;
  }

  function crc32(data) {
    let sum = 0xffffffff;
    for (const v of data) sum = (sum >>> 8) ^ crcTable[(sum ^ v) & 255];
    return (sum ^ 0xffffffff) >>> 0;
  }

  function checksum(data) {
    return crc32(data).toString(16).toUpperCase().padStart(8, '0');
  }

  function join(...parts) {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let i = 0;
    for (const part of parts) { out.set(part, i); i += part.length; }
    return out;
  }

  async function deflate(bytes) {
    const compressed = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
    return new Uint8Array(await new Response(compressed).arrayBuffer());
  }

  async function inflate(bytes, expected) {
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
    const pixels = new Uint8Array(expected);
    let offset = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > expected) {
        await reader.cancel();
        throw new Error('source');
      }
      pixels.set(value, offset);
      offset += value.length;
    }
    check(offset === expected, 'source');
    return pixels;
  }

  function chunk(tag, bytes) {
    const body = join(utf8.encode(tag), bytes);
    return join(word(bytes.length), body, word(crc32(body)));
  }

  async function png(pixels, width, height, ppi, gray = false) {
    dimensions(width, height);
    check(Number.isInteger(ppi) && ppi >= 72 && ppi <= 1200, 'ppi');
    const stride = width * (gray ? 1 : 3);
    check(pixels instanceof Uint8Array && pixels.length === stride * height, 'pixels');
    const raw = new Uint8Array((stride + 1) * height);
    for (let y = 0; y < height; y++) {
      const to = (stride + 1) * y + 1;
      const from = stride * y;
      if (gray) {
        // Positive separations: a pixel at full coverage prints black.
        for (let x = 0; x < stride; x++) raw[to + x] = 255 - pixels[from + x];
      } else raw.set(pixels.subarray(from, from + stride), to);
    }
    const density = word(Math.round(ppi / 0.0254));
    return join(signature,
      chunk('IHDR', join(word(width), word(height), Uint8Array.of(8, gray ? 0 : 2, 0, 0, 0))),
      chunk('pHYs', join(density, density, Uint8Array.of(1))),
      chunk('IDAT', await deflate(raw)),
      chunk('IEND', new Uint8Array(0)));
  }

  // Decoder only for our own RGB project payload. No remote URLs, optional
  // chunks, profiles, arbitrary bit depths, image filters or interlacing.
  async function readSource(bytes, width, height) {
    dimensions(width, height);
    check(signature.every((v, i) => v === bytes[i]), 'source');
    let pos = 8, compressed;
    const dv = view(bytes);
    for (const tag of ['IHDR', 'pHYs', 'IDAT', 'IEND']) {
      check(pos + 12 <= bytes.length, 'source');
      const length = dv.getUint32(pos);
      const end = pos + 8 + length;
      check(end + 4 <= bytes.length &&
        decoder.decode(bytes.subarray(pos + 4, pos + 8)) === tag &&
        dv.getUint32(end) === crc32(bytes.subarray(pos + 4, end)), 'source');
      const data = bytes.subarray(pos + 8, end);
      if (tag === 'IHDR') check(length === 13 && view(data).getUint32(0) === width &&
          view(data).getUint32(4) === height && data[8] === 8 && data[9] === 2 &&
          data[10] === 0 && data[11] === 0 && data[12] === 0, 'source');
      if (tag === 'pHYs') check(length === 9 && data[8] === 1, 'source');
      if (tag === 'IDAT') compressed = data;
      if (tag === 'IEND') check(length === 0, 'source');
      pos = end + 4;
    }
    check(pos === bytes.length, 'source');
    const stride = width * 3;
    const raw = await inflate(compressed, (stride + 1) * height);
    const pixels = new Uint8Array(stride * height);
    for (let y = 0; y < height; y++) {
      const row = (stride + 1) * y;
      check(raw[row] === 0, 'source');
      pixels.set(raw.subarray(row + 1, row + stride + 1), stride * y);
    }
    return pixels;
  }

  function toBase64(bytes) {
    const parts = [];
    for (let i = 0; i < bytes.length; i += 24576) {
      parts.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))));
    }
    return parts.join('');
  }

  function fromBase64(text) {
    check(text.length % 4 === 0 && !/[^A-Za-z0-9+/=]/.test(text), 'source');
    const binary = atob(text);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < out.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  }

  function checkName(name) {
    check(typeof name === 'string' && name.trim() && name.length <= 64 &&
      !/[\x00-\x1f\x7f]/.test(name), 'name');
    return name;
  }

  function basename(name) {
    let stem = name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').trim().replace(/[. ]+$/g, '');
    if (!stem) stem = 'PrismPress';
    if (/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i.test(stem)) stem = '_' + stem;
    return stem;
  }

  async function project(doc) {
    const { name, settings, width, height, pixels } = doc;
    validate(settings);
    checkName(name);
    const source = dataPrefix + toBase64(await png(pixels, width, height, settings.ppi));
    return stringify({ format: 'PrismPress', version: 1, name, width, height, settings, source });
  }

  async function openProject(bytes) {
    check(bytes instanceof Uint8Array && bytes.length <= LIMIT.project, 'projectSize');
    const obj = JSON.parse(decoder.decode(bytes));
    check(exactShape(obj, { format: 0, version: 0, name: 0, width: 0, height: 0, settings: 0, source: 0 }) &&
      obj.format === 'PrismPress' && obj.version === 1 && typeof obj.source === 'string' &&
      obj.source.startsWith(dataPrefix), 'project');
    const { name, settings, width, height, source } = obj;
    checkName(name);
    validate(settings);
    dimensions(width, height);
    const pixels = await readSource(fromBase64(source.slice(dataPrefix.length)), width, height);
    return { name, settings, width, height, pixels };
  }

  // Store PNGs without recompression. Fixed DOS timestamp: 1980-01-01 00:00.
  // Entry names are internal constants, never derived from user paths.
  function zip(entries) {
    const local = [], central = [];
    let offset = 0, size = 0;
    const u16 = n => Uint8Array.of(n, n >>> 8);
    const u32 = n => Uint8Array.of(n, n >>> 8, n >>> 16, n >>> 24);
    for (const [name, data] of Object.entries(entries)) {
      check(/^[a-z0-9][a-z0-9.-]*$/.test(name) && data instanceof Uint8Array, 'entry');
      const file = utf8.encode(name);
      const meta = join(u16(20), u16(0), u16(0), u16(0), u16(33), u32(crc32(data)),
        u32(data.length), u32(data.length), u16(file.length), u16(0));
      const header = join(u32(0x04034b50), meta, file);
      local.push(header, data);
      const index = join(u32(0x02014b50), u16(20), meta, u16(0), u16(0), u16(0),
        u32(0), u32(offset), file);
      central.push(index);
      offset += header.length + data.length;
      size += index.length;
    }
    const count = u16(central.length);
    return join(...local, ...central, u32(0x06054b50), u16(0), u16(0), count, count,
      u32(size), u32(offset), u16(0));
  }

  function manifest(doc, plates, entries) {
    const { width, height, name, settings } = doc;
    const { ppi } = settings;
    return {
      format: 'PrismPress press kit', version: 1, name, width, height, ppi,
      widthMM: press.mm(width, ppi), heightMM: press.mm(height, ppi),
      paper: press.papers[settings.paper], settings,
      plates: plates.map((p, i) => ({
        file: plateName(i), ink: settings.inks[i].color, coveragePercent: press.coverage(p),
        offsetPX: press.shift(settings.inks[i], i, settings.drift)
      })),
      files: Object.fromEntries(Object.entries(entries).map(([k, v]) =>
        [k, { bytes: v.length, crc32: checksum(v) }]))
    };
  }

  async function output(doc, kind, progress = () => {}) {
    const { name, settings: s, width: w, height: h, pixels } = doc;
    const stem = basename(checkName(name));
    if (kind === 'project') return { name: stem + '.prismpress.json', bytes: await project(doc), type: 'application/json' };
    check(kind === 'composite' || kind === 'kit' ||
      (Number.isInteger(kind) && kind >= 0 && kind < s.count), 'export');
    progress(10);
    const plates = press.separate(pixels, w, h, s);
    progress(35);
    if (Number.isInteger(kind)) return {
      name: stem + '-' + plateName(kind), bytes: await png(plates[kind], w, h, s.ppi, true), type: 'image/png'
    };
    const proof = await png(press.composite(plates, w, h, s), w, h, s.ppi);
    if (kind === 'composite') return { name: stem + '-composite.png', bytes: proof, type: 'image/png' };
    progress(60);
    const entries = { 'composite.png': proof };
    for (let i = 0; i < plates.length; i++) {
      entries[plateName(i)] = await png(plates[i], w, h, s.ppi, true);
    }
    progress(80);
    entries['project.prismpress.json'] = await project(doc);
    entries['manifest.json'] = stringify(manifest(doc, plates, entries));
    progress(95);
    return { name: stem + '-press-kit.zip', bytes: zip(entries), type: 'application/zip' };
  }

  return Object.freeze({ crc32, checksum, png, project, openProject, basename, zip, output, manifest });
}

if (typeof module !== 'undefined') module.exports = createPack(require('./press.js'));
