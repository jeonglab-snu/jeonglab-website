// KCI OpenAPI로 정대홍 교수의 국내 논문을 받아
//   1. 사이트 목록(content/publications)의 KCI 피인용 수를 갱신하고
//      (citations_source가 kci이거나 비어 있으면 KCI 값으로, openalex인데 KCI 값이 더 크면 KCI로 바꿈.
//       update-citations.mjs 도 같은 방식이라 두 값 중 큰 쪽이 남습니다.)
//   2. DOI도 주소도 없는 논문에는 KCI 서지 페이지 주소(url)를 채우고
//   3. 사이트에 없는 KCI 논문을 scripts/review/kci-candidates.yaml 에 적습니다. 사이트에는 자동으로 넣지 않습니다.
// 피인용 수는 KCI 등재지 안에서의 피인용(citation-count의 kci 값)입니다. 국제 학술지는 OpenAlex 값을 씁니다.
// 실행: KCI_API_KEY=... node scripts/update-kci.mjs   (매월 GitHub Actions가 실행)
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { kciArticlesByAuthor } from './lib/kci.mjs';
import { loadPubs, loadPeople, matchLab, dupKeys, norm } from './lib/pubs.mjs';

const AUTHOR = '정대홍';
const root = process.cwd();
const out = path.join(root, 'scripts/review/kci-candidates.yaml');
const excludedFile = path.join(root, 'scripts/review/kci-excluded.yaml');
const today = new Date().toISOString().slice(0, 10);

const records = await kciArticlesByAuthor(AUTHOR);
if (!records.length) throw new Error('KCI에서 논문을 하나도 받지 못했습니다');

const pubs = loadPubs();
const index = new Map();
for (const p of pubs) for (const k of dupKeys(p.data)) if (!index.has(k)) index.set(k, p);
const excluded = yaml.load(fs.readFileSync(excludedFile, 'utf8'))?.excluded ?? [];
const excludedIds = new Set(excluded.map((x) => x.kci_id));
const people = loadPeople();
people.delete('dae-hong-jeong');

const setField = (text, k, v) => {
  const line = `${k}: ${typeof v === 'number' || /^\w+$/.test(v) && !/^\d/.test(v) ? v : JSON.stringify(v)}`;
  const re = new RegExp(`^${k}:.*$`, 'm');
  return re.test(text) ? text.replace(re, line) : text.replace(/\n?$/, `\n${line}\n`);
};

let matched = 0, changed = 0;
const cands = [];
for (const r of records) {
  const keys = [...dupKeys(r), ...(r.title_en ? dupKeys({ title: r.title_en, year: r.year }) : [])];
  const p = keys.map((k) => index.get(k)).find(Boolean);
  if (!p) {
    if (excludedIds.has(r.id)) continue;
    const me = r.authors.find((a) => a.name === AUTHOR);
    const snu = /서울대|seoul national/i.test(me?.affiliation ?? '');
    const names = r.authors.map((a) => a.name);
    const labMembers = matchLab(names.join(', '), people);
    cands.push({
      title: r.title, title_en: r.title_en || undefined, year: r.year, venue: r.journal, biblio: r.biblio,
      authors: names.join(', '), doi: r.doi || undefined, url: r.url, citations: r.citations_kci,
      jeong_affiliation: me?.affiliation ?? '', lab_members: labMembers, kci_id: r.id,
      // likely: 정대홍 교수 소속이 서울대이거나 연구실 구성원이 공저자. check: 동명이인일 수 있음.
      confidence: snu || labMembers.length ? 'likely' : 'check',
    });
    continue;
  }
  matched++;
  const d = p.data;
  let text = p.text;
  const n = r.citations_kci;
  const src = d.citations_source;
  const useKci = n !== undefined && (src === 'kci' || !src || (src === 'openalex' && n > (d.citations ?? 0)));
  if (useKci) {
    if (d.citations !== n || src !== 'kci') { text = setField(text, 'citations', n); text = setField(text, 'citations_source', 'kci'); }
    text = setField(text, 'citations_checked', today);
  }
  if (!d.doi && !d.url && r.url) text = setField(text, 'url', r.url);
  if (text !== p.text) { fs.writeFileSync(p.file, text); changed++; }
}
cands.sort((a, b) => b.year - a.year);

fs.writeFileSync(out,
  `# KCI 신규 논문 후보 (${today}). KCI에 '${AUTHOR}' 저자로 있지만 사이트에 아직 없는 논문입니다.\n` +
  `# likely: 정대홍 교수 소속이 서울대이거나 연구실 구성원이 공저자. check: 동명이인일 수 있어 확인 필요.\n` +
  `# 확인한 논문은 content/publications/ 로 옮기고, 아닌 논문은 kci-excluded.yaml 에 kci_id 와 함께 적으세요.\n` +
  (cands.length ? yaml.dump(cands, { lineWidth: 200 }) : '[]\n'));
console.log(`KCI ${records.length}편 받음: 사이트 목록과 ${matched}편 대조, ${changed}개 파일 갱신, 신규 후보 ${cands.length}편 (${today})`);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `count=${cands.length}\n`);
