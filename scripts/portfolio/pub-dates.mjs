// 별도 연구자 목록(researchers.json 에 dateFrom 이 있는 폴더)에 실린 논문의 게재년월을 모아 저장합니다.
// 정대홍 교수 결정(2026-12-23): 권·호 게재년월일을 우선하고, 아직 권·호가 없는 최근 논문은 온라인 선공개일을 넣고 '온라인'으로 표시.
//   node scripts/portfolio/pub-dates.mjs --crossref            # DOI 있는 논문을 Crossref 에서 (아직 날짜 없는 것만)
//   KCI_API_KEY=... node scripts/portfolio/pub-dates.mjs --kci  # 국내 논문을 KCI OpenAPI(articleDetail)의 발행 연월로
//   node scripts/portfolio/pub-dates.mjs                       # 날짜가 아직 없는 논문만 알림
//   --all 을 붙이면 저장된 값도 다시 받습니다.
// 결과: scripts/review/portfolio/pub-dates.json. 사이트에는 apply-pub-dates.mjs·sync-subset.mjs 가 옮깁니다.
// 국내 논문은 KCI 값이 Crossref 값보다 우선합니다(학술지 발행 연월). 직접 확인한 값은 source 를 '확인'으로 두면 덮어쓰지 않습니다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { portfolioDir, portfolioDirs, loadData, readBlocks, listFiles, reviewDir, artOf, norm, today } from './lib.mjs';

export const datesFile = path.join(reviewDir, 'pub-dates.json');
export const doiOf = (s) => (s ?? '').toString().toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, '').trim();
// 한 논문을 가리키는 키: DOI → KCI 논문 번호 → 연도+제목
export const dateKey = (p) => doiOf(p.doi) || artOf(p.url) || artOf(p.recordUrl) || `${p.year}:${norm(p.title)}`;
export const dateKeys = (p) => [doiOf(p.doi), artOf(p.url), artOf(p.recordUrl), `${p.year}:${norm(p.title)}`].filter(Boolean);
export const loadDates = () => (fs.existsSync(datesFile) ? JSON.parse(fs.readFileSync(datesFile, 'utf8')) : { items: {} });
export function dateOf(p, saved = loadDates()) {
  for (const k of dateKeys(p)) if (saved.items[k]?.date) return saved.items[k];
  return null;
}
export const dateFromOf = (data) => data.dateFrom ?? null;
// 기준일(dateFrom, 예 2022-03-01) 안인지: 날짜가 월까지 있으면 그 달로, 연도만 있거나 날짜가 없으면 연도로 판정하고 unsure 로 알립니다.
export function scopeOf(p, dateFrom, saved = loadDates()) {
  const d = dateOf(p, saved);
  const y0 = Number(dateFrom.slice(0, 4));
  if (d && d.date.length >= 7) return { d, keep: d.date.slice(0, 7) >= dateFrom.slice(0, 7) };
  const y = d ? Number(d.date) : p.year;
  return { d, keep: y >= y0, unsure: y === y0 && dateFrom.slice(5) !== '01-01' };
}
// 목록 기록에 게재년월(published)과 온라인 선공개 표시(publishedOnline)를 붙입니다.
export function stamp(p, d) {
  const o = { ...p };
  delete o.published; delete o.publishedOnline;
  if (d) { o.published = d.date; if (d.online) o.publishedOnline = true; }
  return o;
}
export const dateDirs = () => portfolioDirs().filter((d) => dateFromOf(loadData(d)));

const blocksOf = (dir, f) => (f && fs.existsSync(path.join(dir, f)) ? readBlocks(path.join(dir, f)).blocks : {});
const intlOf = (b) => Object.entries(b).filter(([k]) => k.includes('INTERNATIONAL')).flatMap(([, v]) => v);
// 날짜가 필요한 논문: 별도 목록에 실린 것 + 공유 연구자는 본 목록에서 시작 연도 한 해 전 것까지
// (온라인 선공개는 전해이지만 권·호는 기준일 뒤인 논문을 놓치지 않으려고).
export function collect() {
  const main = portfolioDir();
  const out = new Map();
  for (const dir of dateDirs()) {
    const data = loadData(dir);
    const y = Number(dateFromOf(data).slice(0, 4));
    for (const r of data.researchers) {
      const src = r.shared ? main : dir;
      const lf = listFiles(src, r.slug);
      const kci = blocksOf(src, lf.kci).KCI_PUBLICATIONS ?? [];
      const intl = intlOf(blocksOf(src, lf.intl));
      for (const [p, domestic] of [...kci.map((p) => [p, true]), ...intl.map((p) => [p, p.isDomestic === true])]) {
        if (p.year < y - 1 || (!r.shared && p.year < y - 1)) continue;
        out.set(dateKey(p), { p, domestic, slug: r.slug });
      }
      // OpenAlex 스냅샷으로 목록을 보여 주는 공유 연구자(정대홍)
      const snap = path.join(src, 'openalex-snapshot.js');
      if (r.shared && lf.openalexAuthor && fs.existsSync(snap)) {
        const t = fs.readFileSync(snap, 'utf8');
        const works = JSON.parse(t.slice(t.indexOf('{', t.indexOf('=')), t.lastIndexOf('}') + 1)).works?.[lf.openalexAuthor] ?? [];
        for (const w of works) {
          if (!(w.publication_year >= y - 1)) continue;
          const p = { title: String(w.title ?? '').trim(), year: w.publication_year, doi: doiOf(w.doi) };
          if (!out.has(dateKey(p))) out.set(dateKey(p), { p, domestic: false, slug: r.slug });
        }
      }
    }
  }
  return out;
}

