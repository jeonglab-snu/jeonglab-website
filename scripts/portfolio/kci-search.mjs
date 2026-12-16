// 연구자 포트폴리오: KCI OpenAPI로 저자 이름 검색 결과를 받아 검토용 파일로 저장합니다.
// (2026-12-16 정대홍 교수 요청으로 홈페이지 논문 목록과 같은 KCI OpenAPI 방식을 포트폴리오에도 씁니다.)
//   KCI_API_KEY=... node scripts/portfolio/kci-search.mjs 김진영,심지민
// 결과: scripts/review/portfolio/kci-search/<이름>.json (이름이 같은 다른 사람의 논문도 섞여 있으므로 사이트에 바로 넣지 않습니다.)
// 키는 파일·로그에 쓰지 않습니다.
import fs from 'node:fs';
import path from 'node:path';
import { kciArticlesByAuthor } from '../lib/kci.mjs';
import { reviewDir, today } from './lib.mjs';

const names = (process.argv[2] ?? '').split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
if (!names.length) { console.error('이름을 쉼표로 구분해 주세요.'); process.exit(1); }
const out = path.join(reviewDir, 'kci-search');
fs.mkdirSync(out, { recursive: true });
let failed = 0;
for (const name of names) {
  try {
    const records = await kciArticlesByAuthor(name);
    fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify({ name, checkedAt: today(), total: records.length, records }, null, 1) + '\n');
    console.log(`${name}: ${records.length}건`);
  } catch (e) { failed++; console.error(`${name}: 실패 ${e.message}`); }
}
if (failed) process.exit(1);
