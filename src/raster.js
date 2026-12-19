/* Rendering queue. A standalone Blob worker keeps file:// usable without
 * requiring a server; the same processor runs locally if workers are blocked. */
function createRaster(press, pack) {
  'use strict';
  let image, small, cache;

  function reduced() {
    if (small) return small;
    const k = Math.min(1, Math.sqrt(580000 / (image.width * image.height)));
    if (k === 1) return image;
    const width = Math.max(1, Math.round(image.width * k));
    const height = Math.max(1, Math.round(image.height * k));
    const pixels = new Uint8Array(width * height * 3);
    for (let y = 0, j = 0; y < height; y++) {
      const row = Math.min(image.height - 1, Math.floor((y + 0.5) / k)) * image.width;
      for (let x = 0; x < width; x++) {
        const i = (row + Math.min(image.width - 1, Math.floor((x + 0.5) / k))) * 3;
        pixels[j++] = image.pixels[i]; pixels[j++] = image.pixels[i + 1]; pixels[j++] = image.pixels[i + 2];
      }
    }
    small = { width, height, pixels, scale: k };
    return small;
  }

  function preview({ settings, plate, fast }) {
    const { width, height, pixels, scale = 1 } = fast ? reduced() : image;
    const key = JSON.stringify([scale, settings.separation, settings.screen, settings.size,
      settings.drift, settings.count, settings.contrast, settings.balance,
      settings.inks.map(ink => [ink.angle, ink.density, ink.x, ink.y])]);
    if (plate !== 'source' && cache?.key !== key) {
      cache = { key, plates: press.separate(pixels, width, height, settings, scale) };
    }
    const rgba = new Uint8ClampedArray(width * height * 4);
    let coverage = null;
    if (typeof plate === 'number') {
      const mask = cache.plates[plate];
      coverage = press.coverage(mask);
      for (let j = 0, i = 0; j < mask.length; j++) {
        const v = 255 - mask[j];
        rgba[i++] = v; rgba[i++] = v; rgba[i++] = v; rgba[i++] = 255;
      }
    } else {
      const rgb = plate === 'source' ? pixels : press.composite(cache.plates, width, height, settings);
      for (let j = 0, i = 0; j < rgb.length;) {
        rgba[i++] = rgb[j++]; rgba[i++] = rgb[j++]; rgba[i++] = rgb[j++]; rgba[i++] = 255;
      }
    }
    return { width, height, rgba, coverage, fast };
  }

  return async (msg, progress) => {
    switch (msg.action) {
      case 'load': image = msg.image; small = cache = null; return {};
      case 'output':
        cache = null;
        return pack.output({ ...image, name: msg.name, settings: msg.settings }, msg.kind, progress);
      case 'preview': return preview(msg);
      default: throw new Error('render');
    }
  };
}

function rasterWorker() {
  'use strict';
  const engine = createPress();
  const run = createRaster(engine, createPack(engine));
  self.onmessage = async ({ data }) => {
    try {
      const result = await run(data.msg, progress => self.postMessage({ id: data.id, progress }));
      const pixels = result.rgba || result.bytes;
      self.postMessage({ id: data.id, result }, pixels ? [pixels.buffer] : []);
    } catch (error) {
      self.postMessage({ id: data.id, error: error.message });
    }
  };
}

function startRaster() {
  'use strict';
  const code = [createPress, createPack, createRaster, rasterWorker].map(fn => fn.toString()).join('\n') +
    '\nrasterWorker();';
  let worker, id = 0, local, lastImage;
  const pending = new Map();

  async function fallback() {
    if (local) return;
    worker?.terminate(); worker = null;
    const engine = createPress();
    local = createRaster(engine, createPack(engine));
    if (lastImage) await local({ action: 'load', image: lastImage });
    for (const job of pending.values()) local(job.msg, job.progress).then(job.resolve, job.reject);
    pending.clear();
  }

  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  try {
    worker = new Worker(url);
    worker.onerror = event => { event.preventDefault(); fallback(); };
    worker.onmessage = ({ data }) => {
      const job = pending.get(data.id);
      if (!job) return;
      if (data.progress !== undefined) { job.progress(data.progress); return; }
      pending.delete(data.id);
      if (data.error) job.reject(new Error(data.error));
      else job.resolve(data.result);
    };
  } catch { fallback(); }
  finally { URL.revokeObjectURL(url); }
  return (msg, progress = () => {}) => {
    if (msg.action === 'load') lastImage = msg.image;
    if (!worker) return local(msg, progress);
    return new Promise((resolve, reject) => {
      pending.set(++id, { resolve, reject, msg, progress });
      worker.postMessage({ id, msg });
    });
  };
}

if (typeof module !== 'undefined') module.exports = createRaster;
