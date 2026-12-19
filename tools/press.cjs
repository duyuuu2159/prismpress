'use strict';
const fs = require('node:fs/promises');
const pack = require('../src/pack.js');
const engine = require('../src/press.js');

async function press(file, output) {
  const size = (await fs.stat(file)).size;
  engine.check(size <= engine.LIMIT.project, 'projectSize');
  const doc = await pack.openProject(await fs.readFile(file));
  const result = await pack.output(doc, 'kit');
  await fs.writeFile(output, result.bytes, { flag: 'wx' });
  return {
    width: doc.width, height: doc.height, ppi: doc.settings.ppi,
    plates: doc.settings.count, bytes: result.bytes.length, crc32: pack.checksum(result.bytes)
  };
}

if (require.main === module) {
  const [file, target] = process.argv.slice(2);
  if (process.argv.length !== 4 || !/\.zip$/i.test(target)) {
    console.error('Usage: node tools/press.cjs <project.prismpress.json> <new-output.zip>');
    process.exitCode = 2;
  } else {
    press(file, target).then(summary => console.log(JSON.stringify(summary))).catch(error => {
      console.error('Cannot render: ' + (error.code || 'invalid project'));
      process.exitCode = 1;
    });
  }
}
module.exports = press;
