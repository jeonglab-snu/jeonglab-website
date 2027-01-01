// 구성원 파일(content/people/*.yaml) 읽기·쓰기와 S-Space 학위논문 조회.
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

export const peopleDir = path.join(process.cwd(), 'content/people');
const ORDER = ['name_ko', 'name_en', 'aliases', 'role', 'alumni_role', 'outcome', 'position_ko', 'position_en', 'start', 'end',
  'email', 'email_alt', 'github', 'phone_office', 'phone_lab', 'photo', 'orcid', 'links', 'interests_ko', 'interests_en', 'degrees', 'degrees_checked', 'works', 'career', 'now', 'order'];

export function loadPeopleFiles() {
  return fs.readdirSync(peopleDir).filter((f) => f.endsWith('.yaml')).sort()
    .map((f) => ({ id: f.replace(/\.yaml$/, ''), file: path.join(peopleDir, f), data: yaml.load(fs.readFileSync(path.join(peopleDir, f), 'utf8')) }));
}

export function savePerson(file, data) {
  const keys = [...ORDER.filter((k) => k in data), ...Object.keys(data).filter((k) => !ORDER.includes(k))];
  const out = Object.fromEntries(keys.filter((k) => data[k] !== undefined).map((k) => [k, data[k]]));
  fs.writeFileSync(file, yaml.dump(out, { lineWidth: -1, quotingType: '"', forceQuotes: true, flowLevel: -1 })
    .replace(/^(order|aliases): .*$/gm, (l) => l.replace(/"(\d+)"/, '$1')));
}

export const letters = (s) => (s ?? '').toString().toLowerCase().replace(/[^a-z가-힣]/g, '');
export const degreeKind = (d) => (/^ph|박사|doctor/i.test(d) ? 'phd' : /^m|석사|master/i.test(d) ? 'ms' : 'other');

const decode = (s) => s.replace(/<[^>]+>/g, '')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();

// S-Space(서울대 학술 저장소)에서 지도교수가 정대홍인 학위논문 목록. 최근 것부터.
// 검색 결과 목록에는 지도교수·학위가 없어서, 이름이 맞는 항목만 상세 기록(mode=full)을 엽니다.
const BASE = 'https://s-space.snu.ac.kr';
export async function sspaceTheses(wantNames, { pages = 2 } = {}) {
  const want = new Set([...wantNames].map(letters).filter(Boolean));
  const hits = [];
  for (let page = 0; page < pages; page++) {
    const res = await fetch(`${BASE}/simple-search?query=${encodeURIComponent('정대홍')}&rpp=50&sort_by=dc.date.issued_dt&order=desc&start=${page * 50}`);
    if (!res.ok) throw new Error(`S-Space ${res.status}`);
    const html = await res.text();
    const rows = [...html.matchAll(/<a href="(\/handle\/[\d/]+)">[\s\S]*?<p class="author_t">([\s\S]*?)<\/p>/g)];
    // 정대홍 교수 지도 논문은 수십 편이 있으므로 첫 쪽이 비면 '졸업자 없음'이 아니라 조회 실패입니다
    // (검색 화면 구조가 바뀌었거나 접속 차단 안내 화면이 온 경우).
    if (page === 0 && rows.length === 0) {
      const title = decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
      throw new Error(`S-Space 검색 결과를 읽지 못함 (응답 ${res.status}, ${html.length}자, 주소 ${res.url}, 제목 "${title}", handle 링크 ${(html.match(/\/handle\//g) ?? []).length}개)`);
    }
    for (const [, handle, au] of rows) {
      const authors = [...au.matchAll(/>([^<>]+)<\/a>/g)].map((m) => decode(m[1]));
      if (authors.length === 1 && want.has(letters(authors[0]))) hits.push(handle);
    }
    if (rows.length < 50) break;
  }
  const out = [];
  for (const handle of hits) {
    await new Promise((r) => setTimeout(r, 1000));
    const res = await fetch(`${BASE}${handle}?mode=full`);
    if (!res.ok) throw new Error(`S-Space ${res.status} ${handle}`);
    const html = await res.text();
    const m = {};
    for (const [, k, v] of html.matchAll(/<td[^>]*>(dc\.[\w.]+)<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/g)) {
      (m[k] ??= []).push(decode(v));
    }
    if (!(m['dc.contributor.advisor'] ?? []).includes('정대홍')) continue;
    out.push({
      url: `${BASE}${handle}`,
      names: [...(m['dc.contributor.author'] ?? []), ...(m['dc.contributor.AlternativeAuthor'] ?? [])],
      kind: degreeKind((m['dc.description.degree'] ?? [''])[0]),
      date: (m['dc.date.awarded'] ?? m['dc.date.issued'] ?? [''])[0].slice(0, 7),
      title: (m['dc.title'] ?? [''])[0],
    });
  }
  return out;
}
