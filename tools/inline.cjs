'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function build() {
  const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n');
  const hashes = [];
  let html = read('index.html')
    .replace('<!doctype html>', '<!doctype html>\n<!--\n' + read('LICENSE') + '-->')
    .replace(/<link rel="stylesheet" href="(src\/[\w.-]+\.css)">/g, (_, file) => '<style>\n' + read(file) + '</style>')
    .replace(/<script src="(src\/[\w.-]+\.js)"><\/script>/g, (_, file) => {
      const body = '\n' + read(file);
      if (/<\/script\b/i.test(body)) throw new Error('Unsafe script delimiter');
      hashes.push("'sha256-" + crypto.createHash('sha256').update(body).digest('base64') + "'");
      return '<script>' + body + '</script>';
    });
  html = html.replace("script-src 'self'", 'script-src ' + hashes.join(' '));
  if (!hashes.length || /<script src=|rel="stylesheet"/.test(html)) throw new Error('Incomplete build');
  return html;
}

if (require.main === module) {
  const target = process.argv[2];
  if (process.argv.length !== 3 || !path.isAbsolute(target) || !/\.html$/i.test(target)) {
    console.error('Usage: node tools/inline.cjs <absolute-new-file.html>');
    process.exitCode = 2;
  } else {
    try {
      const html = build();
      fs.writeFileSync(target, html, { flag: 'wx' });
      console.log(JSON.stringify({ standalone: true, bytes: Buffer.byteLength(html), license: 'MIT' }));
    } catch (error) {
      console.error('Cannot build: ' + (error.code || 'invalid input'));
      process.exitCode = 1;
    }
  }
}
module.exports = build;
