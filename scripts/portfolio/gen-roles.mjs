// 연구자 포트폴리오: '주저자' 보기에 쓰는 저자 역할 근거(publication-corresponding-evidence.js)를 폴더마다 다시 만듭니다.
//   node scripts/portfolio/gen-roles.mjs             # 저장된 근거로 다시 만들기
//   node scripts/portfolio/gen-roles.mjs --openalex  # OpenAlex 교신저자 표시를 먼저 새로 받기
//   (--check 가 아니면 교신저자를 아직 확인하지 못한 논문 목록 roles-pending.json 도 다시 씁니다)
//   node scripts/portfolio/gen-roles.mjs --check     # 고치지 않고 다른 곳만 알림(check.mjs 가 씀)
// 기준(정대홍 교수 결정, 2026-12-21): 주저자 = 제1저자 또는 교신저자. 교신저자는 논문에 적힌 표기로 확인하고,
// 마지막 저자라는 이유만으로 추정하지 않습니다. 근거 순서:
//   1) author-roles.yaml  논문 원문·출판사 페이지에서 직접 확인한 것
//   2) kci-roles.json     KCI에 등록된 '제1·교신·단독' 구분 (kci-roles.mjs)
//   3) openalex-roles.json OpenAlex is_corresponding=true. 단, KCI에 다른 사람이 교신저자로 적혀 있으면 쓰지 않음.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import yaml from 'js-yaml';
import { portfolioDirs, loadData, listFiles, readBlocks, reviewDir, artOf, norm } from './lib.mjs';

const doiOf = (s) => (s ?? '').toString().toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, '').trim();
const json = (f) => (fs.existsSync(path.join(reviewDir, f)) ? JSON.parse(fs.readFileSync(path.join(reviewDir, f), 'utf8')) : {});
const kciUrl = (art) => `https://www.kci.go.kr/kciportal/ci/sereArticleSearch/ciSereArtiView.kci?sereArticleSearchBean.artiId=${art}`;

// 연구자 이름 별칭은 화면 스크립트(other-publication-tabs.js)의 목록을 그대로 씁니다.
function aliasMap() {
  const out = {};
  for (const dir of portfolioDirs()) {
    const t = fs.readFileSync(path.join(dir, 'other-publication-tabs.js'), 'utf8');
    for (const [, slug, list] of t.matchAll(/'([\w-]+)': \[([^\]]*)\]/g)) {
      out[slug] ??= new Set();
      for (const [, n] of list.matchAll(/'([^']*)'/g)) out[slug].add(norm(n));
    }
  }
  return out;
}
const flipped = (s) => norm((s ?? '').split(/,\s*/).reverse().join(' '));
function papersOf(dir, slug) {
  const lf = listFiles(dir, slug);
  const blocks = (f) => (f ? readBlocks(path.join(dir, f)).blocks : {});
  const kci = blocks(lf.kci).KCI_PUBLICATIONS ?? [];
  const intl = Object.entries(blocks(lf.intl)).filter(([k]) => k.includes('INTERNATIONAL')).flatMap(([, v]) => v);
  const snap = path.join(dir, 'openalex-snapshot.js');
  let works = [];
  if (lf.openalexAuthor && fs.existsSync(snap)) {
    const t = fs.readFileSync(snap, 'utf8');
    works = JSON.parse(t.slice(t.indexOf('{', t.indexOf('=')), t.lastIndexOf('}') + 1)).works?.[lf.openalexAuthor] ?? [];
  }
  return [...kci, ...intl, ...works.map((w) => ({ title: w.title, year: w.publication_year, doi: w.doi, url: w.id }))];
}

