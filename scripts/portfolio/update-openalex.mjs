// 연구자 포트폴리오의 OpenAlex 부분을 매월 갱신합니다 (GitHub Actions 'Portfolio monthly update'가 실행).
//   node scripts/portfolio/update-openalex.mjs
// 하는 일
//   1. 해외 목록(*-international-publications.js)과 data/researchers.json 에서 피인용 출처가 OpenAlex인
//      논문의 피인용 수를 DOI로 다시 받아 고칩니다(citationCheckedAt = 오늘). KCI 값은 건드리지 않습니다.
//   2. openalex-snapshot.js(상세 페이지가 OpenAlex 저자 ID로 목록을 보여 주는 연구자)를 다시 받습니다.
//   3. OpenAlex 저자 ID가 있는 연구자(researchers.json 의 openalexAuthorId)의 논문 중 목록에 없는 것을
//      scripts/review/portfolio/new-candidates.yaml 에 적습니다. 사이트에는 넣지 않습니다.
//      likely: 그 논문의 저자 ORCID가 연구자 ORCID와 같음. check: ORCID 확인 안 됨(동명이인일 수 있음).
// KCI는 이 스크립트와 무관합니다(KCI API 호출 금지). 카드의 확인일·asOf는 바꾸지 않습니다(KCI까지 확인한 날 Claude가 바꿈).
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { openalex } from '../lib/openalex.mjs';
import { portfolioDir, subsetDirs, reviewDir, loadData, saveData, readBlocks, writeBlocks, listFiles, dupKeys, norm, today } from './lib.mjs';
import { dateOf } from './pub-dates.mjs';

const dir = portfolioDir();
const DATE = today();
const data = loadData(dir);
const log = [];
const failures = [];
const doiOf = (s) => (s ?? '').toString().toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, '').trim();

// 1. 피인용 (DOI 기준)
// 본 목록과, 별도 목록에만 있는 연구자(shared 아님)의 해외 목록. 별도 목록의 공유 연구자는 sync-subset.mjs 가 본 목록에서 다시 만듭니다.
const lists = [{ dir, data }, ...subsetDirs().map((d) => ({ dir: d, data: loadData(d) }))];
const files = new Map();
for (const L of lists) for (const r of L.data.researchers.filter((x) => !x.shared)) {
  const { intl } = listFiles(L.dir, r.slug);
  if (intl && fs.existsSync(path.join(L.dir, intl))) files.set(path.join(L.dir, intl), { ...readBlocks(path.join(L.dir, intl)), slug: r.slug });
}
const wanted = new Set();
for (const f of files.values()) for (const [k, arr] of Object.entries(f.blocks)) if (k.includes('INTERNATIONAL')) for (const p of arr) if (p.citationDatabase === 'OpenAlex' && doiOf(p.doi)) wanted.add(doiOf(p.doi));
for (const L of lists) for (const r of L.data.researchers.filter((x) => !x.shared)) for (const p of r.publications ?? []) if (p.citationDatabase === 'OpenAlex' && doiOf(p.doi)) wanted.add(doiOf(p.doi));
const found = new Map();
try {
  const list = [...wanted];
  for (let i = 0; i < list.length; i += 50) {
    const part = list.slice(i, i + 50);
    const u = `https://api.openalex.org/works?per-page=50&select=id,doi,cited_by_count&filter=doi:${part.map(encodeURIComponent).join('|')}`;
    for (const w of (await openalex(u)).results) found.set(doiOf(w.doi), { cites: w.cited_by_count, work: w.id });
  }
} catch (e) { failures.push(`피인용 조회 실패: ${e.message}`); }
let citeChanged = 0;
if (found.size) {
  for (const [file, f] of files) {
    for (const [k, arr] of Object.entries(f.blocks)) {
      if (!k.includes('INTERNATIONAL')) continue;
      for (const p of arr) {
        const n = p.citationDatabase === 'OpenAlex' && found.get(doiOf(p.doi));
        if (!n) continue;
        if (p.citations !== n.cites) { log.push(`${f.slug}: OpenAlex 피인용 ${p.citations} → ${n.cites} (${p.doi})`); citeChanged++; }
        p.citations = n.cites; p.citationUrl = n.work; p.citationCheckedAt = DATE;
      }
    }
    writeBlocks(file, f.text, f.blocks);
  }
  for (const L of lists) {
    for (const r of L.data.researchers.filter((x) => !x.shared)) for (const p of r.publications ?? []) {
      const n = p.citationDatabase === 'OpenAlex' && found.get(doiOf(p.doi));
      if (!n) continue;
      p.citationCount = n.cites; p.citationUrl = n.work; p.citationCheckedAt = DATE;
    }
    saveData(L.dir, L.data);
  }
}
log.push(`피인용: OpenAlex 기록 ${wanted.size}편 중 ${found.size}편 확인, ${citeChanged}편 바뀜`);