const ymd = (parts) => (parts?.[0]?.length ? parts[0].map((n, i) => (i ? String(n).padStart(2, '0') : String(n))).join('-') : null);
async function crossref(doi) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, {
        headers: { 'User-Agent': 'research-portfolio-date-check/1.0' }, signal: AbortSignal.timeout(30000) });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const m = (await r.json()).message;
      const print = ymd(m['published-print']?.['date-parts']) || ymd(m['journal-issue']?.['published-print']?.['date-parts']);
      const online = ymd(m['published-online']?.['date-parts']);
      // 권·호 날짜가 없고 권(volume)도 없으면 아직 권·호에 실리지 않은 온라인 선공개로 봅니다.
      if (print) return { date: print, online: false, source: 'Crossref' };
      if (online) return { date: online, online: !m.volume, source: 'Crossref' };
      const issued = ymd(m.issued?.['date-parts']);
      return issued ? { date: issued, online: false, source: 'Crossref(issued)' } : null;
    } catch (e) {
      if (i >= 3) throw e;
      await new Promise((s) => setTimeout(s, 2000 * 2 ** i));
    }
  }
}

const cdata = (s) => (s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim();
const tag = (x, n) => cdata((x.match(new RegExp(`<${n}(?:\\s[^>/]*)?>([\\s\\S]*?)</${n}>`)) ?? [])[1]);
async function kciApi(key, params) {
  const u = `https://open.kci.go.kr/po/openapi/openApiSearch.kci?key=${encodeURIComponent(key)}&${new URLSearchParams(params)}`;
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(u, { signal: AbortSignal.timeout(40000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.text();
    } catch (e) {
      // 주소에 키가 들어 있으므로 오류 메시지에 주소를 쓰지 않습니다.
      if (i >= 3) throw new Error(`KCI 접속 실패 (${e.cause?.code ?? e.name})`);
      await new Promise((s) => setTimeout(s, 2000 * 2 ** i));
    }
  }
}
async function kciDate(key, p) {
  let id = artOf(p.url) || artOf(p.recordUrl);
  if (!id) {
    const x = await kciApi(key, { apiCode: 'articleSearch', title: p.title, displayCount: '20' });
    for (const [, r] of x.matchAll(/<record>([\s\S]*?)<\/record>/g)) {
      const titles = [...r.matchAll(/<article-title[^>]*>([\s\S]*?)<\/article-title>/g)].map((m) => norm(cdata(m[1])));
      if ((doiOf(p.doi) && doiOf(tag(r, 'doi')) === doiOf(p.doi)) || (titles.includes(norm(p.title)) && tag(r, 'pub-year') === String(p.year))) {
        id = (r.match(/article-id="([^"]+)"/) ?? [])[1];
        break;
      }
    }
  }
  if (!id) return null;
  const x = (await kciApi(key, { apiCode: 'articleDetail', id })).split('<referenceInfo>')[0];
  const y = tag(x, 'pub-year'), mo = tag(x, 'pub-mon');
  if (!/^\d{4}$/.test(y)) return null;
  return { date: /^\d{1,2}$/.test(mo) ? `${y}-${mo.padStart(2, '0')}` : y, online: false, source: 'KCI', kci: id };
}

async function main() {
  const all = process.argv.includes('--all');
  const saved = loadDates();
  const items = collect();
  const todo = [];
  if (process.argv.includes('--crossref')) {
    for (const [k, it] of items) {
      const cur = saved.items[k];
      if (!doiOf(it.p.doi) || cur?.source === '확인' || (cur?.date && !all) || (it.domestic && cur?.source === 'KCI')) continue;
      todo.push([k, it, (it) => crossref(doiOf(it.p.doi))]);
    }
  }
  if (process.argv.includes('--kci')) {
    const key = process.env.KCI_API_KEY;
    if (!key) { console.error('KCI_API_KEY 없음'); process.exit(1); }
    for (const [k, it] of items) {
      const cur = saved.items[k];
      if (!it.domestic || cur?.source === '확인' || (cur?.source === 'KCI' && !all)) continue;
      todo.push([k, it, (it) => kciDate(key, it.p)]);
    }
  }
  let done = 0, failed = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (todo.length) {
      const [k, it, get] = todo.shift();
      try {
        const d = await get(it);
        if (d) { saved.items[k] = { ...d, title: it.p.title, checkedAt: today() }; done++; }
      } catch (e) { failed++; console.error(`실패: ${it.p.title.slice(0, 40)} (${e.message})`); }
    }
  }));
  const missing = [...items].filter(([k, it]) => !dateOf(it.p, saved));
  saved.checkedAt = today();
  saved.items = Object.fromEntries(Object.entries(saved.items).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(datesFile, `${JSON.stringify(saved, null, 1)}\n`);
  console.log(`게재년월: 이번에 ${done}건 받음, 실패 ${failed}건, 대상 ${items.size}건 중 날짜 없음 ${missing.length}건`);
  for (const [, it] of missing) console.log(`  날짜 없음  ${it.slug}  ${it.p.year}  ${it.p.title.slice(0, 60)}`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
