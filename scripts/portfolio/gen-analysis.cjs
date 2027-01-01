// 연구자별 서지 분석 페이지(researchers/<slug>/analysis.html) 생성기.
// 사용: node scripts/portfolio/gen-analysis.cjs [포트폴리오 폴더] [출력폴더=같은 폴더] [날짜=오늘]
//       폴더를 생략하면 public/r/ 아래 포트폴리오 폴더를 찾습니다. playwright 가 필요합니다(저장소 의존성 아님,
//       Claude 클라우드 환경에는 설치되어 있음). 월간 KCI 반영 뒤 실행해 분석 수치를 화면 기록과 맞춥니다.
// 원칙: 각 연구자 기록 페이지(index.html)를 브라우저로 열어 화면에 실린 항목만 집계한다.
//       데이터베이스를 다시 조회하지 않는다(OpenAlex 목록은 빌드에 든 스냅샷을 쓴다).
//       같은 화면 목록으로 목록 카드의 '논문 키워드'(categories.cjs)도 다시 셉니다.
const {chromium} = require('playwright');
const fs = require('fs');
const path = require('path');

// public/r/ 아래 포트폴리오 폴더 전부(본 목록 + 별도 목록). 폴더를 주지 않으면 폴더마다 따로 실행합니다.
const findDirs = () => {
  const base = path.resolve('public/r');
  return fs.readdirSync(base).filter(x => fs.existsSync(path.join(base, x, 'data/researchers.json'))).sort().map(x => path.join(base, x));
};
const findDir = () => {
  const d = findDirs();
  if (d.length !== 1) throw new Error('public/r/ 아래 포트폴리오 폴더가 여러 개입니다. 폴더를 지정하세요(PORTFOLIO_DIR 또는 첫 인자).');
  return d[0];
};
const MAIN = require.main === module;
const MULTI = !process.env.PORTFOLIO_DIR && !(MAIN && process.argv[2]) && findDirs().length > 1;
const BUILD = process.env.PORTFOLIO_DIR ? path.resolve(process.env.PORTFOLIO_DIR) : MAIN && process.argv[2] ? path.resolve(process.argv[2]) : MULTI ? null : findDir();
const OUT = BUILD && path.resolve((MAIN && process.argv[3]) || BUILD);
const DATE = process.argv[4] || new Date().toISOString().slice(0, 10);
const COLORS = ['#101c2d', '#087a5d', '#5b7fa6', '#a98b4e', '#7a6b9b', '#9aa6b4'];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const norm = s => String(s || '').toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const venueOf = v => v.split(/, (?=[\d(])/)[0].trim();
const SRC = {'scholar.google.com': 'Google Scholar'};
const fmt = n => n.toLocaleString('en-US');

function aliases() {
  const t = fs.readFileSync(path.join(BUILD, 'other-publication-tabs.js'), 'utf8');
  const a = {};
  for (const m of t.matchAll(/'([a-z-]+)': \[([^\]]*)\]/g)) a[m[1]] = [...m[2].matchAll(/'([^']+)'/g)].map(x => x[1]);
  return a;
}

