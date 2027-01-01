// 연구자 포트폴리오(숨김 페이지) 검사. 빌드·배포 전에 실행되며, 오류가 있으면 배포를 멈춥니다.
//   node scripts/portfolio/check.mjs
// 규칙 (README '연구자 포트폴리오' 절)
//   1. 모든 HTML에 noindex,nofollow. 내부 링크는 상대 경로만. API 키·토큰을 넣지 않음.
//   2. (없앰) 정대홍 교수 페이지(2026-12-16)와 서지 분석 '함께 등재'의 정대홍 교수 포함·링크(2026-12-17)는 정대홍 교수 결정으로 허용.
//   3. 피인용: 확인한 수(0 포함)는 숫자 + 출처(citationDatabase) + 근거 주소, 확인 불가는 null 또는 "N.A.". 학위논문은 피인용 없음.
//   4. 같은 논문이 한 연구자 목록에 두 번 나오면 안 됨: DOI, 같은 해의 같은 제목, 같은 해의 같은 권(호)·시작 쪽.
//   5. 목록 파일(*-kci-publications.js)과 data/researchers.json 의 KCI 목록·피인용이 같아야 함.
//   6. 목록 카드: 연구자 수, 총 연구논문 수(7번), 연구자별 확인일(lastUpdatedAt), 상단 '최신 자료 반영'(asOf)이 데이터와 같아야 함.
//   7. 목록 카드 '논문 키워드': data/research-categories.json 이 분류 규칙(research-categories.yaml)으로 다시 셌을 때와 같고,
//      카드 표시(키워드·국제학술지 논문 수)가 그 파일과 같으며, KCI·해외 목록 논문이 모두 분류에 들어 있어야 함(빠지면 gen-categories.cjs 를 다시 돌림).
//   8. 별도 목록(researchers.json 에 yearFrom 이 있는 폴더): 목록의 모든 논문이 yearFrom 이후.
//      dateFrom 이 있으면(2026-12-23) 논문마다 게재년월(published)이 기준일 이후, 공유하지 않는 연구자 목록이 pub-dates.json 과 같음(apply-pub-dates.mjs --check).
//      게재년월이 없는 논문은 경고.
//   9. 별도 목록의 공유 연구자(shared: true)는 본 목록 기록과 같아야 함(sync-subset.mjs --check).
//  11. 별도 목록 첫 화면의 분야별 요약표(2026-12-21)가 data/research-categories.json 과 같음.
//  12. 별도 목록의 저술·교재 절이 data/books.json·본 목록 기록과 같음(gen-books.mjs --check).
//  13. 주저자 근거 파일이 저장된 확인 결과와 같음(gen-roles.mjs --check).
//  14. 통산 목록(career) 카드의 5년 단위 과학·교육 논문 수 그림(2026-12-24)이 목록의 연도·분야별 편수와 같음.
//  15. 별도 목록(최근판·통산판)의 연구자 순서가 이름 가나다순(2026-12-24).
//  16. 확장 목록(base, 2026-12-24): 기준 명단(인포스피어)의 카드·요약표 줄이 기준 폴더와 같고, 두 명단이 겹치지 않음.
//  10. 분야 구분(2026-12-21): 폴더마다 같은 publication-fields.js, 연구자 기록 페이지가 publication-fields.js·field-groups.js 를 불러옴,
//      카드의 '과학 분야 N편 · 교육 분야 N편'이 data/research-categories.json 의 fields 와 같고 합이 총 연구논문 수.
//   1~7번은 폴더마다 따로 검사합니다.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { portfolioDirs, loadData, readBlocks, listFiles, norm, dupKeys } from './lib.mjs';
const { loadRules, classify, cardHtml, intlHtml, totalHtml, fieldsHtml, trendOf, trendHtml, loadOrientation, legendHtml, TREND_ROWS, summaryHtml, loadBase, SUMMARY_START, SUMMARY_END } = createRequire(import.meta.url)('./categories.cjs');

import { run as syncCheck } from './sync-subset.mjs';
import { run as datesCheck } from './apply-pub-dates.mjs';
import { run as booksCheck } from './gen-books.mjs';
import { plan as rolePlan } from './gen-roles.mjs';
const errors = [];
const orientation = loadOrientation();
const warnings = [];
const dot = (d) => d.replaceAll('-', '.');

