// GitHub 이슈("연구 그림 바꾸기" 양식)로 연구 주제의 대표 그림을 바꿉니다.
// .github/workflows/research-figure-from-issue.yml 이 실행합니다.
// 바꾸는 파일: content/research/<주제>.md 의 image 한 줄, public/images/research/<주제>-custom.jpg
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import sharp from 'sharp';

const event = JSON.parse(fs.readFileSync(process.env.ISSUE_JSON || process.env.GITHUB_EVENT_PATH, 'utf8'));
const issue = event.issue;
const out = (k, v) => process.env.GITHUB_OUTPUT && fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
const fail = (msg) => { console.error(msg); out('error', encodeURIComponent(msg)); process.exit(1); };

// 바로 반영할 수 있는 사람: 저장소 주인, 또는 구성원 파일에 github 아이디가 적힌 현재 구성원(동문 제외).
if (event.action === 'opened') {
  const login = issue.user.login.toLowerCase();
  const members = fs.readdirSync('content/people').filter((f) => f.endsWith('.yaml'))
    .map((f) => yaml.load(fs.readFileSync(path.join('content/people', f), 'utf8')))
    .filter((d) => d.role !== 'alumni' && d.github && d.github.toLowerCase() === login);
  if (issue.author_association !== 'OWNER' && !members.length) {
    console.log(`${issue.user.login}: 구성원 명단에 없는 아이디라 관리자 확인을 기다립니다.`);
    out('skipped', '1');
    process.exit(0);
  }
}

const body = (issue.body || '').replace(/\r\n/g, '\n');
const fields = {};
for (const part of body.split(/^### /m).slice(1)) {
  const nl = part.indexOf('\n');
  const val = part.slice(nl + 1).trim();
  fields[part.slice(0, nl).trim()] = val === '_No response_' ? '' : val;
}
const get = (prefix) => Object.entries(fields).find(([k]) => k.startsWith(prefix))?.[1] ?? '';

const slug = get('연구 주제').split('|')[0].trim();
const mdPath = path.join('content/research', `${slug}.md`);
if (!/^[a-z0-9-]+$/.test(slug) || !fs.existsSync(mdPath)) fail(`연구 주제를 찾지 못했습니다: "${slug}"`);
const reset = /\[x\]/i.test(get('기본 그림으로 되돌리기'));
const alt = get('그림 설명').replace(/\s+/g, ' ').trim();

const md = fs.readFileSync(mdPath, 'utf8');
const m = md.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
if (!m) fail(`${mdPath} 형식을 읽지 못했습니다.`);
// 앞부분(front matter)에서 image / image_alt 줄만 바꾸고 나머지는 그대로 둡니다.
const setLine = (fm, key, value) => {
  const re = new RegExp(`^${key}:.*$`, 'm');
  if (value === undefined) return fm.replace(new RegExp(`^${key}:.*\\n?`, 'm'), '');
  const line = `${key}: ${JSON.stringify(value)}`;
  return re.test(fm) ? fm.replace(re, line) : `${fm}\n${line}`;
};
let fm = m[1];
const imgDir = 'public/images/research';
const custom = path.join(imgDir, `${slug}-custom.jpg`);

if (reset) {
  const svg = path.join(imgDir, `${slug}.svg`);
  if (!fs.existsSync(svg)) fail(`기본 그림(${svg})이 없습니다.`);
  fm = setLine(fm, 'image', `/images/research/${slug}.svg`);
  fm = setLine(fm, 'image_alt', undefined);
  if (fs.existsSync(custom)) fs.unlinkSync(custom);
} else {
  const urls = [...get('그림').matchAll(/https:\/\/(?:github\.com\/user-attachments\/assets\/[\w-]+|(?:private-)?user-images\.githubusercontent\.com\/[^\s)"'>]+)/g)].map((x) => x[0]);
  if (urls.length !== 1) fail(`그림은 한 장만 올려 주세요 (지금 ${urls.length}장).`);
  const res = await fetch(urls[0], { redirect: 'follow' });
  if (!res.ok) fail(`그림을 받지 못했습니다 (${res.status}).`);
  const buf = Buffer.from(await res.arrayBuffer());
  let q = 86;
  let jpg;
  do {
    jpg = await sharp(buf).rotate().flatten({ background: '#ffffff' })
      .resize({ width: 1600, height: 900, fit: 'contain', background: '#ffffff' })
      .jpeg({ quality: q, mozjpeg: true }).toBuffer();
    q -= 10;
  } while (jpg.length > 700 * 1024 && q > 50);
  fs.writeFileSync(custom, jpg);
  fm = setLine(fm, 'image', `/images/research/${slug}-custom.jpg`);
  fm = setLine(fm, 'image_alt', alt || undefined);
}
fm = fm.replace(/\n+$/, '');
yaml.load(fm); // 형식 확인
fs.writeFileSync(mdPath, `---\n${fm}\n---\n${m[2]}`);
console.log(`${mdPath}: ${reset ? '기본 그림으로 되돌림' : '새 그림'}`);
out('slug', slug);
out('mode', reset ? 'reset' : 'new');