async function collect(page, slug, root = BUILD) {
  await page.goto(`file://${root}/researchers/${slug}/index.html`);
  let prev = -1;
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(300);
    const n = await page.locator('article.paper').count();
    if (n === prev && n > 0) break;
    prev = n;
  }
  return page.evaluate(() => {
    const tabs = [...document.querySelectorAll('[role="tab"]')];
    const panelOf = re => { const t = tabs.find(x => re.test(x.textContent)); return t ? document.getElementById(t.getAttribute('aria-controls')) : null; };
    const allPanel = panelOf(/전체/) || document;
    const leadPanel = panelOf(/주저자/);
    const card = el => {
      const cite = el.querySelector('.citation-link, .citation');
      const ct = cite ? cite.textContent.trim() : '';
      const m = ct.match(/([\d,]+)회/);
      return {
        year: parseInt(el.querySelector('.paper-year')?.textContent) || null,
        title: el.querySelector('h3')?.textContent.trim(),
        venue: el.querySelector('.paper-meta')?.textContent.trim() || '',
        authors: el.querySelector('.paper-authors')?.textContent.trim() || '',
        kind: el.querySelector('.kind-badge')?.textContent.trim() || '',
        field: el.dataset.field || '',
        cites: m ? parseInt(m[1].replace(/,/g, '')) : null,
        source: (ct.match(/^(.*?)\s*피인용/) || [])[1] || (cite?.href ? new URL(cite.href).hostname : ''),
        link: el.querySelector('.doi-link')?.href || cite?.href || '',
        roles: [...el.querySelectorAll('.lead-role-badge')].map(b => b.textContent.trim()),
      };
    };
    const papers = [...allPanel.querySelectorAll('article.paper')].map(card);
    const lead = leadPanel ? [...leadPanel.querySelectorAll('article.paper')].map(card) : [];
    const count = sel => document.querySelectorAll(sel).length;
    return {
      name: document.querySelector('.detail-head h1')?.textContent.trim(),
      head: document.querySelector('section.detail-head')?.outerHTML.replace(/<a class="analysis-link[^>]*>.*?<\/a>/g, '').replace(/<a class="analysis-cta"[^>]*>.*?<\/a>/g, '<a class="analysis-cta" href="index.html">연구자 기록 보기 →</a>'),
      meta: document.querySelector('section.meta-grid')?.outerHTML,
      papers, lead,
      writings: count('.writing-section .writing-card'),
      dissertations: count('.dissertation-section .writing-card'),
      patents: count('.patent-section .patent-card'),
    };
  });
}

// h-index: 피인용 수가 확인된 논문만으로 계산. 확인된 논문이 하나도 없으면 N.A.(0과 구분)
function hIndex(list) {
  const c = list.filter(p => p.cites !== null).map(p => p.cites).sort((a, b) => b - a);
  if (!c.length) return 'N.A.';
  let h = 0; while (h < c.length && c[h] >= h + 1) h++;
  return String(h);
}

function rows(items, total) {
  return items.map(([label, n], i) =>
    `<div class="an-row"><span>${esc(label)}</span><span><span class="an-bar" style="width:${(total ? n / total * 100 : 0).toFixed(1)}%;background:${COLORS[i % COLORS.length]}"></span></span><span class="an-num">${n}건</span></div>`).join('');
}

function chart(papers) {
  const ys = papers.map(p => p.year).filter(Boolean);
  const y0 = Math.min(...ys), y1 = Math.max(...ys), n = y1 - y0 + 1;
  const cnt = {}; ys.forEach(y => cnt[y] = (cnt[y] || 0) + 1);
  const max = Math.max(...Object.values(cnt));
  const step = 900 / n, w = step * 0.84;
  let s = `<svg viewBox="0 0 940 118" width="100%" height="118" role="img" aria-label="연도별 발표 건수"><text x="20" y="12" font-size="10.5" fill="#657287">연간 발표 건수 (최대 ${max}건)</text>`;
  for (let y = y0; y <= y1; y++) {
    if (!cnt[y]) continue;
    const h = cnt[y] / max * 90;
    s += `<rect x="${(20 + (y - y0) * step).toFixed(1)}" y="${(98 - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="#101c2d" opacity="0.85"><title>${y}년 · ${cnt[y]}건</title></rect>`;
  }
  s += '<line x1="20" y1="98" x2="920" y2="98" stroke="#e3e9ef"/>';
  for (let y = y0; y <= y1; y++) if (y % 5 === 0) s += `<text x="${(20 + (y - y0) * step + w / 2).toFixed(1)}" y="112" font-size="10" fill="#657287" text-anchor="middle">${y}</text>`;
  return s + '</svg>';
}

