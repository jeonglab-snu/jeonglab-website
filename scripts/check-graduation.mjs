// 학위 취득 확인 (S-Space). 매월 GitHub Actions가 실행합니다.
//   node scripts/check-graduation.mjs
// 규칙
//   - 현재 박사과정·석사과정 구성원의 학위논문이 S-Space에 올라오면(지도교수 정대홍) 졸업으로 봅니다.
//   - 박사과정: 박사 학위논문이 있으면 동문(alumni_role: phd, outcome: graduated)으로 옮깁니다.
//     석사 학위논문만 있으면 학력(degrees)에만 더합니다 (석사 후 박사과정 진학).
//   - 석사과정: 석사 학위논문이 있으면 동문(alumni_role: ms)으로 옮깁니다.
//     박사과정으로 진학한 경우에는 role 을 phd 로 직접 고쳐 주세요.
//   - 이미 학력에 같은 논문 주소(url)가 있으면 건너뜁니다.
// 결과는 scripts/review/graduation.md 에 적고, 바뀐 사람 수를 GITHUB_OUTPUT(grads)에 남깁니다.
// S-Space에 접속하지 못하면 아무것도 바꾸지 않고 error=1 을 남깁니다 (실패로 끝내지 않음).
import fs from 'node:fs';
import path from 'node:path';
import { loadPeopleFiles, savePerson, sspaceTheses, letters } from './lib/people.mjs';

const out = (k, v) => process.env.GITHUB_OUTPUT && fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
const students = loadPeopleFiles().filter((p) => ['phd', 'ms'].includes(p.data.role));
const namesOf = (d) => [d.name_ko, d.name_en, ...(d.aliases ?? [])].filter(Boolean);

let theses;
try {
  theses = await sspaceTheses(students.flatMap((p) => namesOf(p.data)));
} catch (e) {
  console.error(`S-Space 조회 실패: ${e.message}`);
  out('grads', 0); out('error', 1);
  process.exit(0);
}

// 이미 학력에 S-Space 주소가 있는 재학생의 논문은 다시 찾아져야 합니다. 하나도 안 나오면 조회가 잘못된 것입니다.
const known = students.flatMap((p) => p.data.degrees ?? []).map((g) => g.url).filter((u) => u?.includes('s-space.snu.ac.kr'));
if (known.length && !known.some((u) => theses.some((t) => t.url === u))) {
  console.error(`S-Space 조회 실패: 이미 확인된 학위논문(${known.join(', ')})이 결과에 없습니다 (찾은 논문 ${theses.length}편).`);
  out('grads', 0); out('error', 1);
  process.exit(0);
}

const notes = [];
for (const p of students) {
  const d = p.data;
  const keys = new Set(namesOf(d).map(letters));
  const mine = theses.filter((t) => t.names.some((n) => keys.has(letters(n))));
  d.degrees ??= [];
  for (const t of mine.sort((a, b) => a.date.localeCompare(b.date))) {
    if (d.degrees.some((g) => g.url === t.url)) continue;
    d.degrees.push({ degree: t.kind === 'phd' ? 'Ph.D.' : 'M.S.', date: t.date, institution: 'Seoul National University', thesis: t.title, url: t.url });
    if (t.kind === d.role) {
      notes.push(`- ${d.name_ko}: ${t.kind === 'phd' ? '박사' : '석사'} 졸업 ${t.date} → 동문으로 옮김. ${t.url}` +
        (t.kind === 'ms' ? ' (박사과정 진학이면 role 을 phd 로 고쳐 주세요)' : ''));
      d.alumni_role = d.role;
      d.role = 'alumni';
      d.outcome = 'graduated';
      d.end = t.date;
      delete d.order;
    } else {
      notes.push(`- ${d.name_ko}: ${t.kind === 'phd' ? '박사' : '석사'} 학위논문 ${t.date} 을 학력에 더함. ${t.url}`);
    }
  }
  if (mine.length) savePerson(p.file, d);
}

const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(process.cwd(), 'scripts/review/graduation.md'),
  `# 학위 취득 확인 (${today})\n\nS-Space에서 지도교수가 정대홍인 학위논문 ${theses.length}편을 현재 박사·석사과정 ${students.length}명과 비교했습니다.\n\n` +
  (notes.length ? notes.join('\n') + '\n' : '바뀐 사람이 없습니다.\n'));
console.log(notes.join('\n') || '바뀐 사람 없음');
out('grads', notes.length); out('error', 0);