// 폴더마다 검사합니다(본 목록 + 별도 목록). 별도 목록(researchers.json 의 yearFrom)은 아래 8·9번도 검사합니다.
let totalPeople = 0;
const dirs = portfolioDirs();
for (const dir of dirs) {
const rel = (f) => path.relative(dir, f);
const label = dirs.length > 1 ? `[폴더 ${dirs.indexOf(dir) + 1}] ` : '';
const errCount = errors.length;
// 1·2. 파일 전체 검사
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = walk(dir);
for (const f of files) {
  if (!/\.(html|js|json|css)$/.test(f)) continue;
  const t = fs.readFileSync(f, 'utf8');
  const r = rel(f);
  if (f.endsWith('.html') && !/<meta name="robots" content="noindex,nofollow">/.test(t)) errors.push(`${r}: noindex,nofollow 메타 태그가 없습니다.`);
  for (const m of t.matchAll(/\b(?:href|src)="(\/(?!\/)[^"]*)"/g)) errors.push(`${r}: 절대 경로 ${m[1]} — 상대 경로로 바꾸세요.`);
  if (/api[_-]?key\s*[=:]|\bsk-[A-Za-z0-9_-]{16,}|\bbearer\s+[A-Za-z0-9._-]{16,}|\bgh[pousr]_[A-Za-z0-9]{20,}/i.test(t)) errors.push(`${r}: API 키·토큰으로 보이는 문자열이 있습니다.`);
}

// 데이터
const data = loadData(dir);
const recs = data.researchers ?? [];
const index = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const cards = [...index.matchAll(/<article class="person-card"[\s\S]*?<\/article>/g)].map((m) => m[0]);
const countText = index.match(/(\d+)명 연구자/);
const base = loadBase(dir, data);
const people = recs.length + (base?.rows.length ?? 0);
if (!countText || Number(countText[1]) !== people) errors.push(`index.html: 상단 연구자 수(${countText?.[1] ?? '없음'})가 데이터의 ${people}명과 다릅니다.`);
if (cards.length !== recs.length) errors.push(`index.html: 연구자 카드 ${cards.length}개, 데이터 ${recs.length}명.`);
if (!index.includes(`최신 자료 반영 ${dot(data.asOf)}`)) errors.push(`index.html: '최신 자료 반영' 날짜가 데이터 asOf(${data.asOf})와 다릅니다.`);

const catPath = path.join(dir, 'data', 'research-categories.json');
const catData = fs.existsSync(catPath) ? JSON.parse(fs.readFileSync(catPath, 'utf8')) : {};
const catRules = loadRules();

function checkCitation(where, p, kind) {
  const c = p[kind === 'js' ? 'citations' : 'citationCount'];
  if (c === null || c === undefined || c === 'N.A.') return;
  const n = typeof c === 'string' && /^\d+$/.test(c) ? Number(c) : c;
  if (!Number.isInteger(n) || n < 0) { errors.push(`${where}: 피인용 값 ${JSON.stringify(c)} — 0 이상의 정수 또는 "N.A."만 씁니다.`); return; }
  if (!p.citationDatabase) errors.push(`${where}: 피인용 ${n}의 출처(citationDatabase)가 없습니다.`);
  if (!(p.citationUrl || p.recordUrl || p.url)) errors.push(`${where}: 피인용 ${n}의 근거 주소(citationUrl·recordUrl·url)가 없습니다.`);
}

for (const r of recs) {
  const s = r.slug;
  for (const f of ['index.html', 'analysis.html']) if (!fs.existsSync(path.join(dir, 'researchers', s, f))) errors.push(`researchers/${s}/${f} 가 없습니다.`);
  if (!fs.existsSync(path.join(dir, 'researchers', s, 'index.html'))) continue;
  { const page = fs.readFileSync(path.join(dir, 'researchers', s, 'index.html'), 'utf8');
    if (!page.includes('src="../../publication-fields.js"') || !page.includes('src="../../field-groups.js"')) errors.push(`researchers/${s}/index.html: publication-fields.js·field-groups.js 를 불러오지 않습니다(과학·교육 분야 묶음).`); }
  const card = cards.find((c) => c.includes(`data-person="${r.name} `) || c.includes(`researchers/${s}/`));
  if (!card) errors.push(`index.html: ${r.name}(${s}) 카드가 없습니다.`);
  else {
    if (/KCI 논문 \d+건/.test(card)) errors.push(`index.html: ${r.name} 카드에 예전 'KCI 논문 N건' 표기가 남아 있습니다. 총 연구논문 수로 바꿉니다.`);
    if (r.lastUpdatedAt && !card.includes(`datetime="${r.lastUpdatedAt}"`)) errors.push(`index.html: ${r.name} 카드의 확인일이 데이터 lastUpdatedAt(${r.lastUpdatedAt})과 다릅니다.`);
  }
  for (const d of r.dissertations ?? []) if ('citationCount' in d || 'citations' in d) errors.push(`${s}: 학위논문 "${d.title.slice(0, 30)}"에 피인용이 있습니다. 학위논문은 피인용을 조사하지 않습니다.`);
  (r.kciPublications ?? []).forEach((p, i) => checkCitation(`${s} researchers.json kciPublications[${i}]`, p, 'json'));
  (r.publications ?? []).forEach((p, i) => checkCitation(`${s} researchers.json publications[${i}]`, p, 'json'));

  // 화면 목록 (KCI + 해외)
  const lf = listFiles(dir, s);
  const shown = [];
  for (const [label, file] of [['KCI', lf.kci], ['해외', lf.intl]]) {
    if (!file) { if (label === 'KCI') errors.push(`researchers/${s}/index.html: KCI 목록 파일을 불러오지 않습니다.`); continue; }
    const fp = path.join(dir, file);
    if (!fs.existsSync(fp)) { errors.push(`${file} 가 없습니다.`); continue; }
    const { blocks } = readBlocks(fp);
    const arr = label === 'KCI' ? blocks.KCI_PUBLICATIONS : Object.entries(blocks).filter(([k]) => k.includes('INTERNATIONAL')).flatMap(([, v]) => v);
    if (!arr) { errors.push(`${file}: window.KCI_PUBLICATIONS 목록을 읽지 못했습니다.`); continue; }
    arr.forEach((p, i) => { checkCitation(`${file}[${i}]`, p, 'js'); shown.push({ ...p, _where: `${file}[${i}]` }); });
    if (label === 'KCI') {
      const json = new Map((r.kciPublications ?? []).map((p) => [norm(p.title), p]));
      if (json.size !== arr.length) errors.push(`${s}: KCI 목록 ${arr.length}건, researchers.json ${(r.kciPublications ?? []).length}건 — 두 곳을 맞추세요.`);
      for (const p of arr) {
        const j = json.get(norm(p.title));
        if (!j) errors.push(`${file}: "${p.title.slice(0, 40)}"가 researchers.json 에 없습니다.`);
        else if ((j.citationCount ?? null) !== (p.citations ?? null)) errors.push(`${file}: "${p.title.slice(0, 40)}" 피인용 ${p.citations}, researchers.json ${j.citationCount}.`);
      }
    }
  }
  // 7. 논문 키워드
  const cat = catData[s];
  if (!cat) errors.push(`data/research-categories.json: ${r.name}(${s})의 논문 키워드가 없습니다. node scripts/portfolio/gen-categories.cjs 를 실행하세요.`);
  else if (!catRules[s]) errors.push(`research-categories.yaml: ${s} 규칙이 없습니다.`);
  else {
    const n = catRules[s].categories?.length ?? 0;
    if (n < 3 || n > 5) errors.push(`research-categories.yaml: ${s} 카테고리는 3~5개입니다(지금 ${n}개).`);
    const again = classify(catRules[s], cat.papers.map((p) => p.title));
    const { international, fields, fieldIntl, trend, ...catOnly } = cat;
    if (JSON.stringify(again) !== JSON.stringify(catOnly)) errors.push(`data/research-categories.json: ${s} 분류가 규칙과 다릅니다. gen-categories.cjs 를 다시 실행하세요.`);
    if (card && /<div class="(?:fields|paper-topics)"/.test(card)) errors.push(`index.html: ${r.name} 카드에 예전 분야 태그가 남아 있습니다. 논문 키워드로 대체합니다.`);
    if (card && !card.includes(cardHtml(cat, data.yearFrom, data.dateFrom))) errors.push(`index.html: ${r.name} 카드의 논문 키워드가 data/research-categories.json 과 다릅니다.`);
    if (card && !card.includes(totalHtml(cat.total, data.yearFrom, data.dateFrom))) errors.push(`index.html: ${r.name} 카드의 총 연구논문 수가 data/research-categories.json(${cat.total})과 다릅니다.`);
    const intlSource = Boolean(lf.intl) || /openalex-snapshot\.js/.test(fs.readFileSync(path.join(dir, 'researchers', s, 'index.html'), 'utf8'));
    if (international === undefined) errors.push(`data/research-categories.json: ${s} 국제학술지 논문 수가 없습니다.`);
    else if ((international === 'N.A.') === intlSource) errors.push(`${s}: 국제학술지 논문 수는 해외 목록을 실은 연구자만 숫자, 아니면 N.A.입니다(지금 ${international}).`);
    else if (card && !card.includes(intlHtml(international))) errors.push(`index.html: ${r.name} 카드의 국제학술지 논문 수가 data/research-categories.json(${international})과 다릅니다.`);
    if (!fields || fields.science + fields.education !== cat.total) errors.push(`data/research-categories.json: ${s} 분야별 논문 수(fields)가 없거나 합이 총 ${cat.total}편과 다릅니다. gen-categories.cjs 를 다시 실행하세요.`);
    else if (card && !card.includes(fieldsHtml(fields))) errors.push(`index.html: ${r.name} 카드의 분야별 논문 수가 data/research-categories.json 과 다릅니다.`);
    // 14. 통산 목록 카드의 5년 단위 그림: 구간별 편수가 목록의 연도와 같고, 합이 분야별 편수와 같고, 카드 그림이 데이터와 같아야 함
    if (data.career === true) {
      const total = (i) => (trend ?? []).reduce((a, t) => a + t[i], 0);
      const perSpan = (rows) => JSON.stringify(rows.map((t) => [t[0], t[1], t[2] + t[3]]));
      const years = shown.map((p) => ({ year: p.published ? Number(String(p.published).slice(0, 4)) : p.year, title: p.title }));
      // 세부 분류: 분류된 논문만 교육으로 보고 다시 세면 '분류 전' 칸을 뺀 나머지가 같아야 함
      const kindOf = orientation(s);
      const kinds = (rows) => JSON.stringify(rows.map((t) => t[4]?.slice(0, -1)));
      if (!trend?.length || total(2) !== fields?.science || total(3) !== fields?.education) errors.push(`data/research-categories.json: ${s} 5년 단위 논문 수(trend)가 없거나 합이 분야별 편수와 다릅니다. gen-categories.cjs 를 다시 실행하세요.`);
      else if (shown.length === cat.total && (years.some((p) => !(p.year <= trend[0][1])) || perSpan(trendOf(years, trend[0][1])) !== perSpan(trend))) errors.push(`data/research-categories.json: ${s} 5년 단위 논문 수가 목록의 연도와 다릅니다. gen-categories.cjs 를 다시 실행하세요.`);
      else if (trend.some((t) => t[4]?.reduce((a, n) => a + n, 0) !== t[3]) || (shown.length === cat.total && kinds(trendOf(years.map((p) => ({ ...p, field: kindOf(p.title) === 'U' ? 'science' : 'education' })), trend[0][1], kindOf)) !== kinds(trend))) errors.push(`data/research-categories.json: ${s} 교육 세부 분류 편수가 education-orientation.json 과 다릅니다. gen-categories.cjs 를 다시 실행하세요.`);
      else if (card && !card.includes(trendHtml(cat))) errors.push(`index.html: ${r.name} 카드의 5년 단위 그림이 data/research-categories.json 과 다릅니다. gen-categories.cjs 를 다시 실행하세요.`);
    }
    if (data.career === true && trend?.length) {
      const pending = trend.slice(0, TREND_ROWS).reduce((a, t) => a + (t[4]?.at(-1) ?? 0), 0);
      if (pending) warnings.push(`${label}${r.name}: 교육 세부 분류를 기다리는 논문 ${pending}건(카드 그림에 '분류 전'으로 보임, education-orientation.json 에 추가).`);
    }
    const titles = new Set(cat.papers.map((p) => norm(p.title)));
    const missing = shown.filter((p) => !titles.has(norm(p.title)));
    if (missing.length > Math.max(0, shown.length - cat.total)) errors.push(`${s}: 목록 논문 ${missing.length}건(예: "${missing[0].title.slice(0, 30)}")이 논문 키워드 분류에 없습니다. gen-categories.cjs 를 다시 실행하세요.`);
  }
  // 4. 중복
  const seen = new Map();
  for (const p of shown) {
    for (const k of new Set(dupKeys(p))) {
      const prev = seen.get(k);
      if (prev && prev !== p._where) errors.push(`${s}: ${p._where} 과 ${prev} 가 같은 논문으로 보입니다 (${k.split(':')[0]} 일치). 하나로 합치세요.`);
      else seen.set(k, p._where);
    }
  }
}


// 8. 별도 목록: yearFrom 이전 논문이 없어야 함 (통산 목록 career 는 11번 요약표만)
if (data.yearFrom != null || data.career === true) {
  // 11. 별도 목록 첫 화면의 분야별 요약표: 연구자마다 한 줄, 숫자가 data/research-categories.json 과 같아야 함
  const i = index.indexOf(SUMMARY_START), j = index.indexOf(SUMMARY_END);
  if (i < 0 || j < i) errors.push('index.html: 분야별 요약표가 없습니다. gen-categories.cjs 를 실행하세요.');
  else {
    const tbl = index.slice(i, j);
    for (const r of recs) {
      const c = catData[r.slug];
      const row = tbl.match(new RegExp(`<a href="researchers/${r.slug}/index.html">[^<]*</a>(?: <small>[^<]*</small>)?</th>((?:<td[^>]*>[^<]*</td>){6})`));
      const page = fs.readFileSync(path.join(dir, 'researchers', r.slug, 'index.html'), 'utf8');
      const books = (page.match(/<section class="detail-section writing-section">[\s\S]*?<\/section>/)?.[0].match(/<article class="writing-card">/g) ?? []).length;
      const nums = row ? [...row[1].matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map((m) => m[1]) : null;
      const want = c?.fields && c.fieldIntl ? [c.fields.science, c.fieldIntl.science, c.fields.education, c.fieldIntl.education, c.total, books].map(String) : null;
      if (!nums || !want || nums.join('|') !== want.join('|')) errors.push(`index.html: 분야별 요약표의 ${r.name} 줄이 data/research-categories.json 과 다릅니다. gen-categories.cjs 를 다시 실행하세요.`);
    }
  }
  if (data.career === true && !index.includes(legendHtml([...recs.map((r) => catData[r.slug] ?? {}), ...(base?.rows ?? []).map((b) => b.cat)]))) errors.push('index.html: 5년 단위 그림의 색 안내가 자료와 다릅니다. gen-categories.cjs 를 다시 실행하세요.');
  // 16. 확장 목록(base): 기준 명단의 카드와 묶음별 요약표가 기준 폴더와 같고, 두 명단에 같은 사람이 없음
  if (base) {
    const rows = recs.map((r) => ({ dept: r.department, slug: r.slug, name: r.name, cat: catData[r.slug], books: (fs.readFileSync(path.join(dir, 'researchers', r.slug, 'index.html'), 'utf8').match(/<article class="writing-card">/g) ?? []).length }));
    if (!index.includes(base.html) || !index.includes(summaryHtml(rows, data, base))) errors.push('index.html: 기준 명단의 카드나 요약표가 기준 폴더와 다릅니다. gen-categories.cjs 를 다시 실행하세요.');
    for (const r of recs) if (base.rows.some((b) => b.slug === r.slug)) errors.push(`확장 목록: ${r.name}(${r.slug})이 기준 명단에도 있습니다.`);
  }
  // 15. 별도 목록은 연구자 이름 가나다순(정대홍 교수 결정, 2026-12-24): 카드·요약표·researchers.json 이 같은 순서. 한글 이름 다음에 영문 이름.
  {
    const want = recs.map((r) => r.slug).sort((a, b) => new Intl.Collator('ko').compare(recs.find((r) => r.slug === a).name, recs.find((r) => r.slug === b).name)).join();
    const inOrder = (list) => list.join() === want;
    const cardSlugs = cards.map((c) => c.match(/researchers\/([a-z-]+)\//)?.[1]);
    const rowSlugs = i >= 0 ? [...index.slice(i, j).matchAll(/<a href="researchers\/([a-z-]+)\/index\.html">/g)].map((m) => m[1]) : [];
    if (!inOrder(recs.map((r) => r.slug)) || !inOrder(cardSlugs) || !inOrder(rowSlugs)) errors.push('연구자 순서가 이름 가나다순이 아닙니다(researchers.json, index.html 카드·요약표).');
  }
  if (data.yearFrom != null) for (const r of recs) {
    const lf = listFiles(dir, r.slug);
    for (const f of [lf.kci, lf.intl].filter(Boolean)) {
      if (!fs.existsSync(path.join(dir, f))) continue;
      for (const [, arr] of Object.entries(readBlocks(path.join(dir, f)).blocks)) for (const p of arr) {
        if (data.dateFrom) {
          if (!p.published) { warnings.push(`${label}${f}: "${p.title.slice(0, 40)}" 게재년월이 없습니다(pub-dates.mjs → apply-pub-dates.mjs).`); if (!(p.year > Number(data.dateFrom.slice(0, 4)))) errors.push(`${f}: "${p.title.slice(0, 40)}"(${p.year}) 게재년월이 없어 ${data.dateFrom} 이후인지 알 수 없습니다.`); }
          else if (String(p.published).slice(0, 7) < data.dateFrom.slice(0, 7)) errors.push(`${f}: "${p.title.slice(0, 40)}"(게재 ${p.published})는 이 목록의 기간(${data.dateFrom} 이후) 밖입니다.`);
        } else if (!(p.year >= data.yearFrom)) errors.push(`${f}: "${p.title.slice(0, 40)}"(${p.year})는 이 목록의 기간(${data.yearFrom}년 이후) 밖입니다.`);
      }
    }
  }
}
for (let i = errCount; i < errors.length; i++) errors[i] = label + errors[i];
totalPeople += recs.length;
}
// 10. 분야 구분 규칙 파일은 폴더마다 같아야 함
{ const texts = dirs.map((d) => { const f = path.join(d, 'publication-fields.js'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; });
  if (texts.some((x) => x === null)) errors.push('publication-fields.js 가 없는 포트폴리오 폴더가 있습니다.');
  else if (new Set(texts).size > 1) errors.push('publication-fields.js 가 폴더마다 다릅니다. 같은 내용으로 맞추세요.'); }
// 9. 별도 목록의 공유 연구자가 본 목록과 같은지
errors.push(...syncCheck(true));
// 8. 별도 목록(dateFrom)의 게재년월이 pub-dates.json 과 같은지
errors.push(...datesCheck(true).filter((n) => n.startsWith('오류')).map((n) => n.replace(/^오류: /, '')));
// 12. 별도 목록 저술·교재 절이 data/books.json·본 목록과 같은지
errors.push(...booksCheck(true));
// 13. 주저자 근거 파일이 저장된 확인 결과(author-roles.yaml·kci-roles.json·openalex-roles.json)와 같은지
for (const [f, text] of Object.entries(rolePlan())) {
  if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== text) errors.push('publication-corresponding-evidence.js 가 저장된 저자 역할 근거와 다릅니다. node scripts/portfolio/gen-roles.mjs 를 실행하세요.');
}

for (const w of warnings) console.warn('경고  ' + w);
if (errors.length) {
  for (const e of errors) console.error('오류  ' + e);
  console.error(`\n연구자 포트폴리오: ${errors.length}건의 문제가 있습니다.`);
  process.exit(1);
}
console.log(`연구자 포트폴리오 ${dirs.length}개 목록, ${totalPeople}명 검사 통과 (경고 ${warnings.length}건).`);
