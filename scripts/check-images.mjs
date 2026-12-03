// Fails when an image in public/images is larger than 1 MB.
import fs from 'node:fs';
import path from 'node:path';

const LIMIT = 1024 * 1024;
const root = 'public/images';
const big = [];
const walk = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (fs.statSync(p).size > LIMIT) big.push(`${p} (${(fs.statSync(p).size / 1024 / 1024).toFixed(1)} MB)`);
  }
};
walk(root);
if (big.length) {
  console.error('이미지가 1MB를 넘습니다. 크기를 줄여 주세요 / Images over 1 MB:\n' + big.join('\n'));
  process.exit(1);
}
console.log('images ok');
