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
const cardHtml = r => `<div class="fields paper-topics" aria-label="논문 키워드와 편수 (한 논문이 여러 키워드에 겹쳐 셀 수 있음)">` +
  r.categories.map(c => `<span class="tag">${esc(c.label)} <b>${c.count}</b></span>`).join('') +
  (r.other ? `<span class="tag other">기타 <b>${r.other}</b></span>` : '') +
  `<span class="topics-total" title="한 논문이 여러 키워드에 겹쳐 셀 수 있습니다">전체 ${r.total}편 · 겹쳐 셈</span></div>`;

// 카드의 국제학술지 논문 수: 화면 목록에서 '국제학술지' 배지(예전 '해외 학술논문')가 붙은 논문 수.
// 기록 페이지가 해외 목록(*-international-publications.js·openalex-snapshot.js)을 싣지 않으면 조사하지 않은 것이므로 N.A.
const intlHtml = n => n === 'N.A.'
  ? `<span class="paper-count intl" title="국제학술지 논문은 조사하지 않았습니다">국제학술지 N.A.</span>`
  : `<span class="paper-count intl">국제학술지 논문 ${n}건 확인</span>`;

// 카드 우상단 총 연구논문 수: 화면 목록(기록 페이지 '전체' 탭, KCI·해외 중복 제거)의 학술연구논문 수.
const totalHtml = n => `<span class="paper-count total">연구논문 총 ${n}편</span>`;

// 카드의 분야별 논문 수(정대홍 교수 결정, 2026-12-21): 화면 목록을 publication-fields.js 기준으로 나눈 과학·교육 분야 편수.
const fieldsHtml = f => `<span class="paper-count fields">과학 분야 ${f.science}편 · 교육 분야 ${f.education}편</span>`;

module.exports = {loadRules, classify, cardHtml, intlHtml, totalHtml, fieldsHtml, normTitle};
