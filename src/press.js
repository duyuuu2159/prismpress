/* PrismPress • dependency-free separation and proof engine.
 * The factory also runs in a Blob worker and under Node. Keep it pure. */
function createPress() {
  'use strict';

  const LIMIT = Object.freeze({ side: 8192, pixels: 12000000, file: 32000000, project: 52000000 });
  const palettes = [
    ['#1743D7', '#FF482A', '#FFBD14'],
    ['#202127', '#FE548E', '#FFBA29'],
    ['#254436', '#FF762F', '#89BE69'],
    ['#442497', '#009CAA', '#FFA3D2'],
    ['#132F51', '#CF9761', '#ED525C'],
    ['#722743', '#F395A2', '#E7A83D'],
    ['#222225', '#858683', '#C4C3BD']
  ];
  const papers = {
    ivory: '#FFF4DC', white: '#FFFFFF', fog: '#E6E8E4',
    blossom: '#FFDEDF', kraft: '#DAB887', mint: '#D6EFDE'
  };
  const screens = ['dots', 'lines', 'grain', 'solid'];
  const defaults = () => ({
    count: 2, separation: 'color', contrast: 16, balance: 0,
    screen: 'dots', size: 12, drift: 3, paper: 'ivory', texture: 38, ppi: 300,
    inks: palettes[0].map((color, i) => ({ color, density: 100, x: 0, y: 0, angle: [15, 75, 45][i] }))
  });

  function check(ok, message) {
    if (!ok) throw new Error(message);
  }

  function integer(n, lo, hi) {
    return Number.isInteger(n) && n >= lo && n <= hi;
  }

  function dimensions(width, height) {
    check(integer(width, 1, LIMIT.side) && integer(height, 1, LIMIT.side) &&
          width * height <= LIMIT.pixels, 'dimensions');
    return { width, height };
  }

  function exactShape(obj, sample) {
    return !!obj && typeof obj === 'object' && !Array.isArray(obj) &&
      Object.keys(sample).every(k => Object.prototype.hasOwnProperty.call(obj, k)) &&
      Object.keys(obj).length === Object.keys(sample).length;
  }

  function validate(s) {
    const schema = defaults();
    check(exactShape(s, schema) && integer(s.count, 2, 3) && screens.includes(s.screen) &&
      ['color', 'tone'].includes(s.separation) && integer(s.contrast, -100, 100) &&
      integer(s.balance, -100, 100) && integer(s.size, 4, 36) && integer(s.drift, 0, 20) &&
      Object.keys(papers).includes(s.paper) && integer(s.texture, 0, 100) &&
      integer(s.ppi, 72, 1200) && Array.isArray(s.inks) && s.inks.length === 3, 'settings');
    for (const ink of s.inks) {
      check(exactShape(ink, schema.inks[0]) && typeof ink.color === 'string' &&
        /^#[0-9A-F]{6}$/.test(ink.color) && integer(ink.density, 0, 150) &&
        integer(ink.angle, -90, 90) && integer(ink.x, -40, 40) && integer(ink.y, -40, 40), 'ink');
    }
    return s;
  }

  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const clamp = n => n < 0 ? 0 : n > 1 ? 1 : n;
  const byte = n => Math.round(255 * clamp(n));
  const mm = (px, ppi) => Math.round(px * 2540 / ppi) / 100;

  // A coordinate hash, not Math.random: sampling order never changes the print.
  function noise(x, y, channel) {
    let n = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(channel, 0x9e3779b9);
    n = Math.imul(n ^ (n >>> 15), 0x85ebca6b);
    n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  // Rank by area of the disk inside a unit square. This avoids the darkening
  // caused by simply thresholding the dot radius at a requested ink coverage.
  const radiusRank = new Uint8Array(8193);
  for (let i = 0; i < radiusRank.length; i++) {
    const r2 = i / 16384;
    const outside = r2 <= 0.25 ? 0 : r2 * Math.acos(0.5 / Math.sqrt(r2)) - 0.5 * Math.sqrt(r2 - 0.25);
    radiusRank[i] = Math.min(254, Math.floor(255 * (Math.PI * r2 - 4 * outside)));
  }

  function shift(ink, i, drift) {
    const x = [0, drift, -Math.round(drift * 0.6)][i];
    const y = [0, -Math.round(drift * 0.4), drift][i];
    return { x: x + ink.x, y: y + ink.y };
  }

  function screenFunction(s, ink, i, scale) {
    const theta = ink.angle * Math.PI / 180;
    const cos = Math.cos(theta) / (s.size * scale);
    const sin = Math.sin(theta) / (s.size * scale);
    switch (s.screen) {
      case 'dots':
        return (x, y, c) => {
          const u = x * cos + y * sin;
          const v = y * cos - x * sin;
          const a = u - Math.round(u);
          const b = v - Math.round(v);
          return c > radiusRank[Math.round((a * a + b * b) * 16384)] ? 255 : 0;
        };
      case 'lines':
        return (x, y, c) => {
          const w = y * cos - x * sin;
          return c === 255 || c > Math.abs(w - Math.round(w)) * 510 ? 255 : 0;
        };
      case 'grain':
        return (x, y, c) => c > noise(Math.floor(x / scale), Math.floor(y / scale), i + 1) * 255 ? 255 : 0;
      case 'solid':
        return (x, y, c) => c;
    }
  }

  // RGB source, interleaved, flattened onto white. Neutral tones are split
  // by three curves. Color mode adds cyan, warm and yellow residuals.
  function separate(source, w, h, s, scale = 1) {
    dimensions(w, h);
    validate(s);
    check(source instanceof Uint8Array && source.length === w * h * 3, 'source');
    check(Number.isFinite(scale) && scale > 0 && scale <= 1, 'scale');
    const plates = [], samplers = [], curves = [], offsets = [];
    for (let i = 0; i < s.count; i++) {
      const ink = s.inks[i];
      const offset = shift(ink, i, s.drift);
      offsets.push({ x: Math.round(offset.x * scale), y: Math.round(offset.y * scale) });
      plates.push(new Uint8Array(w * h));
      samplers.push(screenFunction(s, ink, i, scale));
      const curve = new Uint8Array(256);
      const bias = (i === 0 ? -1 : i === 1 ? 1 : 0) * s.balance / 100;
      for (let j = 0; j <= 255; j++) {
        const c = j / 255;
        const t = c + (s.contrast / 100) * (2 * c - 1) * c * (1 - c) * 1.85;
        curve[j] = byte((t + bias * t * (1 - t) * 1.35 + Math.min(0, bias) * t * 0.58) * ink.density / 100);
      }
      curves.push(curve);
    }

    const color = s.separation === 'color';
    const three = s.count === 3;
    const values = new Uint8Array(3);
    let n = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const r = source[n++] / 255, g = source[n++] / 255, b = source[n++] / 255;
        const peak = color ? Math.max(r, g, b) : (54 * r + 183 * g + 19 * b) / 256;
        if (r === 1 && g === 1 && b === 1) continue;
        const gray = 1 - peak;
        const magenta = color ? Math.max(0, Math.min(r, b) - g) : 0;
        const cold = color ? peak - r + 0.42 * magenta : 0;
        const warm = color ? peak - b + 0.68 * magenta : 0;
        const gold = three && color ? Math.max(0, Math.min(r, g) - b - 0.1) : 0;
        const middle = gray * (1 - gray);
        values[0] = byte(cold + gray - 0.78 * middle);
        values[1] = byte(warm + 0.73 * gray + (three ? 0.55 : 0.83) * middle - 0.9 * gold);
        if (three) values[2] = byte(1.13 * gold + 2.65 * middle + 0.26 * gray);
        for (let i = 0; i < s.count; i++) {
          const tx = x + offsets[i].x, ty = y + offsets[i].y;
          if (tx < 0 || tx >= w || ty < 0 || ty >= h) continue;
          const c = curves[i][values[i]];
          if (c) plates[i][ty * w + tx] = c === 255 ? 255 : samplers[i](x + 0.5, y + 0.5, c);
        }
      }
    }
    return plates;
  }

  // Each plate stores ink coverage, not luminance: 255 means solid ink.
  // RGB proof = tinted paper × independent per-channel ink transmission.
  function composite(plates, w, h, s) {
    dimensions(w, h);
    validate(s);
    check(Array.isArray(plates) && plates.length === s.count &&
      plates.every(p => p instanceof Uint8Array && p.length === w * h), 'plates');
    const paper = rgb(papers[s.paper]);
    const filters = plates.map((_, i) => rgb(s.inks[i].color).map(c => (255 - c) / 65025));
    const out = new Uint8Array(w * h * 3);
    const strength = s.texture / 100;
    for (let j = 0, n = 0; j < w * h; j++) {
      let factor = 1, dust = 0;
      if (strength) {
        const x = j % w, y = (j / w) | 0;
        const f = noise(x, y, 11);
        const fiber = noise(x >> 1, y >> 1, 21);
        factor += strength * (0.36 * (f - 0.58) + 0.12 * (fiber - 0.5));
        dust = strength * (fiber > 0.985 ? 0.5 : f > 0.93 ? 0.13 : 0);
      }
      for (let k = 0; k < 3; k++) {
        let transmittance = 1;
        for (let i = 0; i < s.count; i++) transmittance *= 1 - plates[i][j] * filters[i][k];
        out[n++] = Math.min(255, Math.round(paper[k] * factor * (transmittance + dust * (1 - transmittance))));
      }
    }
    return out;
  }

  function coverage(plate) {
    let total = 0;
    for (let j = 0; j < plate.length; j++) total += plate[j];
    return Math.round(10000 * total / (255 * plate.length)) / 100;
  }

  return Object.freeze({ LIMIT, defaults, dimensions, validate, check, exactShape, rgb, mm, palettes,
    papers, screens, noise, shift, separate, composite, coverage });
}

if (typeof module !== 'undefined') module.exports = createPress();