export async function refreshOpenalex() {
  const alias = aliasMap();
  const people = {};
  const dois = new Set();
  for (const dir of portfolioDirs()) for (const r of loadData(dir).researchers) {
    people[r.slug] ??= { id: r.openalexAuthorId?.split('/').pop(), orcid: r.orcid?.split('/').pop(), names: alias[r.slug] ?? new Set() };
    for (const p of papersOf(dir, r.slug)) { const d = doiOf(p.doi); if (/^10\./.test(d) && !/[,|]/.test(d)) dois.add(d); }
  }
  const key = process.env.OPENALEX_API_KEY ? `&api_key=${encodeURIComponent(process.env.OPENALEX_API_KEY)}` : '';
  const list = [...dois].sort();
  const works = {};
  for (let i = 0; i < list.length; i += 40) {
    const u = `https://api.openalex.org/works?per-page=100&select=id,doi,authorships&filter=doi:${list.slice(i, i + 40).map(encodeURIComponent).join('|')}`;
    let data;
    for (let t = 0; ; t++) {
      try {
        const res = await fetch(u + key, { signal: AbortSignal.timeout(60000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        data = await res.json();
        break;
      } catch (e) {
        if (t >= 3) throw new Error(`OpenAlex 접속 실패 (${e.cause?.code ?? e.message})`);
        await new Promise((s) => setTimeout(s, 2000 * 2 ** t));
      }
    }
    for (const w of data.results) {
      const who = Object.entries(people).filter(([, p]) => w.authorships.some((a) => a.is_corresponding === true && (
        (p.id && a.author?.id?.endsWith(`/${p.id}`)) || (p.orcid && a.author?.orcid?.endsWith(p.orcid)) || p.names.has(norm(a.author?.display_name))))).map(([s]) => s);
      // corr가 비면 명단 밖의 저자가 교신저자로 표시된 논문(미확인 목록에서 뺄 때 씀)
      if (w.authorships.some((a) => a.is_corresponding === true)) works[doiOf(w.doi)] = { id: w.id.split('/').pop(), corr: who };
    }
  }
  const lines = Object.entries(works).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  fs.writeFileSync(path.join(reviewDir, 'openalex-roles.json'), `{\n${lines.join(',\n')}\n}\n`);
  console.log(`OpenAlex 교신저자 표시: DOI ${list.length}편 중 ${lines.length}편`);
}

// 폴더별 파일 내용
export function plan() {
  const alias = aliasMap();
  const articles = json('kci-roles.json').articles ?? {};
  const openalex = json('openalex-roles.json');
  const manual = yaml.load(fs.readFileSync(path.join(reviewDir, 'author-roles.yaml'), 'utf8'));
  const byKey = {};
  for (const [art, a] of Object.entries(articles)) for (const k of [art, a.key, a.doi]) if (k) byKey[k] ??= { art, ...a };
  const files = {};
  for (const dir of portfolioDirs()) {
    const out = {};
    for (const r of loadData(dir).researchers) {
      const mine = {};
      for (const p of papersOf(dir, r.slug)) {
        const art = artOf(p.url);
        const doi = doiOf(p.doi);
        const kci = byKey[art] ?? byKey[doi] ?? byKey[`${p.year}:${norm(p.title)}`];
        const own = art ?? (doi || p.url); // DOI도 KCI 번호도 없는 논문은 목록의 주소로 구분
        const keys = [kci?.art, art, doi, p.url].filter(Boolean);
        const ev = [];
        const add = (role, label, url) => { if (!ev.some((e) => e.role === role)) ev.push({ role, label, url }); };
        for (const [group, slugs] of Object.entries(manual)) {
          if (group === 'settled' || typeof slugs !== 'object' || !slugs?.[r.slug]) continue;
          for (const k of keys) {
            const m = slugs[r.slug][k];
            if (!m) continue;
            for (const role of Array.isArray(m) ? m : m.roles) {
              add(role === 'corr' ? '교신저자' : '제1저자', group === 'kci_pdf' ? '논문 원문' : m.label, group === 'kci_pdf' ? kciUrl(k) : m.url);
            }
          }
        }
        const me = kci?.authors.find((a) => alias[r.slug]?.has(norm(a.name)) || alias[r.slug]?.has(norm(a.english)) || alias[r.slug]?.has(flipped(a.english)));
        if (me && /제1|단독/.test(me.part)) add('제1저자', 'KCI', kciUrl(kci.art));
        if (me && me.part.includes('교신')) add('교신저자', 'KCI', kciUrl(kci.art));
        const others = kci?.authors.some((a) => a.part.includes('교신'));
        if (openalex[doi]?.corr.includes(r.slug) && !others) add('교신저자', 'OpenAlex', `https://api.openalex.org/works/${openalex[doi].id}`);
        if (ev.length && own) mine[own] = ev;
      }
      out[r.slug] = Object.fromEntries(Object.entries(mine).sort(([a], [b]) => (a < b ? -1 : 1)));
    }
    const body = Object.entries(out).map(([slug, m]) => `  ${JSON.stringify(slug)}: {${Object.entries(m).map(([k, v]) => `\n    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',')}\n  }`).join(',\n');
    files[path.join(dir, 'publication-corresponding-evidence.js')] =
      `// 논문별 저자 역할(제1저자·교신저자) 근거. scripts/portfolio/gen-roles.mjs 가 만듭니다(직접 고치지 않음).\n// 키: KCI 논문 번호(ART…) 또는 DOI, 둘 다 없으면 목록의 주소.\nwindow.PUBLICATION_ROLE_EVIDENCE = {\n${body}\n};\n`;
  }
  return files;
}

// 교신저자를 아직 확인하지 못한 논문: KCI·OpenAlex에 교신저자가 없고 author-roles.yaml에도 없는 것
export function pending() {
  const articles = json('kci-roles.json').articles ?? {};
  const openalex = json('openalex-roles.json');
  const manual = yaml.load(fs.readFileSync(path.join(reviewDir, 'author-roles.yaml'), 'utf8'));
  const done = new Set(Object.keys(manual.settled ?? {}).map((k) => k.toLowerCase()));
  for (const [group, slugs] of Object.entries(manual)) {
    if (group === 'settled' || typeof slugs !== 'object') continue;
    for (const m of Object.values(slugs ?? {})) for (const [k, v] of Object.entries(m)) if ((Array.isArray(v) ? v : v.roles)?.includes('corr')) done.add(k.toLowerCase());
  }
  const byKey = {};
  for (const [art, a] of Object.entries(articles)) for (const k of [art, a.key, a.doi]) if (k) byKey[k] ??= { art, ...a };
  const out = {};
  for (const dir of portfolioDirs()) for (const r of loadData(dir).researchers) for (const p of papersOf(dir, r.slug)) {
    const doi = doiOf(p.doi);
    const kci = byKey[artOf(p.url)] ?? byKey[doi] ?? byKey[`${p.year}:${norm(p.title)}`];
    const keys = [kci?.art, artOf(p.url), doi, p.url].filter(Boolean).map((k) => k.toString().toLowerCase());
    if (keys.some((k) => done.has(k)) || openalex[doi]) continue;
    if (kci && (kci.authors.length === 1 || kci.authors.some((a) => /교신|단독/.test(a.part)))) continue;
    const k = kci?.art ?? (doi || p.url);
    if (!k) continue; // DOI·주소가 없는 항목은 같은 연구자의 OpenAlex 기록으로 판단
    out[k] ??= { title: p.title, year: p.year, url: doi ? `https://doi.org/${doi}` : p.url, researchers: [] };
    if (!out[k].researchers.includes(r.slug)) out[k].researchers.push(r.slug);
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1)));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (process.argv.includes('--openalex')) await refreshOpenalex();
  let diff = 0;
  for (const [f, text] of Object.entries(plan())) {
    if (fs.existsSync(f) && fs.readFileSync(f, 'utf8') === text) continue;
    diff++;
    if (!process.argv.includes('--check')) fs.writeFileSync(f, text);
  }
  console.log(process.argv.includes('--check') ? `저자 역할 근거: 다른 파일 ${diff}개` : `저자 역할 근거: ${diff}개 파일 갱신`);
  if (process.argv.includes('--check') && diff) process.exit(1);
  if (!process.argv.includes('--check')) {
    const list = pending();
    fs.writeFileSync(path.join(reviewDir, 'roles-pending.json'), `${JSON.stringify(list, null, 1)}\n`);
    console.log(`교신저자 미확인: ${Object.keys(list).length}편 (roles-pending.json)`);
  }
}
