// 연구자 포트폴리오(숨김 페이지) 스크립트가 함께 쓰는 도구.
// 폴더 이름은 코드에 적지 않고, public/r/ 아래에서 data/researchers.json 이 있는 폴더를 찾습니다.
import fs from 'node:fs';
import path from 'node:path';

export const root = process.cwd();
export const reviewDir = path.join(root, 'scripts/review/portfolio');

// public/r/ 아래 포트폴리오 폴더 전부. 본 목록(원본) 하나와, 일부 연구자·기간만 싣는 별도 목록(researchers.json 에 yearFrom)이 있을 수 있습니다.
export function portfolioDirs() {
  const base = path.join(root, 'public/r');
  return fs.existsSync(base)
    ? fs.readdirSync(base).filter((d) => fs.existsSync(path.join(base, d, 'data/researchers.json'))).sort().map((d) => path.join(base, d))
    : [];
}
// 별도 목록: 기간을 자른 목록(yearFrom)이나 같은 명단의 통산 목록(career: true, 2026-12-23).
export const isSubset = (dir) => { const d = loadData(dir); return d.yearFrom != null || d.career === true; };
// 본 목록 폴더(yearFrom 이 없는 폴더). 월간 반영 스크립트는 이 폴더를 고치고, 별도 목록은 sync-subset.mjs 가 맞춥니다.
export function portfolioDir() {
  const dirs = portfolioDirs().filter((d) => !isSubset(d));
  if (dirs.length !== 1) throw new Error(`public/r/ 아래 본 포트폴리오 폴더를 하나로 특정하지 못했습니다 (${dirs.length}개).`);
  return dirs[0];
}
export const subsetDirs = () => portfolioDirs().filter(isSubset);

export const today = () => new Date().toISOString().slice(0, 10);

export function loadData(dir) {
  return JSON.parse(fs.readFileSync(path.join(dir, 'data/researchers.json'), 'utf8'));
}
// 기존 파일의 들여쓰기·끝 줄바꿈을 그대로 따릅니다(지금은 1칸).
export function saveData(dir, data) {
  const f = path.join(dir, 'data/researchers.json');
  const old = fs.readFileSync(f, 'utf8');
  const indent = (old.split('\n')[1]?.match(/^ +/) ?? [' '])[0].length;
  fs.writeFileSync(f, JSON.stringify(data, null, indent) + (old.endsWith('\n') ? '\n' : ''));
}

// window.NAME = [ ... ]; 블록. 기존 Python 반영 스크립트와 같은 형식(들여쓰기 2칸)으로 다시 씁니다.
const BLOCK = /(window\.(\w+)\s*=\s*)(\[\]|\[[\s\S]*?\n\]);/g;
export function readBlocks(file) {
  const text = fs.readFileSync(file, 'utf8');
  const blocks = {};
  for (const m of text.matchAll(BLOCK)) blocks[m[2]] = JSON.parse(m[3]);
  return { text, blocks };
}
export function writeBlocks(file, text, blocks) {
  const out = text.replace(BLOCK, (all, head, name) => head + (blocks[name].length ? JSON.stringify(blocks[name], null, 2) : '[]') + ';');
  if (out !== text) fs.writeFileSync(file, out);
  return out !== text;
}

// 연구자 상세 페이지가 불러오는 KCI·해외 목록 파일 (script 태그에서 찾음).
export function listFiles(dir, slug) {
  const html = fs.readFileSync(path.join(dir, 'researchers', slug, 'index.html'), 'utf8');
  const srcs = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => path.basename(m[1]));
  return {
    kci: srcs.find((s) => s.endsWith('kci-publications.js')),
    intl: srcs.find((s) => s.endsWith('international-publications.js')),
    openalexAuthor: (html.match(/data-openalex-author="([^"]+)"/) ?? [])[1] ?? null,
  };
}

export const norm = (s) => (s ?? '').toString().toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
export const artOf = (url) => ((url ?? '').match(/ART\d+/) ?? [])[0] ?? null;

// 권(호)·시작 쪽: "한국과학교육학회지, 46(3), 473–486", "…, 16(2), pp.129~145", "IJSE, 44(11), 1–20"
export function volPage(venue) {
  const m = (venue ?? '').toString().match(/(\d+)\s*\(\s*([\d\-–/ ]+?)\s*\)\s*,\s*(?:pp?\.\s*)?([A-Za-z]?\d+)\s*[–~\-]/);
  return m ? `${m[1]}(${m[2]}):${m[3]}` : null;
}

// 같은 논문 판정: DOI, 같은 해의 같은 제목, 같은 해의 같은 권(호)·시작 쪽 (홈페이지 논문 목록과 같은 규칙).
export function dupKeys(p) {
  const keys = [];
  const doi = (p.doi ?? '').toString().toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, '').trim();
  if (doi) keys.push('doi:' + doi);
  if (p.title) keys.push(`title:${p.year}:${norm(p.title)}`);
  const vp = volPage(p.venue);
  if (vp && p.year) keys.push(`vp:${p.year}:${vp}`);
  // 온라인 게재 연도와 권·호 연도가 달라도 제목과 권·쪽이 같으면 같은 논문
  if (vp && p.title) keys.push(`title+vp:${norm(p.title)}:${vp}`);
  return keys;
}
