// "연구 그림 바꾸기" 이슈 양식의 주제 목록이 content/research 와 맞는지 검사합니다.
// 새 연구 주제를 추가하면 .github/ISSUE_TEMPLATE/research-figure.yml 의 options 에도 한 줄 넣어 주세요.
import fs from 'node:fs';
import yaml from 'js-yaml';

const form = yaml.load(fs.readFileSync('.github/ISSUE_TEMPLATE/research-figure.yml', 'utf8'));
const opts = form.body.find((b) => b.id === 'topic').attributes.options.map((o) => o.split('|')[0].trim());
const topics = fs.readdirSync('content/research').filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
const missing = topics.filter((t) => !opts.includes(t));
const extra = opts.filter((o) => !topics.includes(o));
if (missing.length || extra.length) {
  console.error('연구 그림 양식의 주제 목록을 고쳐 주세요 (.github/ISSUE_TEMPLATE/research-figure.yml)');
  if (missing.length) console.error('  양식에 없는 주제: ' + missing.join(', '));
  if (extra.length) console.error('  없어진 주제: ' + extra.join(', '));
  process.exit(1);
}
console.log(`연구 그림 양식: 주제 ${topics.length}개 일치`);
