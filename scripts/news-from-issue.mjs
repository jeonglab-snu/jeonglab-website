// GitHub 이슈("소식 올리기" 양식)를 소식 파일과 사진으로 바꿉니다.
// .github/workflows/news-from-issue.yml 이 "게시" 라벨이 붙을 때 실행합니다.
// 사용: ISSUE_JSON=<이벤트 JSON 경로> node scripts/news-from-issue.mjs
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import sharp from 'sharp';

const event = JSON.parse(fs.readFileSync(process.env.ISSUE_JSON || process.env.GITHUB_EVENT_PATH, 'utf8'));
const issue = event.issue;
const out0 = (k, v) => process.env.GITHUB_OUTPUT && fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);

// 바로 게시할 수 있는 사람: 저장소 주인, 또는 구성원 파일에 github 아이디가 적힌 현재 구성원(동문 제외).
// 그 밖의 사람이 올린 이슈는 관리자가 "게시" 라벨을 붙여야 게시됩니다.
if (event.action === 'opened') {
  const login = issue.user.login.toLowerCase();
  const members = fs.readdirSync('content/people').filter((f) => f.endsWith('.yaml'))
    .map((f) => yaml.load(fs.readFileSync(path.join('content/people', f), 'utf8')))
    .filter((d) => d.role !== 'alumni' && d.github && d.github.toLowerCase() === login);
  if (issue.author_association !== 'OWNER' && !members.length) {
    console.log(`${issue.user.login}: 구성원 명단에 없는 아이디라 관리자 확인을 기다립니다.`);
    out0('skipped', '1');
    process.exit(0);
  }
}
const body = (issue.body || '').replace(/\r\n/g, '\n');

// 양식 본문: "### 칸 이름\n\n값" 블록
const fields = {};
for (const part of body.split(/^### /m).slice(1)) {
  const nl = part.indexOf('\n');
  const key = part.slice(0, nl).trim();
  const val = part.slice(nl + 1).trim();
  fields[key] = val === '_No response_' ? '' : val;
}
const get = (prefix) => Object.entries(fields).find(([k]) => k.startsWith(prefix))?.[1] ?? '';

const out = (k, v) => process.env.GITHUB_OUTPUT && fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
const fail = (msg) => { console.error(msg); out('error', encodeURIComponent(msg)); process.exit(1); };

const date = get('날짜').trim();
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fail(`날짜 형식이 잘못되었습니다: "${date}" (예: 2027-03-02)`);
const titleKo = get('제목 (한국어)').trim();
const titleEn = get('제목 (영어').trim();
const kindMap = { 행사: 'event', 발표: 'talk', 수상: 'award', 논문: 'paper', 구성원: 'people', 연구실: 'lab' };
const kind = kindMap[get('종류').trim()] ?? 'lab';
const text = get('내용').trim();
const link = get('관련 링크').trim();
const addOnly = /\[x\]/i.test(get('기존 소식에 사진만 추가'));

// 사진 주소: GitHub에 올린 첨부 파일만 받습니다.
const photoField = get('사진');
const urls = [...new Set([...photoField.matchAll(/https:\/\/(?:github\.com\/user-attachments\/assets\/[\w-]+|(?:private-)?user-images\.githubusercontent\.com\/[^\s)"'>]+)/g)].map((m) => m[0]))];

const newsDir = 'content/news';
const imgDir = 'public/images/news';
fs.mkdirSync(imgDir, { recursive: true });

let file;
let data = {};
let content = '';
if (addOnly) {
  const matches = fs.readdirSync(newsDir).filter((f) => f.startsWith(date) && f.endsWith('.md'));
  if (matches.length !== 1) fail(`${date} 날짜의 기존 소식이 ${matches.length}건입니다. 날짜를 확인해 주세요.`);
  file = path.join(newsDir, matches[0]);
  const m = fs.readFileSync(file, 'utf8').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  data = yaml.load(m[1]);
  content = m[2];
  if (!urls.length) fail('추가할 사진이 없습니다.');
} else {
  if (!titleKo) fail('제목(한국어)이 비어 있습니다.');
  file = path.join(newsDir, `${date}-issue-${issue.number}.md`);
  data = { date, title_ko: titleKo, ...(titleEn && { title_en: titleEn }), kind, ...(link && { link }) };
  content = text ? text + '\n' : '';
}

const images = [...(data.images ?? [])];
let n = 0;
for (const u of urls) {
  n += 1;
  const res = await fetch(u, { redirect: 'follow' });
  if (!res.ok) fail(`사진을 받지 못했습니다 (${res.status}): ${u}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const name = `${date}-${issue.number}-${n}.jpg`;
  let q = 82;
  let jpg;
  do {
    jpg = await sharp(buf).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: q, mozjpeg: true }).toBuffer();
    q -= 12;
  } while (jpg.length > 900 * 1024 && q > 40);
  fs.writeFileSync(path.join(imgDir, name), jpg);
  images.push(`/images/news/${name}`);
}
if (images.length) data.images = images;

const fm = yaml.dump(data, { lineWidth: -1, quotingType: '"' }).trim();
fs.writeFileSync(file, `---\n${fm}\n---\n${content}`);
console.log(`${file}: 사진 ${n}장`);
out('file', file);
out('photos', String(n));
out('mode', addOnly ? 'add' : 'new');
