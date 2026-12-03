// 논문 목록 검사·후보 탐색에서 함께 쓰는 규칙.
// - 이름 매칭: 영문 이름, 별칭, 성-이름 순서, 한글 이름을 모두 비교합니다.
// - 중복 판정: DOI, 제목, (연도·권·시작 쪽) 중 하나라도 같으면 같은 논문으로 봅니다.
//   국문 논문의 영문 기록(제목·학술지 이름이 영어)도 권·쪽이 같으므로 잡힙니다.
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

export const root = process.cwd();
export const pubDir = path.join(root, 'content/publications');
export const peopleDir = path.join(root, 'content/people');

export const norm = (s) => (s ?? '').toString().toLowerCase().replace(/[^0-9a-z가-힣]/g, '');
const letters = (s) => (s ?? '').toString().toLowerCase().replace(/[^a-z가-힣]/g, '');

export const loadYaml = (f) => yaml.load(fs.readFileSync(f, 'utf8'));

export function loadPubs() {
  return fs.readdirSync(pubDir).filter((f) => f.endsWith('.yaml')).sort()
    .map((f) => ({ file: path.join(pubDir, f), name: f, text: fs.readFileSync(path.join(pubDir, f), 'utf8'), data: loadYaml(path.join(pubDir, f)) }));
}

// person id -> set of name keys
export function loadPeople() {
  const people = new Map();
  for (const f of fs.readdirSync(peopleDir).filter((f) => f.endsWith('.yaml'))) {
    const p = loadYaml(path.join(peopleDir, f));
    const keys = new Set();
    for (const n of [p.name_en, ...(p.aliases ?? [])].filter(Boolean)) {
      keys.add(letters(n));
      const parts = n.trim().split(/[\s,]+/).filter(Boolean);
      if (parts.length >= 2) keys.add(letters(parts.at(-1) + parts.slice(0, -1).join(''))); // family name first
    }
    if (p.name_ko) keys.add(letters(p.name_ko));
    keys.delete('');
    people.set(f.replace(/\.yaml$/, ''), keys);
  }
  return people;
}

export function splitAuthors(s) {
  return (s ?? '').split(/[,;，、]/).map((x) => x.trim()).filter(Boolean);
}

// Lab members whose name appears in the author string.
export function matchLab(authors, people) {
  const au = splitAuthors(authors);
  // "Son, Mihyun" style: also try adjacent pairs.
  const cand = new Set([...au.map(letters), ...au.slice(0, -1).map((a, i) => letters(a + au[i + 1]))]);
  return [...people].filter(([, keys]) => [...keys].some((k) => cand.has(k))).map(([id]) => id);
}

// Volume and first page from biblio strings such as "50(5), 404–414" or "50, 5, 404-414".
export function volPage(biblio) {
  const b = (biblio ?? '').toString();
  const vol = (b.match(/^\s*(\d+)/) ?? [])[1];
  const page = (b.match(/(\d+)\s*[–-]\s*\d+/) ?? [])[1];
  return vol && page ? `${vol}:${page}` : null;
}

export function dupKeys(d) {
  const keys = [];
  if (d.doi) keys.push('doi:' + d.doi.toLowerCase());
  if (d.title) keys.push(`title:${d.year}:${norm(d.title)}`); // 같은 제목이라도 해가 다르면 별개 출판물로 봅니다
  const vp = volPage(d.biblio);
  if (vp && d.year) keys.push(`vp:${d.year}:${vp}`);
  return keys;
}
