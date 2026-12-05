// 학술지 지표 표(content/site/journals.yaml)를 자동으로 채웁니다. 내부용이며 사이트에는 표시하지 않습니다.
// - 논문 목록의 학술지마다 한 줄. DOI가 있는 논문으로 OpenAlex 학술지(source)를 찾습니다.
// - if_estimate: OpenAlex 2년 평균 피인용(2yr_mean_citedness). 공식 JCR IF와 계산 방식이 비슷한 근사치입니다.
// - sjr, sjr_quartile: SCImago Journal Rank(무료 공개 자료). 내려받지 못하면 이전 값을 그대로 둡니다.
// - jif, jif_year, note: 사람이 직접 적는 칸(공식 JCR IF 등). 스크립트는 건드리지 않습니다.
// - 값이 없으면(주로 DOI 없는 국내 학술지) 비워 두고, 보고서에는 N.A.로 표시합니다.
// 실행: node scripts/update-journals.mjs   (OPENALEX_API_KEY 있으면 사용)
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { openalex } from './lib/openalex.mjs';
import { loadPubs, norm } from './lib/pubs.mjs';

const file = path.join(process.cwd(), 'content/site/journals.yaml');
const today = new Date().toISOString().slice(0, 10);
const MANUAL = ['jif', 'jif_year', 'note'];

const old = fs.existsSync(file) ? (yaml.load(fs.readFileSync(file, 'utf8'))?.journals ?? []) : [];
const pubs = loadPubs().map((p) => p.data).filter((d) => d.venue);

// 1) DOI → OpenAlex source
const srcOfDoi = new Map();
const withDoi = pubs.filter((d) => d.doi);
for (let i = 0; i < withDoi.length; i += 50) {
  const dois = withDoi.slice(i, i + 50).map((d) => encodeURIComponent(d.doi.toLowerCase()));
  const r = await openalex(`https://api.openalex.org/works?per-page=50&select=doi,primary_location&filter=doi:${dois.join('|')}`);
  for (const w of r.results) {
    const s = w.primary_location?.source;
    if (s?.id && s.type !== 'repository') srcOfDoi.set(w.doi.replace('https://doi.org/', '').toLowerCase(), s.id.split('/').pop());
  }
}

// 2) 학술지 묶기: OpenAlex source가 있으면 그것으로, 없으면 학술지 이름으로
const groups = new Map(); // key -> { openalex, venues:Set, papers }
const venueToKey = new Map();
for (const d of pubs) {
  const sid = d.doi ? srcOfDoi.get(d.doi.toLowerCase()) : undefined;
  if (sid) venueToKey.set(norm(d.venue), sid);
}
for (const d of pubs) {
  const sid = (d.doi && srcOfDoi.get(d.doi.toLowerCase())) || venueToKey.get(norm(d.venue));
  const key = sid ?? 'venue:' + norm(d.venue);
  const g = groups.get(key) ?? { openalex: sid ?? null, venues: new Set(), papers: 0 };
  g.venues.add(d.venue); g.papers++;
  groups.set(key, g);
}

// 3) OpenAlex 학술지 지표
const src = new Map();
const ids = [...groups.values()].map((g) => g.openalex).filter(Boolean);
for (let i = 0; i < ids.length; i += 50) {
  const r = await openalex(`https://api.openalex.org/sources?per-page=50&select=id,display_name,issn_l,issn,summary_stats&filter=ids.openalex:${ids.slice(i, i + 50).join('|')}`);
  for (const s of r.results) src.set(s.id.split('/').pop(), s);
}

// 4) SCImago SJR (실패해도 계속)
const sjrByIssn = new Map();
let sjrYear = null;
try {
  const res = await fetch('https://www.scimagojr.com/journalrank.php?out=xls');
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const text = await res.text();
  const lines = text.split(/\r?\n/);
  const head = lines[0].split(';').map((h) => h.replace(/"/g, '').trim());
  const col = (n) => head.indexOf(n);
  const [ci, cs, cq] = [col('Issn'), col('SJR'), col('SJR Best Quartile')];
  if (ci < 0 || cs < 0) throw new Error('형식이 바뀜: ' + head.slice(0, 8).join(','));
  for (const line of lines.slice(1)) {
    const c = line.split(';').map((x) => x.replace(/"/g, '').trim());
    if (!c[ci]) continue;
    const v = { sjr: Number(c[cs].replace(',', '.')) || null, q: /^Q[1-4]$/.test(c[cq]) ? c[cq] : null };
    for (const issn of c[ci].split(',')) sjrByIssn.set(issn.trim().toUpperCase(), v);
  }
  sjrYear = new Date().getFullYear() - 1;
  console.log(`SCImago: ${sjrByIssn.size} ISSN 읽음`);
} catch (e) {
  console.log(`SCImago를 받지 못해 SJR은 이전 값을 유지합니다: ${e.message}`);
}

// 5) 표 만들기 (사람이 적은 칸은 유지)
const findOld = (g) => old.find((o) => (g.openalex && o.openalex === g.openalex) || (o.venues ?? []).some((v) => g.venues.has(v)));
const out = [];
for (const g of groups.values()) {
  const s = g.openalex ? src.get(g.openalex) : null;
  const o = findOld(g) ?? {};
  const issn = s?.issn ?? o.issn ?? [];
  const sj = issn.map((x) => sjrByIssn.get(x.replace('-', '').toUpperCase())).find(Boolean);
  const row = {
    name: s?.display_name ?? o.name ?? [...g.venues][0],
    venues: [...g.venues].sort(),
    openalex: g.openalex,
    issn,
    papers: g.papers,
    if_estimate: s ? Math.round((s.summary_stats?.['2yr_mean_citedness'] ?? 0) * 100) / 100 || null : null,
    h_index: s?.summary_stats?.h_index ?? null,
    sjr: sj ? sj.sjr : (o.sjr ?? null),
    sjr_quartile: sj ? sj.q : (o.sjr_quartile ?? null),
    sjr_year: sj ? sjrYear : (o.sjr_year ?? null),
  };
  for (const k of MANUAL) row[k] = o[k] ?? null;
  row.checked = s || sj ? today : (o.checked ?? null);
  out.push(row);
}
out.sort((a, b) => b.papers - a.papers || a.name.localeCompare(b.name));

const header = `# 학술지 지표 표 (내부용, 사이트에 표시하지 않음)
# scripts/update-journals.mjs 가 매월 자동으로 채웁니다(Monthly paper update).
# - if_estimate: OpenAlex 2년 평균 피인용. 공식 JCR Impact Factor의 근사치입니다.
# - sjr, sjr_quartile: SCImago Journal Rank. sjr_year는 SCImago 자료의 기준 연도입니다.
# - jif, jif_year, note: 직접 적는 칸입니다(예: 도서관에서 확인한 공식 JCR IF). 스크립트가 바꾸지 않습니다.
# - 빈 값(null)은 자료가 없는 것입니다(N.A.). 주로 DOI가 없는 국내 학술지입니다.
`;
fs.writeFileSync(file, header + yaml.dump({ journals: out }, { lineWidth: 200, noRefs: true }));
const na = out.filter((r) => r.if_estimate == null).length;
console.log(`학술지 ${out.length}개 (OpenAlex 지표 있음 ${out.length - na}, 없음 ${na}, SJR 있음 ${out.filter((r) => r.sjr != null).length})`);
