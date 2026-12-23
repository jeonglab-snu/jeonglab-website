// 별도 연구자 목록(researchers.json 에 yearFrom 이 있는 폴더)의 '공유 연구자'를 본 목록에서 다시 만듭니다.
//   node scripts/portfolio/sync-subset.mjs           # 파일을 고침
//   node scripts/portfolio/sync-subset.mjs --check   # 고치지 않고 다른 곳만 알림(check.mjs 가 씀)
// 공유 연구자(researchers.json 의 shared: true)는 본 목록에서 이미 조사한 연구자입니다. 새로 조사하지 않고
// 본 목록의 KCI·해외 목록(OpenAlex 스냅샷 포함) 중 yearFrom 이후 논문만 옮겨 싣습니다(정대홍 교수 결정, 2026-12-17).
// 본 목록이 월간 갱신되면 이 스크립트를 돌려 별도 목록도 같은 값으로 맞춥니다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { portfolioDir, subsetDirs, loadData, saveData, readBlocks, listFiles, dupKeys } from './lib.mjs';
import { loadDates, scopeOf, stamp } from './pub-dates.mjs';

const doiOf = (s) => (s ?? '').toString().toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, '').trim();
// publications.js 와 같은 조건
const keep = (w) => ['article', 'review'].includes(w.type) && w.primary_location?.source?.type === 'journal' && !w.is_paratext && !/^(correction|erratum|corrigendum):/i.test(w.title ?? '');
const isDomesticWork = (w) => /한국|Korean|Science Journal|현장과학교육/i.test(w.primary_location?.source?.display_name || '') || /10\.(14697|15737|22251|52618)\//i.test(w.doi || '');
const SAME_WORK_DUPLICATES = new Set(['W3189331562', 'W3182747730']);

function snapshotWorks(main, author) {
  const f = path.join(main, 'openalex-snapshot.js');
  if (!author || !fs.existsSync(f)) return [];
  const t = fs.readFileSync(f, 'utf8');
  return JSON.parse(t.slice(t.indexOf('{', t.indexOf('=')), t.lastIndexOf('}') + 1)).works?.[author] ?? [];
}
function fromWork(w) {
  const b = w.biblio ?? {};
  let vol = b.volume ?? '';
  if (vol && b.issue) vol += `(${b.issue})`;
  const pages = b.first_page && b.last_page && b.first_page !== b.last_page ? `${b.first_page}–${b.last_page}` : (b.first_page ?? '');
  const names = (w.authorships ?? []).map((a) => a.raw_author_name || a.author?.display_name).filter(Boolean);
  return {
    title: String(w.title ?? '').trim(),
    authors: names.length > 30 ? `${names.slice(0, 10).join(', ')} 외 ${names.length - 10}명 (대형 공동연구, 저자 ${names.length}명)` : names.join(', '),
    year: w.publication_year,
    venue: [w.primary_location?.source?.display_name || w.primary_location?.raw_source_name, vol, pages].filter(Boolean).join(', '),
    doi: doiOf(w.doi),
    citations: w.cited_by_count ?? null,
    citationDatabase: 'OpenAlex',
    url: w.doi || w.id,
    citationUrl: w.id,
  };
}
const toJson = (p, kind) => {
  const o = { title: p.title, authors: p.authors, year: p.year, venue: p.venue, doi: p.doi ?? '', kind,
    citationCount: p.citations ?? null, citationDatabase: p.citationDatabase, citationUrl: p.citationUrl || p.url };
  if (p.citationCheckedAt) o.citationCheckedAt = p.citationCheckedAt;
  if (p.published) o.published = p.published;
  if (p.publishedOnline) o.publishedOnline = true;
  if (kind === '국내 학술논문') o.recordUrl = p.url;
  return o;
};
const jsFile = (name, arr) => `window.${name} = ${arr.length ? JSON.stringify(arr, null, 2) : '[]'};\n`;
const PROFILE = ['name', 'englishName', 'affiliations', 'email', 'fields', 'profileUrl', 'orcid', 'openalexAuthorId', 'searchLinks'];

