// 연구자 포트폴리오: 목록에 실린 국내 논문의 저자 구분(제1·교신·단독·참여)을 KCI OpenAPI(articleDetail)에서 받아 저장합니다.
// 정대홍 교수 결정(2026-12-21): 주저자 = 제1저자 또는 교신저자. 교신저자는 논문에 적힌 표기로 확인합니다.
//   KCI_API_KEY=... node scripts/portfolio/kci-roles.mjs          # 아직 확인하지 않은 논문만
//   KCI_API_KEY=... node scripts/portfolio/kci-roles.mjs --all    # 전부 다시
// 결과: scripts/review/portfolio/kci-roles.json. 사이트에는 gen-roles.mjs 가 옮깁니다.
// KCI에 구분이 없는 옛 논문은 part 가 빈 값입니다(교신저자 없음이 아니라 '표기 없음').
import fs from 'node:fs';
import path from 'node:path';
import { portfolioDirs, loadData, listFiles, readBlocks, reviewDir, artOf, norm, today } from './lib.mjs';

const key = process.env.KCI_API_KEY;
if (!key) { console.error('KCI_API_KEY 없음'); process.exit(1); }
const file = path.join(reviewDir, 'kci-roles.json');
const saved = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { articles: {}, notFound: {} };
if (process.argv.includes('--all')) saved.articles = {};
saved.notFound = {};

const doiOf = (s) => (s ?? '').toString().toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, '').trim();
const cdata = (s) => (s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim();
const tag = (x, n) => cdata((x.match(new RegExp(`<${n}(?:\\s[^>/]*)?>([\\s\\S]*?)</${n}>`)) ?? [])[1]);
async function api(params) {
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
// KCI 주소가 없는 국내 논문(DOI만 있는 기록)은 제목으로 찾아, DOI나 제목이 같은 것만 씁니다.
async function findArt(p) {
  const x = await api({ apiCode: 'articleSearch', title: p.title, displayCount: '20' });
  for (const [, r] of x.matchAll(/<record>([\s\S]*?)<\/record>/g)) {
    const id = (r.match(/article-id="([^"]+)"/) ?? [])[1];
    const titles = [...r.matchAll(/<article-title[^>]*>([\s\S]*?)<\/article-title>/g)].map((m) => norm(cdata(m[1])));
    if ((doiOf(p.doi) && doiOf(tag(r, 'doi')) === doiOf(p.doi)) || (titles.includes(norm(p.title)) && tag(r, 'pub-year') === String(p.year))) return id;
  }
  return null;
}
async function detail(id) {
  const x = (await api({ apiCode: 'articleDetail', id })).split('<referenceInfo>')[0];
  const group = (x.match(/<author-group>([\s\S]*?)<\/author-group>/) ?? [])[1];
  if (!group) return null;
  return {
    title: cdata((x.match(/<article-title lang="original">([\s\S]*?)<\/article-title>/) ?? [])[1]),
    year: Number(tag(x, 'pub-year')) || null,
    doi: (doiOf(tag(x, 'doi')).match(/^10\.\S+$/) ?? [''])[0],
    authors: [...group.matchAll(/<author ([^>]*)>([\s\S]*?)<\/author>/g)].map(([, at, a]) => ({
      name: tag(a, 'name'), english: tag(a, 'name-eng'), part: (at.match(/author-part="([^"]*)"/) ?? [])[1] ?? '',
    })),
    checkedAt: today(),
  };
}

const jobs = new Map(); // 논문 키 → 기록
for (const dir of portfolioDirs()) for (const r of loadData(dir).researchers) {
  const lf = listFiles(dir, r.slug);
  const kci = lf.kci ? readBlocks(path.join(dir, lf.kci)).blocks.KCI_PUBLICATIONS ?? [] : [];
  // 해외 목록에 있어도 국내 학술지인 논문(한글 제목이거나 국내 학술지 DOI)은 KCI에서 찾아봅니다.
  const intl = lf.intl ? Object.entries(readBlocks(path.join(dir, lf.intl)).blocks).filter(([k]) => k.includes('INTERNATIONAL')).flatMap(([, v]) => v)
    .filter((p) => /[가-힣]/.test(p.title) || /^10\.(24211|17548|14333|21796|14697|15737|22251|52618)\//.test(doiOf(p.doi))) : [];
  for (const p of [...kci, ...intl]) jobs.set(artOf(p.url) ?? (doiOf(p.doi) || `${p.year}:${norm(p.title)}`), p);
}
const known = new Set(Object.entries(saved.articles).flatMap(([id, a]) => [id, a.key]));
const todo = [...jobs].filter(([k]) => !known.has(k));
let done = 0, failed = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (todo.length) {
    const [k, p] = todo.shift();
    try {
      const id = artOf(p.url) ?? await findArt(p);
      const d = id && await detail(id);
      if (!d) { saved.notFound[k] = p.title; continue; }
      saved.articles[id] = k === id ? d : { ...d, key: k };
      done++;
    } catch (e) { failed++; console.error(`${k}: ${e.message}`); }
  }
}));
saved.articles = Object.fromEntries(Object.entries(saved.articles).sort(([a], [b]) => a.localeCompare(b)));
// 한 논문 한 줄
fs.writeFileSync(file, `{\n"articles": {\n${Object.entries(saved.articles).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n},\n"notFound": ${JSON.stringify(saved.notFound, null, 1)}\n}\n`);
const parts = Object.values(saved.articles);
console.log(`논문 ${jobs.size}편: 새로 확인 ${done}, 못 찾음 ${Object.keys(saved.notFound).length}, 실패 ${failed} · 교신 표기 ${parts.filter((a) => a.authors.some((x) => x.part.includes('교신'))).length}편, 구분 없음 ${parts.filter((a) => a.authors.every((x) => !x.part)).length}편`);
if (failed) process.exit(1);
