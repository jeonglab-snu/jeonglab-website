// 논문 피인용 수를 OpenAlex에서 다시 받아 content/publications/*.yaml 에 기록합니다.
// DOI가 있는 논문만 갱신합니다. 직접 입력·Scholar 값은 건드리지 않고,
// KCI 값(update-kci.mjs)은 OpenAlex 값이 더 클 때만 OpenAlex로 바꿉니다(두 값 중 큰 쪽을 씀).
// 실행: node scripts/update-citations.mjs
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { openalex } from './lib/openalex.mjs';

const dir = path.join(process.cwd(), 'content/publications');
const today = new Date().toISOString().slice(0, 10);
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.yaml'));
const items = files
  .map((f) => ({ f, text: fs.readFileSync(path.join(dir, f), 'utf8') }))
  .map((x) => ({ ...x, data: yaml.load(x.text) }))
  .filter((x) => x.data.doi && (!x.data.citations_source || ['openalex', 'kci'].includes(x.data.citations_source)));

const counts = new Map();
for (let i = 0; i < items.length; i += 50) {
  const dois = items.slice(i, i + 50).map((x) => x.data.doi.toLowerCase());
  const u = `https://api.openalex.org/works?per-page=50&select=doi,cited_by_count&filter=doi:${dois.map(encodeURIComponent).join('|')}`;
  for (const w of (await openalex(u)).results) counts.set(w.doi.replace('https://doi.org/', '').toLowerCase(), w.cited_by_count);
}

let changed = 0;
for (const x of items) {
  const n = counts.get(x.data.doi.toLowerCase());
  if (n === undefined) continue;
  if (x.data.citations_source === 'kci' && n <= (x.data.citations ?? 0)) continue;
  const fields = { citations: n, citations_source: 'openalex', citations_checked: today };
  let text = x.text;
  for (const [k, v] of Object.entries(fields)) {
    const line = `${k}: ${k === 'citations_checked' ? `"${v}"` : v}`;
    const re = new RegExp(`^${k}:.*$`, 'm');
    text = re.test(text) ? text.replace(re, line) : text.replace(/\n?$/, `\n${line}\n`);
  }
  if (text !== x.text) { fs.writeFileSync(path.join(dir, x.f), text); changed++; }
}
console.log(`OpenAlex에서 ${counts.size}편 확인, ${changed}개 파일 갱신 (${today})`);