// 한 별도 목록 폴더의 공유 연구자들에 대해 써야 할 파일 내용과 데이터를 계산
export function plan(sub, main = portfolioDir()) {
  const data = loadData(sub);
  const mainData = loadData(main);
  const y0 = data.yearFrom;
  const files = {};
  const problems = [];
  // 기준일(dateFrom)이 있으면 게재년월로 거르고 게재년월을 붙입니다(정대홍 교수 결정, 2026-12-23).
  // 온라인 선공개가 전해인 논문을 놓치지 않으려고 한 해 앞 것부터 봅니다.
  const saved = loadDates();
  const from = data.dateFrom;
  // 통산 목록(career, yearFrom 없음)은 본 목록 기록을 모두 옮깁니다.
  const yMin = y0 == null ? -Infinity : from ? y0 - 1 : y0;
  const inScope = (p) => {
    if (!from) return y0 == null || p.year >= y0;
    const s = scopeOf(p, from, saved);
    if (s.keep && s.unsure) problems.push(`${p.title.slice(0, 40)}: 게재년월이 없어 ${from} 이후인지 모릅니다(scripts/review/portfolio/pub-dates.json).`);
    return s.keep;
  };
  const dated = (p) => (from ? stamp(p, scopeOf(p, from, saved).d) : p);
  for (const r of data.researchers.filter((x) => x.shared)) {
    const m = mainData.researchers.find((x) => x.slug === r.slug);
    if (!m) { problems.push(`${r.slug}: 본 목록에 없는 공유 연구자입니다.`); continue; }
    const lf = listFiles(main, r.slug);
    const blocks = (f) => (f && fs.existsSync(path.join(main, f)) ? readBlocks(path.join(main, f)).blocks : {});
    const kci = (blocks(lf.kci).KCI_PUBLICATIONS ?? []).filter((p) => p.year >= yMin && inScope(p)).map(dated);
    const intl = Object.entries(blocks(lf.intl)).filter(([k]) => k.includes('INTERNATIONAL')).flatMap(([, v]) => v).filter((p) => p.year >= yMin && inScope(p)).map(dated);
    // OpenAlex 스냅샷으로 목록을 보여 주는 연구자(정대홍): 화면과 같은 조건의 논문을 해외 목록 형식으로 옮김.
    // KCI 목록과 같은 논문(DOI·제목·권호 시작 쪽)은 KCI 쪽만 두고, KCI에 없는 국내 학술지 기록은 싣지 않음(별도 목록은 국내 논문을 KCI 기준으로 셈).
    const known = new Set([...kci, ...intl].flatMap(dupKeys));
    let droppedDomestic = 0;
    for (const w of snapshotWorks(main, lf.openalexAuthor)) {
      if (!keep(w) || w.publication_year < yMin || SAME_WORK_DUPLICATES.has(String(w.id).replace('https://openalex.org/', ''))) continue;
      const p = fromWork(w);
      if (dupKeys(p).some((k) => known.has(k))) continue;
      if (isDomesticWork(w)) { droppedDomestic++; continue; }
      if (!inScope(p)) continue;
      dupKeys(p).forEach((k) => known.add(k));
      intl.push(dated(p));
    }
    intl.sort((a, b) => b.year - a.year || a.title.localeCompare(b.title));
    files[`${r.slug}-kci-publications.js`] = jsFile('KCI_PUBLICATIONS', kci);
    files[`${r.slug}-international-publications.js`] = jsFile('INTERNATIONAL_PUBLICATIONS', intl);
    const entry = { ...r };
    for (const k of PROFILE) if (m[k] !== undefined) entry[k] = m[k];
    entry.kciPublications = kci.map((p) => toJson(p, '국내 학술논문'));
    entry.publications = intl.map((p) => toJson(p, '해외 학술논문'));
    entry.lastUpdatedAt = m.lastUpdatedAt;
    entry.syncNote = droppedDomestic ? `본 목록 OpenAlex 스냅샷의 KCI 미수록 국내 학술지 기록 ${droppedDomestic}건은 싣지 않음` : undefined;
    if (entry.syncNote === undefined) delete entry.syncNote;
    Object.assign(r, entry);
  }
  return { data, files, problems };
}

export function run(check = false) {
  const main = portfolioDir();
  const diffs = [];
  for (const sub of subsetDirs()) {
    const before = JSON.stringify(loadData(sub));
    const { data, files, problems } = plan(sub, main);
    diffs.push(...problems);
    for (const [f, text] of Object.entries(files)) {
      const fp = path.join(sub, f);
      const old = fs.existsSync(fp) ? fs.readFileSync(fp, 'utf8') : null;
      if (old === text) continue;
      if (check) diffs.push(`${f}: 본 목록과 다릅니다. node scripts/portfolio/sync-subset.mjs 를 실행하세요.`);
      else fs.writeFileSync(fp, text);
    }
    if (JSON.stringify(data) !== before) {
      if (check) diffs.push('data/researchers.json: 공유 연구자 기록이 본 목록과 다릅니다. node scripts/portfolio/sync-subset.mjs 를 실행하세요.');
      else saveData(sub, data);
    }
  }
  return diffs;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const diffs = run(check);
  for (const d of diffs) console.error((check ? '오류  ' : '') + d);
  if (check && diffs.length) process.exit(1);
  console.log(check ? '별도 목록 공유 연구자: 본 목록과 같음' : `별도 목록 ${subsetDirs().length}개 맞춤`);
}
