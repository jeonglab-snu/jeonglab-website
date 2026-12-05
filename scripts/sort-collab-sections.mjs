// "라만·플라즈모닉 분광 공동연구" 본문의 소주제(### 제목) 순서를 최근 활동순으로 맞춥니다.
// 규칙은 src/lib/collab-order.mjs 에 있고, 연구 페이지의 논문 묶음 순서도 같은 규칙을 씁니다.
//   node scripts/sort-collab-sections.mjs          순서를 고쳐 저장
//   node scripts/sort-collab-sections.mjs --check  순서가 틀리면 실패 (CI)
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { collabOrder } from '../src/lib/collab-order.mjs';

const check = process.argv.includes('--check');
const groups = JSON.parse(fs.readFileSync('src/data/collab-groups.json', 'utf8'));
const keys = Object.keys(groups);
const dir = 'content/publications';
const pubs = fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f))
  .map((f) => yaml.load(fs.readFileSync(path.join(dir, f), 'utf8')))
  .filter((p) => p && p.collab);
const order = collabOrder(keys, pubs);

const file = 'content/research/raman-collab.md';
const src = fs.readFileSync(file, 'utf8');
const idx = src.indexOf('\n### ');
const head = src.slice(0, idx + 1);
const sections = src.slice(idx + 1).split(/\n(?=### )/).map((s) => s.replace(/\n+$/, ''));
const keyOf = (s) => {
  const title = s.split('\n')[0].slice(4).trim();
  const k = keys.find((k) => groups[k].ko === title);
  if (!k) {
    console.error(`${file}: 소제목 "${title}" 이 src/data/collab-groups.json 에 없습니다.`);
    process.exit(1);
  }
  return k;
};
const sorted = [...sections].sort((a, b) => order.indexOf(keyOf(a)) - order.indexOf(keyOf(b)));
const out = head + sorted.join('\n\n') + '\n';

const label = order.map((k) => groups[k].ko).join(' → ');
if (out === src) { console.log('공동연구 소주제 순서 (최근 활동순) 일치: ' + label); process.exit(0); }
if (check) {
  console.error('공동연구 소주제 순서가 최근 활동순과 다릅니다. node scripts/sort-collab-sections.mjs 를 실행해 주세요.');
  console.error('  맞는 순서: ' + label);
  process.exit(1);
}
fs.writeFileSync(file, out);
console.log('공동연구 소주제 순서를 고쳤습니다: ' + label);