// OpenAlex 저자 목록 (상세 페이지 publications.js 와 같은 조건)
const keep = (w) => ['article', 'review'].includes(w.type) && w.primary_location?.source?.type === 'journal' && !w.is_paratext && !/^(correction|erratum|corrigendum):/i.test(w.title ?? '');
const trim = (w) => {
  const loc = w.primary_location ?? {}; const src = loc.source ?? {};
  return {
    id: w.id, doi: w.doi, title: w.title, display_name: w.display_name, publication_year: w.publication_year,
    type: w.type, is_paratext: w.is_paratext, cited_by_count: w.cited_by_count, biblio: w.biblio,
    primary_location: { landing_page_url: loc.landing_page_url, raw_source_name: loc.raw_source_name, source: { display_name: src.display_name, type: src.type } },
    authorships: (w.authorships ?? []).map((a) => ({ raw_author_name: a.raw_author_name, author: { id: a.author?.id, display_name: a.author?.display_name }, author_position: a.author_position, is_corresponding: a.is_corresponding })),
  };
};
async function authorWorks(id) {
  const out = [];
  for (let page = 1; page <= 3; page++) {
    const { results } = await openalex(`https://api.openalex.org/works?filter=authorships.author.id:${encodeURIComponent(id)}&per-page=100&sort=publication_year:desc&page=${page}`);
    out.push(...results);
    if (results.length < 100) break;
  }
  return out;
}

