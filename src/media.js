/* Raster intake. Reject over-budget images before allocating a canvas. */
function createMedia(press) {
  'use strict';
  const { check, dimensions, LIMIT } = press;

  function identify(bytes) {
    check(bytes instanceof Uint8Array && bytes.length >= 12 && bytes.length <= LIMIT.file, 'image');
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const tag = offset => String.fromCharCode(...bytes.subarray(offset, offset + 4));
    if (dv.getUint32(0) === 0x89504e47 && dv.getUint32(4) === 0x0d0a1a0a && bytes.length >= 33) {
      check(tag(12) === 'IHDR' && dv.getUint32(8) === 13, 'image');
      const size = dimensions(dv.getUint32(16), dv.getUint32(20));
      for (let i = 33; i + 12 <= bytes.length; i += 12 + dv.getUint32(i)) {
        check(tag(i + 4) !== 'acTL', 'animation');
        if (tag(i + 4) === 'IDAT') break;
      }
      return { ...size, type: 'image/png' };
    }
    if (dv.getUint16(0) === 0xffd8) {
      let i = 2;
      while (i + 4 < bytes.length) {
        check(bytes[i++] === 0xff, 'image');
        while (bytes[i] === 0xff) i++;
        const key = bytes[i++];
        if (key === 0xd9 || key === 0xda || i + 2 > bytes.length) break;
        const length = dv.getUint16(i);
        check(length >= 2 && i + length <= bytes.length, 'image');
        if ([0xc0, 0xc1, 0xc2].includes(key)) {
          check(length >= 8, 'image');
          return { ...dimensions(dv.getUint16(i + 5), dv.getUint16(i + 3)), type: 'image/jpeg' };
        }
        i += length;
      }
    }
    if (tag(0) === 'RIFF' && tag(8) === 'WEBP' && bytes.length >= 30) {
      const kind = tag(12);
      const little = i => bytes[i] + 256 * bytes[i + 1] + 65536 * bytes[i + 2];
      let size;
      if (kind === 'VP8X') {
        check(!(bytes[20] & 2), 'animation');
        size = dimensions(1 + little(24), 1 + little(27));
      } else if (kind === 'VP8L' && bytes[20] === 0x2f) {
        const bits = dv.getUint32(21, true);
        size = dimensions(1 + (bits & 0x3fff), 1 + ((bits >>> 14) & 0x3fff));
      } else if (kind === 'VP8 ' && little(23) === 0x2a019d) {
        size = dimensions(dv.getUint16(26, true) & 0x3fff, dv.getUint16(28, true) & 0x3fff);
      }
      if (size) return { ...size, type: 'image/webp' };
    }
    throw new Error('image');
  }

  function readCanvas(canvas) {
    const { width, height } = canvas;
    dimensions(width, height);
    const rgba = canvas.getContext('2d').getImageData(0, 0, width, height).data;
    const pixels = new Uint8Array(width * height * 3);
    for (let i = 0, j = 0; i < rgba.length; i += 4) {
      pixels[j++] = rgba[i]; pixels[j++] = rgba[i + 1]; pixels[j++] = rgba[i + 2];
    }
    return { width, height, pixels };
  }

  async function readPhoto(file) {
    check(file.size <= LIMIT.file, 'imageSize');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const info = identify(bytes);
    const bitmap = await createImageBitmap(new Blob([bytes], { type: info.type }), { imageOrientation: 'from-image' });
    try {
      dimensions(bitmap.width, bitmap.height);
      check((info.width === bitmap.width && info.height === bitmap.height) ||
        (info.width === bitmap.height && info.height === bitmap.width), 'image');
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width; canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0);
      return readCanvas(canvas);
    } finally { bitmap.close(); }
  }

  return { identify, readCanvas, readPhoto };
}

if (typeof module !== 'undefined') module.exports = createMedia(require('./press.js'));
