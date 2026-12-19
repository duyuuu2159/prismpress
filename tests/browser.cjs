/* Optional end-to-end QA. Runs against a file URL in an offline, disposable
 * browser context. Saves actual browser downloads outside the source tree. */
'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const pack = require('../src/pack.js');
const { verify, readPNG, readZip } = require('../tools/verify.cjs');
const source = process.env.STUDIO_PATH || path.resolve(__dirname, '..', 'index.html');
const out = process.env.QA_OUT;
const executablePath = process.env.BROWSER_EXE;
const errors = [], remote = [], captures = [], downloads = [];
let stage = 'setup';

async function main() {
  assert(path.isAbsolute(source) && out && path.isAbsolute(out), 'Use absolute STUDIO_PATH and QA_OUT');
  await fs.access(source);
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({
    executablePath, headless: true,
    args: ['--disable-background-networking', '--font-render-hinting=none']
  });
  try {
    const context = await browser.newContext({
      acceptDownloads: true, offline: true, locale: 'en-US', viewport: { width: 1440, height: 940 },
      reducedMotion: 'reduce', serviceWorkers: 'block'
    });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    context.on('request', req => { if (!/^(file|blob|data|edge|chrome):/.test(req.url())) remote.push(req.resourceType()); });
    page.on('websocket', () => remote.push('websocket'));
    page.on('pageerror', err => errors.push(err.name));
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) errors.push(m.type()); });
    const click = selector => page.locator(selector).click();
    const txt = selector => page.locator(selector).textContent();
    const visible = selector => page.locator(selector).isVisible();
    const ready = async () => {
      await page.waitForSelector('body:not([data-rendering]) #sheet:visible');
      await page.waitForSelector('#progress', { state: 'hidden' });
    };
    const capture = async name => {
      await page.screenshot({ path: path.join(out, name + '.png'), animations: 'disabled' });
      captures.push(name);
    };
    const save = async (selector, filename) => {
      const [download] = await Promise.all([page.waitForEvent('download'), click(selector)]);
      const dest = path.join(out, filename);
      await download.saveAs(dest);
      assert.equal(await download.failure(), null);
      assert.equal(path.extname(download.suggestedFilename()), path.extname(filename));
      const data = await fs.readFile(dest);
      assert(data.length > 64);
      downloads.push({ file: filename, bytes: data.length });
      return data;
    };
    const send = async (id, file, buffer, mimeType) => {
      await page.setInputFiles(id, { name: file, buffer: Buffer.from(buffer), mimeType });
      if (await visible('#replaceDialog')) await click('#replace');
      await page.waitForFunction(() => !document.getElementById('progress').open && !document.getElementById('replaceDialog').open); await ready();
    };
    const field = async (id, value) => {
      await page.locator(id).fill(String(value));
      await page.locator(id).press('Enter');
    };
    const proofCRC = () => page.evaluate(() => {
      const c = document.getElementById('proof');
      const pixels = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const rgb = new Uint8Array(c.width * c.height * 3);
      for (let i = 0, j = 0; i < pixels.length; i += 4) {
        rgb[j++] = pixels[i]; rgb[j++] = pixels[i + 1]; rgb[j++] = pixels[i + 2];
      }
      return createPack(createPress()).checksum(rgb);
    });
    async function layout(width, height) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const checks = await page.evaluate(() => {
        const size = id => document.querySelector(id).getBoundingClientRect();
        const sheet = size('#sheet'), desk = size('#viewport');
        const active = ['body', 'header', 'main', '#desk', '.toolbar', 'aside', '#controls', '#inkCards'];
        return {
          overflow: active.filter(id => {
            const el = document.querySelector(id);
            return el.scrollWidth > el.clientWidth + 1;
          }),
          header: size('#export').right <= innerWidth + 1,
          inside: sheet.top >= desk.top && sheet.bottom <= desk.bottom && sheet.left >= desk.left &&
            sheet.right <= desk.right && sheet.width > 1 && sheet.height > 1,
          inspector: size('aside').bottom <= innerHeight + 1
        };
      });
      assert.deepEqual(checks, { overflow: [], header: true, inside: true, inspector: true });
    }

    stage = 'initial native-resolution proof';
    await page.goto(pathToFileURL(source).href);
    await ready();
    assert.equal(await page.title(), 'PrismPress — Print studio');
    assert.equal(await txt('#titleName'), 'Pacifica');
    assert.equal(await page.locator('#proof').getAttribute('width'), '1800');
    assert.equal(await page.locator('#proof').getAttribute('height'), '2250');
    assert(await visible('#export'));
    await layout(1440, 940);
    await capture('studio');
    const initial = await proofCRC();

    stage = 'source compare, zoom, focus and plate selection';
    await click('#compare'); await ready();
    assert.notEqual(await proofCRC(), initial);
    await click('#compare'); await ready();
    await click('#plus');
    assert(await page.locator('#viewport').evaluate(el => el.classList.contains('zoomed')));
    await click('#fit'); await click('#focus');
    assert(!(await visible('aside')));
    await page.keyboard.press('Escape');
    assert(await visible('aside'));
    await click('[data-plate="0"]'); await ready();
    assert.match(await txt('#coverage'), /% coverage/);
    await capture('plate');
    await click('#all'); await ready();
    assert.equal(await proofCRC(), initial);

    stage = 'save source project and real PNG files';
    await click('#project');
    const pacifica = await save('#save', 'Pacifica.prismpress.json');
    const sample = await pack.openProject(pacifica);
    assert.equal(sample.name, 'Pacifica');
    await click('#export');
    assert.match(await txt('#printMM'), /152\.4 × 190\.5 mm/);
    await page.fill('#ppi', '0');
    assert(await page.locator('#download').isDisabled());
    await page.fill('#ppi', '300');
    const proof = readPNG(await save('#download', 'Pacifica-composite.png'));
    assert.equal(proof.width, 1800); assert.equal(proof.height, 2250); assert.equal(proof.channels, 3);
    assert.equal(pack.checksum(proof.pixels), initial);
    assert.equal(proof.ppm, Math.round(300 / 0.0254));
    await click('#export'); await click('[data-kind="1"]');
    const black = readPNG(await save('#download', 'Pacifica-plate-02.png'));
    assert.equal(black.channels, 1); assert.equal(black.width, proof.width);
    assert(black.pixels.every(v => v === 0 || v === 255));
    assert(black.pixels.includes(255) && black.pixels.includes(0));

    stage = 'original artwork chooser';
    await click('#samples');
    await capture('samples');
    await click('#sampleChoices button:nth-child(2)'); await ready();
    assert.equal(await txt('#titleName'), 'Alpine');
    assert.notEqual(await proofCRC(), initial);
    await click('#samples'); await click('#sampleChoices button:nth-child(3)'); await ready();
    assert.equal(await txt('#titleName'), 'Orbital');
    assert(await visible('[data-plate="2"]'));
    await capture('orbital');

    stage = 'JPEG, WebP and transparent PNG intake';
    for (const mimeType of ['image/jpeg', 'image/webp', 'image/png']) {
      const encoded = await page.evaluate(type => {
        const c = document.createElement('canvas'); c.width = 120; c.height = 87;
        const ctx = c.getContext('2d'); ctx.fillStyle = '#FF0000'; ctx.fillRect(0, 0, 60, 87);
        return c.toDataURL(type).split(',')[1];
      }, mimeType);
      await send('#imageFile', 'Intake.' + mimeType.slice(6), Buffer.from(encoded, 'base64'), mimeType);
      assert.equal(await txt('#titleName'), 'Intake');
      assert.equal(await page.locator('#proof').getAttribute('height'), '87');
      await click('#compare'); await ready();
      const pixel = await page.evaluate(() => Array.from(document.getElementById('proof')
        .getContext('2d').getImageData(111, 15, 1, 1).data));
      if (mimeType !== 'image/jpeg') assert.deepEqual(pixel, [255, 255, 255, 255]);
    }
    stage = 'upload, shade, undo and redo';
    const w = 321, h = 253;
    const sourcePixels = new Uint8Array(w * h * 3);
    for (let y = 0, n = 0; y < h; y++) for (let x = 0; x < w; x++) {
      sourcePixels[n++] = Math.floor(255 * x / w);
      sourcePixels[n++] = y;
      sourcePixels[n++] = (x ^ y) & 255;
    }
    const png = await pack.png(sourcePixels, w, h, 144);
    await send('#imageFile', 'Ink test.png', png, 'image/png');
    assert.equal(await txt('#titleName'), 'Ink test');
    assert.equal(await page.locator('#proof').getAttribute('width'), String(w));
    await click('[data-count="2"]'); await ready();
    assert(!(await visible('[data-plate="2"]')));
    const two = await proofCRC();
    await click('[data-count="3"]'); await ready();
    const three = await proofCRC();
    assert.notEqual(two, three);
    await click('#undo'); await ready(); assert.equal(await proofCRC(), two);
    await click('#redo'); await ready(); assert.equal(await proofCRC(), three);
    await click('#paletteBtn'); await click('#paletteList button:nth-child(4)'); await ready();
    assert.equal(await txt('#paletteName'), 'Night swim');
    await click('#inkCards button:nth-child(2)');
    await field('#hex', '#087459');
    await field('#densityNum', 77); await field('#angleNum', -24);
    await field('#xNum', 8); await field('#yNum', -4);
    await click('#doneInk'); await page.waitForSelector('#inkDialog', { state: 'hidden' });
    await ready();
    assert.match(await txt('#inkCards button:nth-child(2)'), /087459/);
    await page.selectOption('#separation', 'tone');
    await field('#contrastNum', 30); await field('#balanceNum', -21);
    await click('[data-screen="grain"]'); assert(await page.locator('#size').isDisabled());
    await click('[data-screen="solid"]'); await ready();
    const solid = await proofCRC();
    await click('[data-screen="lines"]');
    await field('#sizeNum', 9); await field('#driftNum', 6);
    await page.selectOption('#stock', 'blossom'); await field('#textureNum', 25);
    await ready();
    const lines = await proofCRC();
    assert.notEqual(lines, solid);
    await click('#titleBtn'); await field('#name', '印刷测试');
    assert.equal(await txt('#titleName'), '印刷测试');

    stage = 'press kit ZIP, pixel audit, re-open';
    await click('#export'); await click('[data-kind="kit"]');
    await page.fill('#ppi', '360');
    const kit = await save('#download', 'study.zip');
    const audit = await verify(kit);
    assert.equal(audit.compositePixelsCRC32, lines);
    assert.equal(audit.ppi, 360); assert.equal(audit.plates, 3);
    const file = readZip(kit)['project.prismpress.json'];
    const project = await pack.openProject(file);
    assert.deepEqual(project.pixels, sourcePixels);
    assert.deepEqual(project.settings.inks[1], { color: '#087459', density: 77, x: 8, y: -4, angle: -24 });
    await click('#project'); await click('#reset'); await ready();
    assert.notEqual(await proofCRC(), lines);
    await send('#projectFile', 'study.json', file, 'application/json');
    assert.equal(await proofCRC(), lines);
    assert.equal(await txt('#dpi'), '360 PPI');
    await send('#projectFile', 'bad.json', Buffer.from('{"version":43}'), 'application/json');
    assert.match(await txt('#notice'), /Cannot read/);
    assert.equal(await proofCRC(), lines);

    stage = 'responsive and bilingual controls';
    await send('#projectFile', 'Pacifica.prismpress.json', pacifica, 'application/json');
    assert.equal(await proofCRC(), initial);
    await page.waitForSelector('#notice', { state: 'hidden' });
    const viewports = [[1440, 940], [1366, 768], [1024, 735], [844, 390], [775, 580], [619, 376], [768, 1024],
      [320, 568], [360, 740], [390, 844], [412, 915]];
    for (const [width, height] of viewports) {
      stage = 'layout ' + width + 'x' + height;
      await layout(width, height);
    }
    await capture('mobile');
    await click('#language');
    assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN');
    assert.equal(await txt('#export'), '导出');
    await click('[data-section="halftone"]');
    await click('[data-screen="lines"]'); await ready();
    assert.equal(await page.locator('[data-screen="lines"]').getAttribute('aria-pressed'), 'true');
    await capture('mobile-zh');
    await click('[data-section="paper"]');
    await page.selectOption('#stock', 'mint'); await ready();
    await click('[data-section="palette"]');
    await click('[data-count="3"]'); await ready();
    await layout(390, 844);
    await click('#export'); await click('[data-kind="2"]');
    await capture('mobile-export');
    const third = readPNG(await save('#download', 'mobile-plate-03.png'));
    assert.equal(third.width, 1800); assert.equal(third.channels, 1);
    await layout(1440, 940);
    await page.waitForSelector('#notice', { state: 'hidden' });
    await capture('studio-zh');

    stage = 'offline and console checks';
    assert.deepEqual(remote, []); assert.deepEqual(errors, []);
    console.log(JSON.stringify({
      ok: true, standalone: (await page.locator('script[src]').count()) === 0, requestsOutsideLocalFiles: remote.length,
      consoleIssues: errors.length, viewports: viewports.length, languages: 2,
      screenshots: captures, downloads, initialPixelsCRC32: initial, audit
    }));
  } finally { await browser.close(); }
}
main().catch(error => {
  const lines = String(error.message).split('\n').slice(0, 9).map(s =>
    /file:\/\/|[A-Za-z]:[\\/]|\/[^/ ]+\//.test(s) ? '[local context omitted]' : s);
  console.error(JSON.stringify({ ok: false, stage, error: error.name, details: lines, errors, external: remote.length }));
  process.exitCode = 1;
});