// Python json.dumps 기본 모양(", ", ": ")으로 씁니다. 기존 파일과 형식을 맞추기 위함.
const pyDumps = (v) => Array.isArray(v) ? `[${v.map(pyDumps).join(', ')}]`
  : v && typeof v === 'object' ? `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${pyDumps(x)}`).join(', ')}}`
  : JSON.stringify(v ?? null);

// 2. 스냅샷
const snapFile = path.join(dir, 'openalex-snapshot.js');
const snapshotNew = [];
if (fs.existsSync(snapFile)) {
  const t = fs.readFileSync(snapFile, 'utf8');
  const snap = JSON.parse(t.slice(t.indexOf('{', t.indexOf('=')), t.lastIndexOf('}') + 1));
  const next = { date: DATE, works: {} };
  let ok = true;
  for (const [author, oldWorks] of Object.entries(snap.works)) {
    try {
      const works = (await authorWorks(author)).filter(keep).map(trim);
      // OpenAlex 쪽 문제로 목록이 크게 줄면 바꾸지 않습니다.
      if (works.length < oldWorks.length * 0.8) throw new Error(`건수가 ${oldWorks.length} → ${works.length}로 크게 줄어 기존 스냅샷 유지`);
      const before = new Map(oldWorks.map((w) => [w.id, w]));
      const slug = data.researchers.find((r) => listFiles(dir, r.slug).openalexAuthor === author)?.slug ?? author;
      for (const w of works) if (!before.has(w.id)) { snapshotNew.push({ researcher: slug, title: w.title, year: w.publication_year, doi: doiOf(w.doi), openalex: w.id }); log.push(`${slug}: 스냅샷 새 논문 ${w.publication_year} ${w.title?.slice(0, 50)}`); }
      for (const w of oldWorks) if (!works.some((x) => x.id === w.id)) log.push(`${slug}: OpenAlex 목록에서 사라짐 ${w.title?.slice(0, 50)}`);
      next.works[author] = works;
    } catch (e) { ok = false; failures.push(`스냅샷 ${author} 조회 실패: ${e.message}`); }
  }
  if (ok) {
    fs.writeFileSync(snapFile, `/* OpenAlex 조회 스냅샷 (${DATE}). 상세 페이지가 이 값을 씁니다. 매월 scripts/portfolio/update-openalex.mjs 가 다시 받습니다. */\nwindow.OPENALEX_SNAPSHOT = ${pyDumps(next)};\n`);
    log.push(`스냅샷: ${Object.entries(next.works).map(([a, w]) => `${a} ${w.length}건`).join(', ')}`);
  } else log.push('스냅샷: 조회 실패로 기존 파일 유지');
}

// 3. 새 논문 후보 (openalexAuthorId 가 있는 연구자)
const exFile = path.join(reviewDir, 'excluded.yaml');
const excluded = (fs.existsSync(exFile) ? yaml.load(fs.readFileSync(exFile, 'utf8'))?.excluded : null) ?? [];
const candidates = [];
for (const { dir: ldir, data: ldata } of lists) for (const r of ldata.researchers.filter((x) => x.openalexAuthorId && !x.shared)) {
  const sub = ldata.yearFrom != null;
  const { kci, intl } = listFiles(ldir, r.slug);
  const shown = [];
  for (const f of [kci, intl].filter(Boolean)) for (const [, arr] of Object.entries(readBlocks(path.join(ldir, f)).blocks)) shown.push(...arr);
  const known = new Set(shown.flatMap(dupKeys));
  const ex = excluded.filter((x) => x.researcher === r.slug);
  try {
    const works = (await openalex(`https://api.openalex.org/works?filter=authorships.author.id:${r.openalexAuthorId}&per-page=200&sort=publication_year:desc`)).results.filter(keep);
    for (const w of works) {
      if (sub && !(w.publication_year >= ldata.yearFrom)) continue;
      // 게재년월 기준일(dateFrom) 전으로 확인된 논문은 다시 후보로 내지 않습니다(apply-pub-dates.mjs 가 뺀 논문).
      if (sub && ldata.dateFrom) { const d = dateOf({ doi: doiOf(w.doi), title: w.title, year: w.publication_year }); if (d && d.date.length >= 7 && d.date.slice(0, 7) < ldata.dateFrom.slice(0, 7)) continue; }
      const b = w.biblio ?? {};
      const venue = [w.primary_location?.source?.display_name, b.volume && (b.issue ? `${b.volume}(${b.issue})` : b.volume), b.first_page && (b.last_page && b.last_page !== b.first_page ? `${b.first_page}–${b.last_page}` : b.first_page)].filter(Boolean).join(', ');
      const cand = { title: w.title, year: w.publication_year, venue, doi: doiOf(w.doi) };
      if (dupKeys(cand).some((k) => known.has(k))) continue;
      if (ex.some((x) => (x.doi && x.doi.toLowerCase() === cand.doi) || (x.title && norm(x.title) === norm(w.title)))) continue;
      const me = w.authorships.find((a) => a.author?.id?.endsWith(r.openalexAuthorId));
      const orcid = (me?.author?.orcid ?? '').replace('https://orcid.org/', '');
      candidates.push({
        researcher: r.slug, name: r.name, ...(sub ? { list: ldata.collection ?? '별도 목록' } : {}), ...cand,
        authors: w.authorships.map((a) => a.raw_author_name || a.author?.display_name).join(', '),
        citations: w.cited_by_count, openalex: w.id,
        affiliation: (me?.raw_affiliation_strings ?? []).join(' | '),
        confidence: orcid && r.orcid && orcid === r.orcid ? 'likely' : 'check',
      });
    }
  } catch (e) { failures.push(`${r.slug} 후보 조회 실패: ${e.message}`); }
}
fs.mkdirSync(reviewDir, { recursive: true });
fs.writeFileSync(path.join(reviewDir, 'new-candidates.yaml'),
  `# 연구자 포트폴리오 OpenAlex 새 논문 후보 (${DATE}). 사이트에는 아직 넣지 않았습니다.\n` +
  `# likely: 논문의 저자 ORCID가 연구자 ORCID와 같음. check: ORCID로 확인되지 않음 — 동명이인일 수 있어 정대홍 교수 확인 필요.\n` +
  `# 확인한 논문은 해외 목록과 data/researchers.json 에 함께 넣고, 아닌 논문은 excluded.yaml 에 이유와 함께 적습니다.\n` +
  `# snapshot_new: OpenAlex 저자 ID로 목록을 보여 주는 연구자에게 이번에 새로 나타난 논문 (화면에 자동 반영됨, 확인용).\n` +
  yaml.dump({ candidates, snapshot_new: snapshotNew }, { lineWidth: 200 }));
fs.writeFileSync(path.join(reviewDir, 'openalex-log.txt'), [`# ${DATE}`, ...log, ...failures.map((f) => '실패: ' + f)].join('\n') + '\n');

console.log(log.join('\n'));
console.log(`후보 ${candidates.length}편 (likely ${candidates.filter((c) => c.confidence === 'likely').length}), 스냅샷 새 논문 ${snapshotNew.length}편`);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `count=${candidates.length}\nsnapshot_new=${snapshotNew.length}\n`);
if (failures.length) { console.error(failures.join('\n')); process.exit(1); }
