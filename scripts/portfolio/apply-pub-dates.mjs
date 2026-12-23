// 별도 연구자 목록(researchers.json 에 dateFrom 이 있는 폴더)의 공유하지 않는 연구자 목록에 게재년월을 붙이고,
// 기준일(dateFrom) 전에 게재된 논문을 뺍니다(정대홍 교수 결정, 2026-12-23: 2022년 3월 1일 이후 발표물만).
//   node scripts/portfolio/apply-pub-dates.mjs           # 파일을 고침
//   node scripts/portfolio/apply-pub-dates.mjs --check   # 고치지 않고 다른 곳만 알림(check.mjs 가 씀)
// 게재년월은 scripts/review/portfolio/pub-dates.json(pub-dates.mjs 가 모음). 공유 연구자는 sync-subset.mjs 가 맡습니다.
// 뺀 논문은 화면에 다시 넣지 않도록 월간 후보(update-openalex.mjs)에서도 같은 기준으로 거릅니다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadData, saveData, readBlocks, writeBlocks, listFiles, norm } from './lib.mjs';
import { dateDirs, loadDates, scopeOf, stamp } from './pub-dates.mjs';

export function run(check = false) {
  const saved = loadDates();
  const notes = [];
  for (const dir of dateDirs()) {
    const data = loadData(dir);
    const from = data.dateFrom;
    let dataChanged = false;
    for (const r of data.researchers.filter((x) => !x.shared)) {
      const lf = listFiles(dir, r.slug);
      const removed = new Set();
      for (const f of [lf.kci, lf.intl].filter(Boolean)) {
        const fp = path.join(dir, f);
        if (!fs.existsSync(fp)) continue;
        const { text, blocks } = readBlocks(fp);
        const out = {};
        for (const [name, arr] of Object.entries(blocks)) {
          out[name] = [];
          for (const p of arr) {
            const s = scopeOf(p, from, saved);
            if (s.unsure) notes.push(`${r.slug}: "${p.title.slice(0, 40)}" 게재년월이 없어 ${from} 이후인지 모릅니다.`);
            if (!s.keep) { removed.add(norm(p.title)); notes.push(`${r.slug}: ${s.d?.date ?? p.year} "${p.title.slice(0, 50)}" — 기준일 전이라 뺌`); continue; }
            out[name].push(stamp(p, s.d));
          }
        }
        const next = text.replace(/(window\.(\w+)\s*=\s*)(\[\]|\[[\s\S]*?\n\]);/g, (all, head, name) => head + (out[name].length ? JSON.stringify(out[name], null, 2) : '[]') + ';');
        if (next !== text) {
          if (check) notes.push(`오류: ${f} 게재년월·기간이 pub-dates.json 과 다릅니다. node scripts/portfolio/apply-pub-dates.mjs 를 실행하세요.`);
          else writeBlocks(fp, text, out);
        }
      }
      for (const key of ['kciPublications', 'publications']) {
        const arr = r[key] ?? [];
        const next = arr.filter((p) => !removed.has(norm(p.title)) && scopeOf(p, from, saved).keep)
          .map((p) => stamp(p, scopeOf(p, from, saved).d));
        if (JSON.stringify(next) !== JSON.stringify(arr)) { r[key] = next; dataChanged = true; }
      }
    }
    if (dataChanged) {
      if (check) notes.push('오류: data/researchers.json 게재년월·기간이 pub-dates.json 과 다릅니다. node scripts/portfolio/apply-pub-dates.mjs 를 실행하세요.');
      else saveData(dir, data);
    }
  }
  return notes;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const notes = run(check);
  for (const n of notes) console.log(n);
  if (check && notes.some((n) => n.startsWith('오류'))) process.exit(1);
}
