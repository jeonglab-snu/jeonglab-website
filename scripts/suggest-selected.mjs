// 대표 논문 10편을 README "대표 논문 규칙"대로 다시 골라 scripts/review/selected-suggestion.md 에 적습니다.
// 사이트의 selected 값은 바꾸지 않습니다. 정대홍 교수가 확인한 뒤에만 바꿉니다.
// 현재 대표 논문과 다르면 GITHUB_OUTPUT에 changed=1 을 적습니다(매월 작업이 검토 이슈를 엶).
// 실행: node scripts/suggest-selected.mjs   (OpenAlex로 교신저자 확인, OPENALEX_API_KEY 있으면 사용)
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { openalex } from './lib/openalex.mjs';
import { loadPubs, loadPeople, matchLab, splitAuthors } from './lib/pubs.mjs';

const PI = 'A5006933139';
const root = process.cwd();
const outFile = path.join(root, 'scripts/review/selected-suggestion.md');
const jf = path.join(root, 'content/site/journals.yaml');
const journals = fs.existsSync(jf) ? (yaml.load(fs.readFileSync(jf, 'utf8'))?.journals ?? []) : [];
const ifOf = (venue) => journals.find((j) => (j.venues ?? []).includes(venue))?.if_estimate ?? 0;

const people = loadPeople();
const piKeys = people.get('dae-hong-jeong');
const students = new Map(people); students.delete('dae-hong-jeong');
const isPI = (name) => matchLab(name, new Map([['pi', piKeys]])).length > 0;

const pubs = loadPubs().filter((p) => p.data.authors && !(p.data.topics ?? []).includes('raman-collab'));

// OpenAlex 교신저자 표시
const corr = new Map(); // doi -> true(정대홍 교신) / false(다른 사람 교신)
const withDoi = pubs.filter((p) => p.data.doi);
for (let i = 0; i < withDoi.length; i += 50) {
  const dois = withDoi.slice(i, i + 50).map((p) => encodeURIComponent(p.data.doi.toLowerCase()));
  const r = await openalex(`https://api.openalex.org/works?per-page=50&select=doi,authorships&filter=doi:${dois.join('|')}`);
  for (const w of r.results) {
    const flagged = w.authorships.filter((a) => a.is_corresponding);
    if (flagged.length) corr.set(w.doi.replace('https://doi.org/', '').toLowerCase(), flagged.some((a) => a.author?.id?.endsWith(PI) || isPI(a.raw_author_name ?? '') || isPI(a.author?.display_name ?? '')));
  }
}

const elig = [];
for (const p of pubs) {
  const d = p.data;
  const au = splitAuthors(d.authors);
  const first = matchLab(au[0], students)[0];
  if (!first) continue;
  const flag = d.doi ? corr.get(d.doi.toLowerCase()) : undefined;
  const lastIsPI = isPI(au.at(-1));
  if (flag === false || (flag === undefined && !lastIsPI)) continue;
  const person = yaml.load(fs.readFileSync(path.join(root, 'content/people', first + '.yaml'), 'utf8'));
  elig.push({ p, d, first: person.name_ko ?? person.name_en, corr: flag ? '확인' : '추정', cit: d.citations ?? 0, if2: ifOf(d.venue) });
}

const used = new Set();
const pick = (arr, n, why) => { let k = 0; for (const x of arr) { if (k === n) break; if (!used.has(x.p.name)) { used.add(x.p.name); x.why = why; k++; } } };
const sci = elig.filter((x) => x.d.area !== 'education');
const edu = elig.filter((x) => x.d.area === 'education');
const byCit = (a, b) => b.cit - a.cit || b.d.year - a.d.year;
const byRecent = (a, b) => b.d.year - a.d.year || b.cit - a.cit || a.p.name.localeCompare(b.p.name); // 같은 해면 피인용 많은 쪽
pick([...sci].sort(byCit), 3, '과학 피인용');
pick([...elig].sort((a, b) => b.if2 - a.if2 || b.cit - a.cit), 2, '학술지 지표');
pick([...edu].sort(byCit), 2, '교육 피인용');
pick([...sci].sort(byRecent), 2, '최근 과학');
pick([...edu].sort(byRecent), 1, '최근 교육');

const chosen = elig.filter((x) => used.has(x.p.name)).sort((a, b) => b.d.year - a.d.year || b.cit - a.cit);
const current = new Set(pubs.filter((p) => p.data.selected).map((p) => p.name));
const add = chosen.filter((x) => !current.has(x.p.name));
const drop = [...current].filter((n) => !used.has(n));
const today = new Date().toISOString().slice(0, 10);

const row = (x, i) => `| ${i + 1} | ${x.d.year} | ${x.first} | ${x.d.title.replace(/\|/g, '/')} | ${x.d.venue} | ${x.cit} | ${x.if2 || 'N.A.'} | ${x.corr} | ${x.why} | ${current.has(x.p.name) ? '' : '새로'} |`;
const md = `# 대표 논문 추천 (${today})

README "대표 논문 규칙"으로 자동 계산한 결과입니다. 사이트에는 정대홍 교수가 확인한 뒤에만 반영합니다.
대상 논문 ${elig.length}편 (정대홍 교수 교신 + 연구실 학생 제1저자, 공동연구 제외). 학술지 지표 = content/site/journals.yaml 의 if_estimate.

| # | 연도 | 제1저자 | 논문 | 학술지 | 피인용 | 학술지 지표 | 교신 | 선정 이유 | 변경 |
|---|---|---|---|---|---|---|---|---|---|
${chosen.map(row).join('\n')}

${add.length || drop.length ? `현재 대표 논문과 다릅니다. 새로 들어갈 논문 ${add.length}편, 빠질 논문: ${drop.length ? drop.join(', ') : '없음'}` : '현재 대표 논문과 같습니다.'}
`;
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, md);
console.log(md);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${add.length || drop.length ? 1 : 0}\n`);
