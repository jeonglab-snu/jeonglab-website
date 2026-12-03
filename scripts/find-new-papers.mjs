// OpenAlex에서 정대홍 교수(A5006933139, ORCID 0000-0001-7869-5648)의 논문 중
// 사이트 목록(content/publications)에 아직 없는 것을 찾아
// scripts/review/new-candidates.yaml 에 적습니다. 사이트에는 자동으로 넣지 않습니다.
// 실행: node scripts/find-new-papers.mjs   (분기마다 GitHub Actions가 실행)
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
const AUTHOR = 'A5006933139';
const root = process.cwd();
const out = path.join(root, 'scripts/review/new-candidates.yaml');
const excludedFile = path.join(root, 'scripts/review/openalex-candidates.yaml');

import { loadPubs, loadPeople, matchLab, dupKeys, norm } from './lib/pubs.mjs';

// 이미 있는 논문과 제외 목록: DOI, 제목, 연도·권·시작 쪽 중 하나라도 같으면 건너뜁니다.
// (국문 논문의 영문 기록도 권·쪽이 같아 걸러집니다.)
const known = new Set(loadPubs().flatMap((p) => dupKeys(p.data)));
const excludedList = yaml.load(fs.readFileSync(excludedFile, 'utf8'))?.excluded ?? [];
const excludedTitles = new Set(excludedList.map((x) => norm(x.title)));
for (const x of excludedList) if (x.doi) known.add('doi:' + x.doi.toLowerCase());
const people = loadPeople();
people.delete('dae-hong-jeong');

const works = [];
for (let page = 1; page < 20; page++) {
  const u = `https://api.openalex.org/works?filter=authorships.author.id:${AUTHOR},type:article|review&per-page=100&page=${page}` +
    '&select=doi,title,publication_year,primary_location,authorships,biblio,cited_by_count';
  const res = await fetch(u);
  if (!res.ok) throw new Error(`OpenAlex ${res.status}`);
  const { results } = await res.json();
  works.push(...results);
  if (results.length < 100) break;
}

const cands = [];
for (const w of works) {
  const doi = (w.doi ?? '').replace('https://doi.org/', '').toLowerCase();
  const b = w.biblio ?? {};
  const biblio = [b.volume && (b.issue ? `${b.volume}(${b.issue})` : b.volume), b.first_page && (b.last_page && b.last_page !== b.first_page ? `${b.first_page}–${b.last_page}` : b.first_page)].filter(Boolean).join(', ');
  const keys = dupKeys({ doi, title: w.title, year: w.publication_year, biblio });
  if (keys.some((k) => known.has(k)) || excludedTitles.has(norm(w.title))) continue;
  const me = w.authorships.find((a) => a.author?.id?.endsWith(AUTHOR));
  const names = w.authorships.map((a) => a.raw_author_name || a.author?.display_name);
  const labMembers = matchLab(names.join(', '), people);
  const affil = me?.raw_affiliation_strings ?? [];
  const snu = affil.some((s) => /seoul national univ/i.test(s));
  cands.push({
    title: w.title,
    year: w.publication_year,
    venue: w.primary_location?.source?.display_name ?? '',
    biblio,
    authors: names.join(', '),
    doi,
    citations: w.cited_by_count,
    jeong_affiliation: affil.join(' | '),
    lab_members: labMembers,
    // likely: SNU affiliation on Jeong's authorship or a lab member co-author.
    confidence: snu || labMembers.length ? 'likely' : 'check',
  });
}
cands.sort((a, b) => b.year - a.year);

const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(out,
  `# OpenAlex 신규 논문 후보 (${today}). 사이트에 아직 없는 논문입니다.\n` +
  `# likely: 정대홍 교수 소속이 서울대이거나 연구실 구성원이 공저자. check: 동명이인일 수 있어 확인 필요.\n` +
  `# 확인한 논문은 content/publications/ 로 옮기고, 아닌 논문은 openalex-candidates.yaml 의 excluded 에 적으세요.\n` +
  yaml.dump(cands, { lineWidth: 200 }));
console.log(`candidates=${cands.length} likely=${cands.filter((c) => c.confidence === 'likely').length}`);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `count=${cands.length}\n`);
