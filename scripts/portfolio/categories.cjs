// 연구자 카드 '논문 키워드' 분류 규칙(scripts/review/portfolio/research-categories.yaml) 적용.
// gen-analysis.cjs(카드 갱신)와 check.mjs(검사)가 같이 씁니다.
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const RULES = path.resolve(__dirname, '../review/portfolio/research-categories.yaml');
const loadRules = () => yaml.load(fs.readFileSync(RULES, 'utf8'));
const normTitle = t => String(t || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
const matcher = k => {
  const m = /^\/(.*)\/$/.exec(k);
  if (m) { const re = new RegExp(m[1], 'iu'); return t => re.test(t); }
  const s = normTitle(k);
  return t => t.includes(s);
};

// titles: 화면 목록 제목 배열 → {categories:[{label,count}], other, total, papers:[{title,categories}]}
function classify(rule, titles) {
  const cats = rule.categories.map(c => ({label: c.label, test: c.keywords.map(matcher)}));
  const ov = Object.entries(rule.overrides || {}).map(([k, v]) => [normTitle(k), v]);
  const papers = titles.map(title => {
    const t = normTitle(title);
    const o = ov.find(([k]) => t.startsWith(k));
    const labels = o ? o[1] : cats.filter(c => c.test.some(f => f(t))).map(c => c.label);
    return {title, categories: labels};
  });
  return {
    total: papers.length,
    categories: cats.map(c => ({label: c.label, count: papers.filter(p => p.categories.includes(c.label)).length})),
    other: papers.filter(p => !p.categories.length).length,
    papers,
  };
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// 카드의 초록색 분야 태그(.fields) 자리에 들어감. 한 논문이 여러 키워드에 겹쳐 셀 수 있음.
// y0: 별도 목록의 yearFrom. 있으면 숫자가 그 기간(최근 N년) 논문만 센 것임을 글자로 밝힙니다(정대홍 교수 요청, 2026-12-23).
const scopeLabel = y0 => y0 ? `최근 ${new Date().getFullYear() - y0 + 1}년` : '';
const cardHtml = (r, y0) => `<div class="fields paper-topics" aria-label="논문 키워드와 편수 (한 논문이 여러 키워드에 겹쳐 셀 수 있음)">` +
  r.categories.map(c => `<span class="tag">${esc(c.label)} <b>${c.count}</b></span>`).join('') +
  (r.other ? `<span class="tag other">기타 <b>${r.other}</b></span>` : '') +
  `<span class="topics-total" title="한 논문이 여러 키워드에 겹쳐 셀 수 있습니다">${y0 ? scopeLabel(y0) : '전체'} ${r.total}편 · 겹쳐 셈</span></div>`;

// 카드의 국제학술지 논문 수: 화면 목록에서 '국제학술지' 배지(예전 '해외 학술논문')가 붙은 논문 수.
// 기록 페이지가 해외 목록(*-international-publications.js·openalex-snapshot.js)을 싣지 않으면 조사하지 않은 것이므로 N.A.
const intlHtml = n => n === 'N.A.'
  ? `<span class="paper-count intl" title="국제학술지 논문은 조사하지 않았습니다">국제학술지 N.A.</span>`
  : `<span class="paper-count intl">국제학술지 논문 ${n}건 확인</span>`;

// 카드 우상단 총 연구논문 수: 화면 목록(기록 페이지 '전체' 탭, KCI·해외 중복 제거)의 학술연구논문 수.
const totalHtml = (n, y0) => y0 ? `<span class="paper-count total">${scopeLabel(y0)} 연구논문 ${n}편</span>` : `<span class="paper-count total">연구논문 총 ${n}편</span>`;

// 카드의 분야별 논문 수(정대홍 교수 결정, 2026-12-21): 화면 목록을 publication-fields.js 기준으로 나눈 과학·교육 분야 편수.
const fieldsHtml = f => `<span class="paper-count fields">과학 분야 ${f.science}편 · 교육 분야 ${f.education}편</span>`;

// 통산 목록(career) 카드의 '5년 단위 과학·교육 논문 수 변화' 작은 그림(정대홍 교수 요청, 2026-12-24): 좌우 대칭 막대.
// papers: [{year, field}], end: 마지막 구간의 끝 연도 → [[시작, 끝, 과학, 교육], …] (최근 구간이 먼저, 논문이 없는 중간 구간도 둠)
const TREND_SPAN = 5;
const trendOf = (papers, end) => {
  const rows = [];
  for (const p of papers) {
    const i = Math.floor((end - p.year) / TREND_SPAN);
    if (!(i >= 0)) throw new Error(`5년 단위 그림: 연도를 셀 수 없는 논문이 있습니다(${p.year}, 끝 연도 ${end}).`);
    while (rows.length <= i) { const to = end - rows.length * TREND_SPAN; rows.push([to - TREND_SPAN + 1, to, 0, 0]); }
    rows[i][p.field === 'education' ? 3 : 2] += 1;
  }
  return rows;
};
// 막대 길이는 연구자마다 자기 최댓값 기준이고, 그 최댓값 막대에만 편수를 적습니다. 구간별 편수는 title(마우스)·aria-label(화면 읽기)에 모두 있습니다.
const trendHtml = r => {
  if (!r.trend?.length) return '';
  const max = Math.max(...r.trend.flatMap(t => [t[2], t[3]]));
  const domestic = r.international === 'N.A.' ? ' (국내 논문만)' : '';
  const text = ([a, b, s, e]) => `${a}~${b}년 과학 ${s}편 · 교육 ${e}편${domestic}`;
  let labeled = false;
  const side = (n, cls) => {
    const peak = n === max && !labeled;
    if (peak) labeled = true;
    return `<span class="${cls}">${n ? `<i style="--v:${+(n / max).toFixed(4)}"></i>` : ''}${peak ? `<b>${n}</b>` : ''}</span>`;
  };
  const range = t => `${t[0]}~${t[1]}`;
  return `<div class="card-trend" role="img" aria-label="5년 단위 논문 수: ${r.trend.map(text).join(', ')}">` +
    `<span class="ct-head"><span>과학</span><span>${range(r.trend[0])}</span><span>교육</span></span>` +
    r.trend.map(t => `<span class="ct-row" title="${text(t)}">${side(t[2], 'sci')}${side(t[3], 'edu')}</span>`).join('') +
    (r.trend.length > 1 ? `<span class="ct-end">${range(r.trend.at(-1))}</span>` : '') + `</div>`;
};

// 별도 목록(인포스피어) 첫 화면의 분야별 요약표(정대홍 교수 요청, 2026-12-21). rows: [{dept, slug, name, cat}] (카드 순서)
// books(연구자 페이지의 저술·교재 카드 수), cat.fields(분야별 편수)와 cat.fieldIntl(분야별 국제학술지 편수, 해외 목록 미조사면 'N.A.')로 만듭니다.
const SUMMARY_START = '<!-- field-summary:start -->', SUMMARY_END = '<!-- field-summary:end -->';
// data: 그 폴더의 researchers.json. dateFrom 이 있으면 기간판, career 면 통산판. pair 가 있으면 두 판을 오가는 전환 단추(2026-12-23).
const SINCE_LABEL = d => (([y, m, dd]) => `${y}년 ${m}월 ${dd}일 이후`)(d.split('-').map(Number));
// 확장 목록(researchers.json 에 base: 기준 목록 폴더의 상대 주소, 2026-12-24): 기준 명단과 이 폴더의 확장 명단을 한 화면에 구별해 보입니다.
// 기준 명단의 줄과 카드는 기준 폴더에서 그대로 읽어 옵니다(따로 적어 두지 않음).
const BASE_START = '<!-- base-cards:start -->', BASE_END = '<!-- base-cards:end -->';
const loadBase = (dir, data) => {
  if (!data.base) return null;
  const root = path.resolve(dir, data.base);
  const cats = JSON.parse(fs.readFileSync(path.join(root, 'data', 'research-categories.json'), 'utf8'));
  const people = JSON.parse(fs.readFileSync(path.join(root, 'data', 'researchers.json'), 'utf8')).researchers;
  const booksOf = slug => (fs.readFileSync(path.join(root, 'researchers', slug, 'index.html'), 'utf8').match(/<section class="detail-section writing-section">[\s\S]*?<\/section>/)?.[0].match(/<article class="writing-card">/g) ?? []).length;
  const rows = people.map(r => ({dept: r.department, slug: r.slug, name: r.name, cat: cats[r.slug], books: booksOf(r.slug)}));
  const cards = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<article class="person-card"[\s\S]*?<\/article>/g)]
    .map(m => m[0].replace('class="person-card"', 'class="person-card base-card"').replaceAll('href="researchers/', `href="${data.base}researchers/`));
  const html = `${BASE_START}<h3 class="group-title" id="base-group">${esc(data.baseLabel)} <small>${rows.length}명 · 가나다순</small></h3>\n<div class="directory">\n${cards.join('\n')}\n</div>${BASE_END}`;
  return {root, rows, html};
};
const summaryHtml = (rows, data = {}, base = null) => { // rows: [{dept, slug, name, cat, books}]
  const career = data.career === true;
  const scope = career ? '통산' : data.dateFrom ? SINCE_LABEL(data.dateFrom) : `${data.yearFrom}년 이후`;
  const sw = data.pair ? `<nav class="scope-switch" aria-label="실적 범위">` +
    (career ? `<a href="${data.pair}index.html">최근 실적 (${data.pairLabel || '최근'})</a><a aria-current="page">통산 실적</a>`
      : `<a aria-current="page">최근 실적 (${scope})</a><a href="${data.pair}index.html">통산 실적</a>`) + `</nav>` : '';
  const cell = (n, intl) => `<td class="num">${n}</td><td class="num sub">${intl === 'N.A.' ? 'N.A.' : intl}</td>`;
  const line = (r, prefix = '') =>
    `<tr><th scope="row"><a href="${prefix}researchers/${r.slug}/index.html">${esc(r.name)}</a> <small>${esc(r.dept)}</small></th>${cell(r.cat.fields.science, r.cat.fieldIntl.science)}${cell(r.cat.fields.education, r.cat.fieldIntl.education)}<td class="num total">${r.cat.total}</td><td class="num books">${r.books}</td></tr>`;
  const totals = (list, label, cls = '') => {
    const sum = (k, f) => list.reduce((a, r) => a + (k === 'n' ? r.cat.fields[f] : (r.cat.fieldIntl[f] === 'N.A.' ? 0 : r.cat.fieldIntl[f])), 0);
    return `<tr${cls}><th scope="row">${label} ${list.length}명</th>${cell(sum('n', 'science'), sum('i', 'science'))}${cell(sum('n', 'education'), sum('i', 'education'))}<td class="num total">${list.reduce((a, r) => a + r.cat.total, 0)}</td><td class="num books">${list.reduce((a, r) => a + r.books, 0)}</td></tr>`;
  };
  const group = label => `<tr class="group-row"><th scope="rowgroup" colspan="7">${esc(label)}</th></tr>`;
  const body = base
    ? group(data.baseLabel) + base.rows.map(r => line(r, data.base)).join('') + totals(base.rows, '소계', ' class="subtotal"') +
      group(data.groupLabel) + rows.map(r => line(r)).join('') + totals(rows, '소계', ' class="subtotal"')
    : rows.map(r => line(r)).join('');
  const foot = totals(base ? [...base.rows, ...rows] : rows, '합계');
  return `${SUMMARY_START}<section class="field-summary" aria-labelledby="field-summary-title"><div class="field-summary-head"><h2 class="section-title" id="field-summary-title">분야별 논문·저술 한눈에 보기 (${scope})</h2>${sw}</div>` +
    `<p class="section-caption">${career ? '연구자 기록에 실린 통산' : `${scope} 발표된`} 학술연구논문을 과학 분야·교육 분야로 나눈 편수입니다(연구자 기록 페이지와 같은 기준). '국제'는 그중 국제학술지 논문 수, N.A.는 국제학술지를 조사하지 않은 경우입니다. 국제학술지 합계에서 N.A.는 뺐습니다. 저술·교재는 분야를 나누지 않은 건수입니다.${base ? ' 함께 쓴 논문은 연구자마다 한 번씩 세므로 소계와 합계는 겹쳐 센 편수입니다.' : ''}</p>` +
    `<div class="field-summary-wrap"><table class="field-summary-table"><colgroup><col class="c-name"><col><col><col><col><col><col></colgroup><thead><tr><th scope="col" rowspan="2">연구자</th><th scope="colgroup" colspan="2">과학 분야</th><th scope="colgroup" colspan="2">교육 분야</th><th scope="col" rowspan="2">논문 합계</th><th scope="col" rowspan="2">저술·교재</th></tr><tr><th scope="col">편수</th><th scope="col">국제</th><th scope="col">편수</th><th scope="col">국제</th></tr></thead>` +
    `<tbody>${body}</tbody><tfoot>${foot}</tfoot></table></div></section>${SUMMARY_END}`;
};

module.exports = {trendOf, trendHtml, scopeLabel, loadRules, classify, cardHtml, intlHtml, totalHtml, fieldsHtml, summaryHtml, SUMMARY_START, SUMMARY_END, loadBase, BASE_START, BASE_END, normTitle};
