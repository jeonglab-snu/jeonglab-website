// 논문 목록 검사. 빌드 전에 실행됩니다.
//   node scripts/check-publications.mjs        검사만 (문제가 있으면 실패)
//   node scripts/check-publications.mjs --fix  구성원 이름(lab_authors)을 저자 목록에서 다시 채운 뒤 검사
// 규칙
//   1. 저자(authors)는 꼭 적습니다. 정말 모를 때만 authors_pending: true (경고로 표시).
//   2. 같은 논문이 두 번 들어가면 안 됩니다 (DOI, 제목, 연도·권·시작 쪽이 같으면 중복).
//      국문 논문은 한글 기록 하나만 두고, 영문 기록의 DOI·피인용은 그 항목에 합칩니다.
//   3. 저자 목록에 있는 연구실 구성원은 lab_authors 에 모두 들어가야 합니다.
import fs from 'node:fs';
import { loadPubs, loadPeople, matchLab, dupKeys } from './lib/pubs.mjs';

const fix = process.argv.includes('--fix');
const people = loadPeople();
const pubs = loadPubs();
const errors = [];
const warnings = [];

const seen = new Map();
let fixed = 0;
for (const p of pubs) {
  const d = p.data;
  if (!d.authors || !String(d.authors).trim()) {
    if (d.authors_pending) warnings.push(`${p.name}: 저자 목록 없음 (authors_pending)`);
    else errors.push(`${p.name}: authors 가 비어 있습니다. 저자를 적거나, 찾을 수 없으면 authors_pending: true 를 적으세요.`);
  }
  for (const k of dupKeys(d)) {
    if (seen.has(k)) errors.push(`${p.name}: ${seen.get(k)} 과 같은 논문으로 보입니다 (${k.split(':')[0]} 일치). 하나로 합치세요.`);
    else seen.set(k, p.name);
  }
  const want = matchLab(d.authors, people);
  const have = d.lab_authors ?? [];
  const missing = want.filter((id) => !have.includes(id));
  if (missing.length) {
    if (fix) {
      const next = [...have, ...missing];
      const text = p.text.replace(/^lab_authors:.*$/m, `lab_authors: ${JSON.stringify(next)}`);
      fs.writeFileSync(p.file, /^lab_authors:/m.test(p.text) ? text : p.text.trimEnd() + `\nlab_authors: ${JSON.stringify(next)}\n`);
      fixed++;
    } else {
      errors.push(`${p.name}: 저자 목록에 있는 구성원 ${missing.join(', ')} 이(가) lab_authors 에 없습니다 (node scripts/check-publications.mjs --fix).`);
    }
  }
}

for (const w of warnings) console.warn('경고  ' + w);
if (fixed) console.log(`lab_authors ${fixed}개 파일을 고쳤습니다.`);
if (errors.length) {
  for (const e of errors) console.error('오류  ' + e);
  console.error(`\n논문 ${pubs.length}편 중 ${errors.length}건의 문제가 있습니다.`);
  process.exit(1);
}
console.log(`논문 ${pubs.length}편 검사 통과 (경고 ${warnings.length}건).`);
