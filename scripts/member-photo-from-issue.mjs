// GitHub 이슈("내 사진 넣기" 양식)로 현재 구성원 카드의 사진을 넣거나 바꾸거나 지웁니다.
// .github/workflows/member-photo-from-issue.yml 이 실행합니다.
// 바꾸는 파일: content/people/<아이디>.yaml 의 photo 한 줄, public/images/people/<아이디>.jpg
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import sharp from 'sharp';

const event = JSON.parse(fs.readFileSync(process.env.ISSUE_JSON || process.env.GITHUB_EVENT_PATH, 'utf8'));
const issue = event.issue;
const out = (k, v) => process.env.GITHUB_OUTPUT && fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
const fail = (msg) => { console.error(msg); out('error', encodeURIComponent(msg)); process.exit(1); };

const body = (issue.body || '').replace(/\r\n/g, '\n');
const fields = {};
for (const part of body.split(/^### /m).slice(1)) {
  const nl = part.indexOf('\n');
  const val = part.slice(nl + 1).trim();
  fields[part.slice(0, nl).trim()] = val === '_No response_' ? '' : val;
}
const get = (prefix) => Object.entries(fields).find(([k]) => k.startsWith(prefix))?.[1] ?? '';

// 현재 구성원(동문·교수 제외)에서 이름으로 찾습니다.
const norm = (s) => String(s ?? '').replace(/\s+/g, '').toLowerCase();
const name = get('이름');
const dir = 'content/people';
const matches = fs.readdirSync(dir).filter((f) => f.endsWith('.yaml')).map((f) => {
  const file = path.join(dir, f);
  return { slug: f.slice(0, -5), file, text: fs.readFileSync(file, 'utf8') };
}).map((p) => ({ ...p, d: yaml.load(p.text) }))
  .filter((p) => p.d.role !== 'alumni' && p.d.role !== 'professor')
  .filter((p) => [p.d.name_ko, p.d.name_en].some((n) => n && norm(n) === norm(name)));
if (matches.length !== 1) fail(matches.length ? `"${name}" 이름의 구성원이 여러 명입니다. 관리자에게 알려 주세요.` : `현재 구성원 중에 "${name}" 이름을 찾지 못했습니다. 구성원 페이지의 한글 이름 그대로 적어 주세요.`);
const p = matches[0];

// 바로 반영: 저장소 주인, 또는 구성원 파일의 github 아이디가 이슈 작성자와 같은 본인.
// 그 밖에는 관리자가 "게시" 라벨을 붙였을 때만 반영합니다.
if (event.action === 'opened') {
  const self = p.d.github && p.d.github.toLowerCase() === issue.user.login.toLowerCase();
  if (issue.author_association !== 'OWNER' && !self) {
    console.log(`${issue.user.login}: ${p.slug} 본인 아이디가 아니라 관리자 확인을 기다립니다.`);
    out('skipped', '1');
    process.exit(0);
  }
}

const remove = /\[x\]/i.test(get('사진 지우기'));
const rel = `/images/people/${p.slug}.jpg`;
const img = path.join('public', rel);
let text = p.text;
if (remove) {
  text = text.replace(/^photo:.*\n?/m, '');
  if (fs.existsSync(img)) fs.unlinkSync(img);
} else {
  const urls = [...get('사진').matchAll(/https:\/\/(?:github\.com\/user-attachments\/assets\/[\w-]+|(?:private-)?user-images\.githubusercontent\.com\/[^\s)"'>]+)/g)].map((x) => x[0]);
  if (urls.length !== 1) fail(`사진은 한 장만 올려 주세요 (지금 ${urls.length}장).`);
  const res = await fetch(urls[0], { redirect: 'follow' });
  if (!res.ok) fail(`사진을 받지 못했습니다 (${res.status}).`);
  const buf = Buffer.from(await res.arrayBuffer());
  let jpg;
  try {
    // 세로 4:5, 600x750. 사진 정보(EXIF·위치)는 지웁니다.
    jpg = await sharp(buf).rotate().flatten({ background: '#ffffff' })
      .resize({ width: 600, height: 750, fit: 'cover', position: sharp.strategy.attention })
      .jpeg({ quality: 84, mozjpeg: true }).toBuffer();
  } catch { fail('사진 파일을 읽지 못했습니다. JPG 또는 PNG로 올려 주세요.'); }
  fs.writeFileSync(img, jpg);
  const line = `photo: ${JSON.stringify(rel)}`;
  text = /^photo:.*$/m.test(text) ? text.replace(/^photo:.*$/m, line) : text.replace(/^(role:.*)$/m, `$1\n${line}`);
}
yaml.load(text); // 형식 확인
fs.writeFileSync(p.file, text);
console.log(`${p.file}: ${remove ? '사진 지움' : '새 사진'}`);
out('slug', p.slug);
out('mode', remove ? 'remove' : 'new');