function tally(arr) {
  const m = new Map(); arr.forEach(k => m.set(k, (m.get(k) || 0) + 1));
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

// 별도 목록(yearFrom)이면 모든 숫자가 그 기간 논문만 센 것임을 글자로 밝힙니다(정대홍 교수 요청, 2026-12-23).
const SCOPE_FROM = BUILD ? JSON.parse(fs.readFileSync(path.join(BUILD, 'data', 'researchers.json'), 'utf8')).yearFrom ?? null : null;
const DATE_FROM = BUILD ? JSON.parse(fs.readFileSync(path.join(BUILD, 'data', 'researchers.json'), 'utf8')).dateFrom ?? null : null;
// 기간 문구: dateFrom(예 2022-03-01)이 있으면 '2022년 3월 1일 이후 발표', 없으면 '2022년 이후'
const SINCE = DATE_FROM ? (([y, m, d]) => `${y}년 ${m}월 ${d}일 이후 발표`)(DATE_FROM.split('-').map(Number)) : `${SCOPE_FROM}년 이후`;
const SCOPE = SCOPE_FROM ? require('./categories.cjs').scopeLabel(SCOPE_FROM, DATE_FROM, DATE) : '';
function render(slug, d, all, names, al, prefix = {}) {
  const P = d.papers, N = P.length;
  const ys = P.map(p => p.year).filter(Boolean);
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  const cited = P.filter(p => p.cites !== null).map(p => p.cites).sort((a, b) => a - b);
  const sum = cited.reduce((a, b) => a + b, 0);
  const all0 = P.map(p => p.cites || 0).sort((a, b) => a - b);
  const median = all0.length ? all0[(all0.length - 1) >> 1] : 0; // 미집계는 0, 짝수면 아래쪽 중앙
  const zero = P.filter(p => !p.cites).length;
  const hAll = hIndex(P), hKci = hIndex(P.filter(p => p.source === 'KCI')), hOa = hIndex(P.filter(p => p.source === 'OpenAlex'));
  const hBase = P.filter(p => p.cites !== null).length;
  const first = d.lead.filter(p => p.roles.includes('제1저자')).length;
  const corr = d.lead.filter(p => !p.roles.includes('제1저자') && p.roles.includes('교신저자')).length;
  const recentFrom = Number(DATE.slice(0, 4)) - 4;
  const recent = P.filter(p => p.year >= recentFrom).length;
  const isIntl = p => /국제|해외/.test(p.kind);
  // 분야(과학·교육)별 국제·국내 학술지 구성(정대홍 교수 결정, 2026-12-21: 국제·국내 대신 분야로 나누고 국제·국내는 표시)
  const FIELDS = [['science', '과학 분야'], ['education', '교육 분야']];
  const fieldStat = FIELDS.map(([f, label]) => { const L = P.filter(p => p.field === f); const i = L.filter(isIntl).length; return {f, label, n: L.length, intl: i, dom: L.length - i}; });
  const [sci, edu] = fieldStat;
  const fieldRows = fieldStat.flatMap(x => [[`${x.label} · 국제학술지`, x.intl], [`${x.label} · 국내학술지`, x.dom]]).filter(r => r[1]);
  const venues = tally(P.map(p => venueOf(p.venue)).filter(Boolean)).slice(0, 8);
  const sources = tally(P.map(p => SRC[p.source] || p.source).filter(Boolean));
  const top = P.filter(p => p.cites !== null).sort((a, b) => b.cites - a.cites).slice(0, 8);
  const roleOf = new Map(d.lead.map(p => [`${p.title}|${p.year}`, p.roles.includes('제1저자') ? '제1저자' : p.roles.includes('교신저자') ? '교신저자' : '']));
  const badge = p => { const r = roleOf.get(`${p.title}|${p.year}`); return r ? ` <span class="lead-role-badge">${r}</span>` : ''; };
  // 함께 등재: 한쪽 기록의 저자 목록에 다른 쪽 이름이 실린 논문(양쪽 기록 중 큰 쪽 건수)
  const co = [];
  const has = (p, keys) => { const A = norm(p.authors); return keys.some(k => k && A.includes(k)); };
  const myKeys = (al[slug] || []).map(norm);
  for (const [other, od] of Object.entries(all)) {
    if (other === slug) continue;
    const keys = (al[other] || []).map(norm);
    const n = Math.max(P.filter(p => has(p, keys)).length, od.papers.filter(p => has(p, myKeys)).length);
    const first = P.findIndex(p => has(p, keys));
    if (n) co.push([other, n, first < 0 ? 1e9 : first]);
  }
  // 정대홍 교수도 함께 등재에 포함합니다(정대홍 교수 결정, 2026-12-17; 2026-12-05의 제외 결정을 바꿈).
  co.sort((a, b) => b[1] - a[1] || a[2] - b[2]);
  const coText = co.length ? co.map(([s, n]) => `<a class="text-link" href="${prefix[s] ?? '../'}${s}/analysis.html">${esc(names[s] || s)}</a> ${n}편`).join(' · ') : '확인된 공저 없음';
  const comp = [['학술연구논문', N], ['저술·교재', d.writings], ['특허', d.patents], ['박사학위논문', d.dissertations]].filter(x => x[1]);
  const compTotal = comp.reduce((a, b) => a + b[1], 0);
  const name = d.name;
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#101c2d">
<meta name="description" content="연구자별 학술 업적을 출처와 함께 정리한 포트폴리오">
<link rel="stylesheet" href="../../styles.css"><link rel="stylesheet" href="../../extra.css">
<title>${esc(name)} 서지 분석</title></head><body>
<div class="site-shell">
<header class="topbar">
<div class="brand">
<span class="brand-mark">R</span><span><strong>RESEARCH RECORD</strong><small>ACADEMIC PORTFOLIO</small></span></div>
</header>
<main>${d.head}
${d.meta}
<section class="detail-section">
<div class="section-head"><h2>서지 분석</h2><p>기록 페이지의 ${N}건을 집계했습니다</p></div>
<div class="an-note"><strong>집계 기준</strong> · 이 수치는 <strong>${DATE}에 저장된 화면 스냅샷</strong>을 집계한 것입니다. 연구자 기록 페이지는 열 때마다 OpenAlex를 실시간 조회하므로, 조회 시점에 따라 건수와 피인용이 달라질 수 있습니다. 국내 논문과 큐레이션된 항목은 <code>data/researchers.json</code>의 고정 기록을 따릅니다.</div><div class="an-note"><strong>분석 근거</strong> · 이 페이지의 모든 수치는 같은 연구자의
<a class="text-link" href="index.html">연구자 기록</a>에 실린 항목만 집계한 것입니다.
데이터베이스를 다시 검색하지 않으므로 두 페이지의 숫자가 어긋나지 않습니다.</div>
${SCOPE ? `<div class="an-note"><strong>집계 기간</strong> · 이 목록은 <strong>${SCOPE}(${SINCE})</strong> 논문만 싣습니다. 아래 논문 수·피인용 합계·주저자 논문 수·h-index는 모두 이 기간 논문만으로 센 값이며 통산 업적이 아닙니다.</div>` : ''}
<div class="an-note"><strong>h-index 기준</strong> · 기록에 실린 학술연구논문 중 피인용 수가 확인된 ${hBase}건으로 계산했습니다(h편 이상이 각각 h회 이상 인용된 최대 h). 피인용은 항목마다 표시된 출처(KCI·OpenAlex 등)의 값을 그대로 썼고, 출처별 값은 그 출처로 확인된 논문만으로 따로 계산했습니다. 피인용이 확인된 논문이 하나도 없으면 0이 아니라 N.A.로 표시합니다. 색인이 섞인 값이므로 Web of Science·Scopus·Google Scholar의 h-index와는 다를 수 있습니다.</div>
<div class="an-cards">
 <div class="an-card"><div class="k">${SCOPE ? `${SCOPE} 학술연구논문` : '학술연구논문'}</div><div class="v">${fmt(N)}</div><div class="n">${y0}–${y1}</div></div>
 <div class="an-card"><div class="k">${SCOPE ? `${SCOPE} 논문 피인용 합계` : '피인용 합계'}</div><div class="v">${fmt(sum)}</div><div class="n">편당 중앙값 ${median}회</div></div>
 <div class="an-card"><div class="k">${SCOPE ? `${SCOPE} 주저자 논문` : '주저자 역할 확인'}</div><div class="v">${first + corr}</div><div class="n">제1 ${first} · 교신 ${corr}</div></div>
 <div class="an-card"><div class="k">${SCOPE ? `h-index (${SCOPE} 논문)` : 'h-index (기록 기준)'}</div><div class="v">${hAll}</div><div class="n">KCI ${hKci} · OpenAlex ${hOa}</div></div>
${SCOPE ? '' : ` <div class="an-card"><div class="k">최근 5년</div><div class="v">${recent}</div><div class="n">${recentFrom}–${recentFrom + 4}</div></div>`}
</div>
<p>${SCOPE ? `${SCOPE}(${SINCE}) ` : ''}기록에 실린 학술연구논문은 ${N}건(${y0}–${y1})이고 피인용 합계는 ${fmt(sum)}회입니다.
${fieldStat.map(x => `${x.label} ${x.n}건(국제학술지 ${x.intl} · 국내학술지 ${x.dom})`).join(', ')}으로
${Math.abs(sci.n - edu.n) <= Math.max(sci.n, edu.n) * 0.2 ? '두 분야가 비슷한 비중입니다.' : (sci.n > edu.n ? '과학' : '교육') + ' 분야 중심입니다.'}
편당 피인용 중앙값은 ${median}회, 기록 기준 h-index는 ${hAll}이고, 아직 피인용이 집계되지 않은 논문이 ${zero}건입니다.
이 명단 안에서 함께 등재된 관계는 ${coText}.</p>
<h3 class="subsection-title">연도별 발표 추이</h3>
<div class="an-chart">${chart(P)}</div>
<h3 class="subsection-title">분야별 구성</h3>
${rows(fieldRows, N)}
<p class="publication-view-note">과학 분야·교육 분야는 게재 학술지(교육 학술지면 교육)와 논문 제목(학생·교사·수업·교육과정 등 교육 연구)으로 나눴습니다. 기준과 예외 목록은 <code>publication-fields.js</code>에 있습니다.</p>
<h3 class="subsection-title">주 게재지</h3>
${rows(venues, N)}
<h3 class="subsection-title">피인용 확인 출처</h3>
${rows(sources, N)}
<p class="publication-view-note">항목마다 피인용 수를 어느 색인에서 확인했는지 집계한 것입니다.
색인마다 집계 기준과 수록 범위가 달라 서로 다른 출처의 숫자를 단순 합산하거나 연구자 간에 직접 비교하는 것은 적절하지 않습니다.</p>
<h3 class="subsection-title">최다 피인용 논문</h3>
<div class="an-wrap"><table class="an-table"><thead><tr><th class="num">연도</th><th>제목</th><th>게재지</th><th class="num">피인용</th></tr></thead>
<tbody>${top.map(p => `<tr><td class="num">${p.year}</td><td><a class="text-link" href="${esc(p.link)}" target="_blank" rel="noopener noreferrer">${esc(p.title)}</a>${badge(p)}</td><td>${esc(venueOf(p.venue))}</td><td class="num">${fmt(p.cites)}</td></tr>`).join('')}</tbody></table></div>
<h3 class="subsection-title">기록 구성</h3>
${rows(comp, compTotal)}
</section></main>
<footer class="footer"><div><strong>RESEARCH RECORD</strong><span>출처에 연결된 학술 기록</span></div>
<p>논문 정보는 각 원문·색인 페이지를 기준으로 확인일과 함께 관리합니다.
<a href="../../methodology.html">조사 방법과 한계 보기</a></p></footer></div></body></html>`;
}

async function collectAll(withBase = false) {
  const slugs = fs.readdirSync(path.join(BUILD, 'researchers')).filter(s => fs.existsSync(path.join(BUILD, 'researchers', s, 'index.html')));
  const b = await chromium.launch();
  const page = await b.newPage();
  const data = {};
  for (const s of slugs) data[s] = await collect(page, s);
  // 확장 목록(base): '함께 등재'에 쓰도록 기준 명단 연구자의 기록도 읽습니다(분석 페이지는 만들지 않음).
  const meta = JSON.parse(fs.readFileSync(path.join(BUILD, 'data', 'researchers.json'), 'utf8'));
  const baseData = {};
  if (withBase && meta.base) {
    const root = path.resolve(BUILD, meta.base);
    for (const r of JSON.parse(fs.readFileSync(path.join(root, 'data', 'researchers.json'), 'utf8')).researchers) baseData[r.slug] = await collect(page, r.slug, root);
  }
  await b.close();
  return {slugs, data, baseData, base: meta.base};
}

// 목록 카드의 '논문 키워드'와 data/research-categories.json 갱신
function updateCategories(slugs, data, dir = OUT) {
  const {loadRules, classify, cardHtml, intlHtml, totalHtml, fieldsHtml, trendOf, trendHtml, loadOrientation} = require('./categories.cjs');
  const rules = loadRules();
  const orientation = loadOrientation();
  const out = {};
  let html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'data', 'researchers.json'), 'utf8'));
  const y0 = meta.yearFrom ?? null;
  // 5년 단위 그림의 끝 연도: '최신 자료 반영' 연도의 전년(끝난 해)이고, 더 늦은 연도의 논문이 있으면 그 연도. 모든 연구자가 같은 구간을 씁니다.
  // (2027-01-01: 해만 바뀌었다고 구간이 2023–2027로 밀려 빈 해가 생기지 않게 함)
  const trendEnd = Math.max(Number(String(meta.asOf).slice(0, 4)) - 1, ...slugs.flatMap(s => data[s].papers.map(p => p.year || 0)));
  for (const s of slugs) {
    if (!rules[s]) { console.warn(`논문 키워드 규칙 없음: ${s} (scripts/review/portfolio/research-categories.yaml 에 추가하세요)`); continue; }
    const r = classify(rules[s], data[s].papers.map(p => p.title));
    const page = fs.readFileSync(path.join(BUILD, 'researchers', s, 'index.html'), 'utf8');
    const intlSource = /src="[^"]*(?:-international-publications|openalex-snapshot)\.js"/.test(page);
    r.international = intlSource ? data[s].papers.filter(p => /국제|해외/.test(p.kind || '')).length : 'N.A.';
    r.fields = {science: data[s].papers.filter(p => p.field === 'science').length, education: data[s].papers.filter(p => p.field === 'education').length};
    r.fieldIntl = Object.fromEntries(['science', 'education'].map(f => [f, intlSource ? data[s].papers.filter(p => p.field === f && /국제|해외/.test(p.kind || '')).length : 'N.A.']));
    if (meta.career === true) r.trend = trendOf(data[s].papers, trendEnd, orientation(s));
    out[s] = r;
    const re = new RegExp(`<article class="person-card"(?:(?!</article>)[\\s\\S])*?researchers/${s}/(?:(?!</article>)[\\s\\S])*?</article>`);
    const m = html.match(re);
    if (!m) { console.warn(`목록 카드 없음: ${s}`); continue; }
    // 예전 초록색 분야 태그(.fields)와 이전 키워드 줄을 지우고 새 키워드를 카드 끝에 넣음
    // 우상단: 예전 'KCI 논문 N건 확인'·'Google Scholar 공개 목록' 표기를 총 연구논문 수로 바꾸고 그 아래 국제학술지 수
    const card = m[0].replace(/<div class="paper-counts">((?:<span[^>]*>[^<]*<\/span>)*)<\/div>/, '$1').replace(/<span class="paper-count (?:intl|fields)"[^>]*>[^<]*<\/span>/g, '').replace(/<span class="paper-count(?: total)?">[^<]*<\/span>/, `<div class="paper-counts">${totalHtml(r.total, y0, meta.dateFrom)}${fieldsHtml(r.fields)}${intlHtml(r.international)}</div>`).replace(/<div class="(?:fields|paper-topics)[^"]*"[^>]*>[\s\S]*?<\/div>\n?/g, '').replace(/\n?<\/article>$/, `\n${cardHtml(r, y0, meta.dateFrom)}\n</article>`);
    const withTrend = card.replace(/<div class="card-trend"[\s\S]*?<\/div>/, '').replace(/<div class="profile-updated">[\s\S]*?<\/div>/, x => x + trendHtml(r));
    html = html.replace(m[0], () => withTrend);
    for (const p of r.papers.filter(p => !p.categories.length)) console.log(`  기타(${s}): ${p.title}`);
  }
  // 별도 목록(researchers.json 에 yearFrom)은 첫 화면에 분야별 요약표를 둡니다(카드 순서 그대로, 이름 옆에 학과).
  { const d = JSON.parse(fs.readFileSync(path.join(dir, 'data', 'researchers.json'), 'utf8')); if (d.yearFrom != null || d.career === true) html = withSummary(html, out, data, d); }
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  fs.writeFileSync(path.join(dir, 'data', 'research-categories.json'), JSON.stringify(out, null, 1) + '\n');
  for (const [s, r] of Object.entries(out)) console.log(s, r.total, r.categories.map(c => `${c.label} ${c.count}`).join(' · '), r.other ? `· 기타 ${r.other}` : '');
}

// 연구자 페이지 저술·교재 절의 카드 수(gen-books.mjs 가 만든 절)
const booksOf = (slug, dir = OUT) => (fs.readFileSync(path.join(dir, 'researchers', slug, 'index.html'), 'utf8').match(/<section class="detail-section writing-section">[\s\S]*?<\/section>/)?.[0].match(/<article class="writing-card">/g) ?? []).length;
function withSummary(html, out, data, meta = {}) {
  const {summaryHtml, loadBase, legendHtml, LEGEND_START, LEGEND_END, SUMMARY_START, SUMMARY_END, BASE_START, BASE_END} = require('./categories.cjs');
  const rows = [];
  for (const m of html.matchAll(/<article class="person-card"[\s\S]*?researchers\/([a-z-]+)\//g)) {
    const slug = m[1], dept = meta.researchers.find(r => r.slug === slug)?.department ?? '';
    if (out[slug] && !rows.some(r => r.slug === slug)) rows.push({dept, slug, name: data[slug].name, cat: out[slug], books: booksOf(slug)});
  }
  const base = loadBase(OUT, meta);
  if (base) { const a = html.indexOf(BASE_START), b = html.indexOf(BASE_END); if (a < 0 || b < a) throw new Error('index.html: 기준 명단 자리(base-cards)가 없습니다.'); html = html.slice(0, a) + base.html + html.slice(b + BASE_END.length); }
  if (meta.career === true) {
    const a = html.indexOf(LEGEND_START), b = html.indexOf(LEGEND_END);
    if (a < 0 || b < a) throw new Error('index.html: 5년 단위 그림의 색 안내 자리(trend-legend)가 없습니다.');
    html = html.slice(0, a) + legendHtml([...rows, ...(base?.rows ?? [])].map(r => r.cat)) + html.slice(b + LEGEND_END.length);
  }
  const block = summaryHtml(rows, meta, base);
  const i = html.indexOf(SUMMARY_START), j = html.indexOf(SUMMARY_END);
  if (i >= 0 && j > i) return html.slice(0, i) + block + html.slice(j + SUMMARY_END.length);
  return html.replace('<section class="toolbar">', block + '\n<section class="toolbar">');
}

module.exports = {collectAll, updateCategories, BUILD, MULTI, findDirs};

// 폴더가 여러 개이면 폴더마다 다시 실행
if (MAIN && MULTI) {
  const dirs = findDirs();
  for (const [i, d] of dirs.entries()) {
    console.log(`== 포트폴리오 폴더 ${i + 1}/${dirs.length}`);
    require('child_process').execFileSync(process.execPath, [__filename], {stdio: 'inherit', env: {...process.env, PORTFOLIO_DIR: d}});
  }
} else if (MAIN) (async () => {
  const {slugs, data, baseData, base} = await collectAll(true);
  const al = aliases();
  const all = {...data, ...baseData};
  const names = Object.fromEntries(Object.keys(all).map(s => [s, all[s].name]));
  const prefix = Object.fromEntries(Object.keys(baseData).map(s => [s, `../../${base}researchers/`]));
  for (const s of slugs) {
    fs.mkdirSync(path.join(OUT, 'researchers', s), {recursive: true});
    if (process.env.DUMP) fs.writeFileSync(path.join(OUT, 'researchers', s, 'cites.json'), JSON.stringify(data[s].papers.map(p => p.cites)));
    fs.writeFileSync(path.join(OUT, 'researchers', s, 'analysis.html'), render(s, data[s], all, names, al, prefix));
    const d = data[s];
    console.log(s, d.papers.length, 'lead', d.lead.length, 'w', d.writings, 'p', d.patents, 'd', d.dissertations);
  }
  updateCategories(slugs, data);
})();
