// 별도 목록(인포스피어)의 연구자 기록 페이지에 '저술·교재' 절을 만듭니다(정대홍 교수 요청, 2026-12-21).
//   node scripts/portfolio/gen-books.mjs           # 페이지를 고침
//   node scripts/portfolio/gen-books.mjs --check   # 고치지 않고 다른 곳만 알림(check.mjs 가 씀)
// 자료: 별도 목록 폴더의 data/books.json. 본 목록에도 있는 연구자(shared: true)는 본 목록 기록 페이지의
// 저술·교재 카드 중 yearFrom 이후 것을 그대로 옮깁니다. 과학·교육 분야로 나누지 않고(정대홍 교수 결정),
// 유형(저서·교과서·교재·교육자료·역서·북 챕터)별로 묶고 국내·해외 출판을 표시합니다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { portfolioDir, subsetDirs, loadData } from './lib.mjs';

export const TYPES = ['저서', '교과서', '교재·교육자료', '역서', '북 챕터'];
const START = '<!-- books:start -->', END = '<!-- books:end -->';
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// 발행년월 배지(정대홍 교수 결정, 2026-12-23): 발행년월, 온라인 선공개만 있으면 '온라인 선공개'.
const dateBadge = (date, online) => {
  if (!date) return '';
  const [y, m] = String(date).split('-');
  return `<span class="date${online ? ' online' : ''}">${online ? '온라인 선공개' : '발행'} ${y}년${m ? ` ${Number(m)}월` : ''}</span>`;
};
const unesc = (s) => String(s ?? '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
// 기준일(dateFrom) 이후인지: 월까지 있으면 그 달로, 연도만 있으면 연도로
const inScope = (date, from) => (String(date).length >= 7 ? String(date).slice(0, 7) >= from.slice(0, 7) : Number(String(date).slice(0, 4)) >= Number(from.slice(0, 4)));
const card = (b) => `<article class="writing-card"><div class="writing-year">${b.year}</div><div class="writing-main"><h4>${esc(b.title)}</h4>` +
  `<div class="writing-badges"><span class="region${b.region === '해외' ? ' intl' : ''}">${b.region} 출판</span><span>${b.type}</span>${dateBadge(b.published, b.publishedOnline)}</div>` +
  `<p class="writing-meta">${esc(b.meta)}</p>${b.note ? `<p class="writing-note">${esc(b.note)}</p>` : ''}` +
  `<a class="writing-link" href="${esc(b.url)}" target="_blank" rel="noopener noreferrer">${esc(b.link || '서지')}</a></div></article>`;

// 본 목록 페이지의 저술·교재 카드(유형 묶음 제목 아래)를 읽어 {year, type, html} 로
function mainCards(mainDir, slug, yearFrom, dates = null, from = null) {
  const f = path.join(mainDir, 'researchers', slug, 'index.html');
  if (!fs.existsSync(f)) return [];
  const sec = fs.readFileSync(f, 'utf8').match(/<section class="detail-section writing-section">([\s\S]*?)<\/section>/)?.[1] ?? '';
  const out = [];
  for (const m of sec.matchAll(/<article class="writing-card">[\s\S]*?<\/article>/g)) {
    const html = m[0];
    const year = Number((html.match(/writing-year">(\d{4})/) ?? [])[1]);
    const type = (html.match(/writing-badges">[\s\S]*?<\/span><span>([^<]*)<\/span>/) ?? [])[1];
    if (!(year >= (yearFrom == null ? 0 : from ? yearFrom - 1 : yearFrom)) || !TYPES.includes(type)) continue;
    if (!from) { out.push({ year, type, html }); continue; }
    // 기준일이 있으면 books.json 의 sharedPublished 에 적은 발행년월로 거르고 배지를 붙입니다.
    const title = unesc((html.match(/<h4>([\s\S]*?)<\/h4>/) ?? [])[1]);
    const date = dates?.[title];
    if (!date && year < yearFrom) continue; // 전해 기록은 발행년월을 적어 둔 것만(온라인 선공개가 전해인 경우) 봅니다.
    if (!date) throw new Error(`books.json sharedPublished.${slug}: "${title}" 발행년월이 없습니다.`);
    if (!inScope(date, from)) continue;
    out.push({ year, type, published: date, html: html.replace(/(<div class="writing-badges">[\s\S]*?)(<\/div>)/, `$1${dateBadge(date)}$2`) });
  }
  return out;
}

// 2022-03-01 → '2022년 3월 1일' (short: '2022년 3월')
const since = (d, short = false) => { const [y, m, dd] = d.split('-').map(Number); return short ? `${y}년 ${m}월` : `${y}년 ${m}월 ${dd}일`; };
export function render(dir) {
  const data = loadData(dir);
  const books = JSON.parse(fs.readFileSync(path.join(dir, 'data', 'books.json'), 'utf8'));
  const main = portfolioDir();
  const pages = {};
  for (const r of data.researchers) {
    const entry = books.researchers?.[r.slug] ?? {};
    const list = r.shared
      ? mainCards(main, r.slug, data.yearFrom, books.sharedPublished?.[r.slug], data.dateFrom)
      : (entry.items ?? []).map((b) => ({ year: b.year, type: b.type, published: b.published, html: card(b) }));
    for (const b of entry.items ?? []) {
      if (b.year < data.yearFrom || !TYPES.includes(b.type)) throw new Error(`books.json ${r.slug}: "${b.title}" 연도·유형 확인`);
      if (data.dateFrom && !(b.published && inScope(b.published, data.dateFrom))) throw new Error(`books.json ${r.slug}: "${b.title}" 발행년월이 없거나 ${data.dateFrom} 전입니다.`);
    }
    const n = list.length;
    const groups = TYPES.map((t) => [t, list.filter((b) => b.type === t).sort((a, b) => b.year - a.year || String(b.published ?? '').localeCompare(String(a.published ?? '')))]).filter(([, l]) => l.length);
    const summary = n ? groups.map(([t, l]) => `${t} ${l.length}건`).join(' · ') : '확인된 저술 없음';
    const scope = r.shared
      ? (data.yearFrom == null ? '본 목록(정대홍 교수 조사 연구자)의 저술·교재 기록(통산)입니다.' : `본 목록(정대홍 교수 조사 연구자)의 저술·교재 기록 중 ${data.dateFrom ? `${since(data.dateFrom)} 이후 발행된` : `${data.yearFrom}년 이후`} 항목입니다.`)
      : `${books.method.split('본 목록')[0].trim()} 확인일 ${books.checkedAt}.`;
    const note = entry.note ? `<p class="writing-caveat">${esc(entry.note)}</p>` : '';
    const pending = books.pending?.[r.slug] ? `<p class="writing-caveat">${esc(books.pending[r.slug])}</p>` : '';
    const none = n ? '' : '<p class="writing-caveat">검색 범위에서 본인 저술로 확인된 항목이 없습니다. 저술이 없다는 뜻은 아닙니다.</p>';
    pages[r.slug] = `${START}<section class="detail-section writing-section"><div class="section-head"><h2>저술·교재${data.yearFrom == null ? ' (통산)' : ` (${data.dateFrom ? since(data.dateFrom, true) : data.yearFrom}~)`}</h2><p>${summary}</p></div>` +
      groups.map(([t, l]) => `<h3 class="subsection-title">${t} <small>${l.length}건</small></h3><div class="writing-list">\n${l.map((b) => b.html).join('\n')}</div>`).join('') +
      `${none}${note}${pending}<p class="writing-caveat">${esc(scope)}</p></section>${END}`;
  }
  return pages;
}

export function run(check = false) {
  const errors = [];
  for (const dir of subsetDirs()) {
    if (!fs.existsSync(path.join(dir, 'data', 'books.json'))) continue;
    for (const [slug, block] of Object.entries(render(dir))) {
      const f = path.join(dir, 'researchers', slug, 'index.html');
      let t = fs.readFileSync(f, 'utf8');
      const i = t.indexOf(START), j = t.indexOf(END);
      const cur = i >= 0 && j > i ? t.slice(i, j + END.length) : null;
      if (cur === block) continue;
      if (check) { errors.push(`별도 목록 researchers/${slug}/index.html: 저술·교재 절이 data/books.json·본 목록과 다릅니다. node scripts/portfolio/gen-books.mjs 를 실행하세요.`); continue; }
      t = cur ? t.replace(cur, block) : t.replace(/<section class="detail-section"><div class="section-head"><h2>조사 범위<\/h2>/, (m) => block + '\n' + m);
      if (!t.includes(block)) throw new Error(`${slug}: 저술·교재 절을 넣을 자리(조사 범위 절)를 찾지 못했습니다.`);
      fs.writeFileSync(f, t);
      console.log(`저술·교재 갱신: ${slug}`);
    }
  }
  return errors;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const errs = run(process.argv.includes('--check'));
  for (const e of errs) console.error('오류  ' + e);
  if (errs.length) process.exit(1);
}
