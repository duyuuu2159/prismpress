'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const build = require('../tools/inline.cjs');
const pack = require('../src/pack.js');
const p = require('../src/press.js');
const root = path.resolve(__dirname, '..');
const file = name => path.join(root, name);
const dir = t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prismpress-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  return tmp;
};
function run(tool, ...args) {
  return spawnSync(process.execPath, [file('tools/' + tool + '.cjs'), ...args], { encoding: 'utf8' });
}
test('portable studio embeds the complete MIT license, scripts and style', () => {
  const html = build();
  assert(html.includes(fs.readFileSync(file('LICENSE'), 'utf8').replace(/\r\n/g, '\n')));
  assert.match(html, /<style>/); assert.match(html, /function createPress\(/);
  assert.doesNotMatch(html, /<script src=|<link rel="stylesheet"|https?:\/\/(?!www\.w3\.org)/i);
  assert(!html.includes(root));
});
test('the standalone CSP grants exactly the embedded script digests', () => {
  const html = build();
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert(scripts.length >= 6);
  assert.equal([...html.matchAll(/'sha256-/g)].length, scripts.length);
  for (const [, code] of scripts) {
    assert(html.includes("'sha256-" + createHash('sha256').update(code).digest('base64') + "'"));
  }
  assert.match(html, /connect-src 'none'/);
});
test('standalone command requires an absolute new target and never overwrites', t => {
  const target = path.join(dir(t), 'print studio.html');
  assert.equal(run('inline', 'relative.html').status, 2);
  const result = run('inline', target);
  assert.equal(result.status, 0);
  assert.equal(JSON.parse(result.stdout).bytes, fs.statSync(target).size);
  assert.equal(fs.readFileSync(target, 'utf8'), build());
  fs.writeFileSync(target, 'preserve');
  assert.equal(run('inline', target).status, 1);
  assert.equal(fs.readFileSync(target, 'utf8'), 'preserve');
});
test('CLI round-trip from a Unicode project path to a pixel-verified ZIP', async t => {
  const tmp = dir(t);
  const input = path.join(tmp, '星星.prismpress.json'), output = path.join(tmp, 'pack.zip');
  const doc = { width: 4, height: 3, name: 'Rain', pixels: new Uint8Array(36).fill(72), settings: p.defaults() };
  fs.writeFileSync(input, await pack.project(doc));
  const render = run('press', input, output);
  assert.equal(render.status, 0);
  assert.equal(JSON.parse(render.stdout).plates, 2);
  const check = run('verify', output);
  assert.equal(check.status, 0);
  assert.equal(JSON.parse(check.stdout).checkedPixels, 36);
  assert(!check.stdout.includes(tmp));
  assert.equal(run('press', input, output).status, 1);
  fs.writeFileSync(output, new Uint8Array(90));
  assert.equal(run('verify', output).status, 1);
});
test('invalid projects leave no partial archive and commands document usage', t => {
  const tmp = dir(t), input = path.join(tmp, 'in.json'), output = path.join(tmp, 'out.zip');
  fs.writeFileSync(input, '{}');
  assert.equal(run('press', input, output).status, 1);
  assert(!fs.existsSync(output));
  for (const command of ['inline', 'press', 'verify']) assert.equal(run(command).status, 2);
});

test('shipped three-ink example passes the independent archive and pixel check', () => {
  const result = run('verify', file('examples/study.zip'));
  assert.equal(result.status, 0);
  const summary = JSON.parse(result.stdout);
  assert.deepEqual(summary.coveragePercent, [37.21, 25.69, 68.54]);
  assert.equal(summary.compositePixelsCRC32, 'DBDC1B2A');
});
test('shipped Pacifica separations preserve every original pixel and both offsets', async () => {
  const { readPNG } = require('../tools/verify.cjs');
  const doc = await pack.openProject(fs.readFileSync(file('examples/Pacifica.prismpress.json')));
  const masks = p.separate(doc.pixels, doc.width, doc.height, doc.settings);
  assert.deepEqual(masks.map(p.coverage), [38.1, 16.34]);
  for (const [index, mask] of masks.entries()) {
    const plate = readPNG(fs.readFileSync(file('examples/Pacifica-plate-0' + (index + 1) + '.png')));
    assert.equal(plate.width, 1800); assert.equal(plate.height, 2250);
    assert.equal(plate.ppm, 11811);
    assert(plate.pixels.every((v, i) => 255 - v === mask[i]));
  }
  const proof = p.composite(masks, doc.width, doc.height, doc.settings);
  assert.equal(pack.checksum(proof), '875040CF');
});
