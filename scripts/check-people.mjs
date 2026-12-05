// 구성원 목록 검사. 빌드 전에 실행됩니다.
// 규칙
//   1. 동문(role: alumni)은 있을 때의 역할 alumni_role 을 적습니다. 모르면 other (경고).
//   2. alumni_role·outcome·end 는 동문에게 씁니다. 다시 합류한 동문(예: 졸업 후 방문연구원)은
//      현재 역할(role)과 함께 이전 기록(alumni_role·outcome·end)을 그대로 둡니다. 이 경우 alumni_role 이 꼭 있어야 합니다.
//   3. 졸업(outcome: graduated)은 학력(degrees)에 학위가 있어야 합니다.
import { loadPeopleFiles } from './lib/people.mjs';
const errors = [], warnings = [];
for (const { id, data: d } of loadPeopleFiles()) {
  if (d.role === 'alumni') {
    if (!d.alumni_role) errors.push(`${id}: 동문은 alumni_role(phd, ms, postdoc, visiting, teacher, intern, staff, admin, undergrad, other)을 적어야 합니다.`);
    else if (d.alumni_role === 'other') warnings.push(`${id}: 연구실에서의 역할을 모릅니다 (alumni_role: other).`);
    if (d.outcome === 'graduated' && !(d.degrees ?? []).length) errors.push(`${id}: 졸업(outcome: graduated)인데 학력(degrees)이 없습니다.`);
  }
  // 박사 졸업생인데 석사 기록이 없으면 확인을 권합니다. 석사가 없거나 확인을 마쳤으면 degrees_checked: true.
  if (d.alumni_role === 'phd' && !d.degrees_checked && !(d.degrees ?? []).some((g) => /^M\./.test(g.degree ?? '')))
    warnings.push(`${id}: 박사 졸업생인데 석사 기록이 없습니다. 확인 후 degrees 에 넣거나 degrees_checked: true 를 적어 주세요.`);
  if (d.role !== 'alumni') {
    if (!d.alumni_role) for (const k of ['outcome', 'end']) if (d[k]) errors.push(`${id}: ${k} 는 동문 기록(alumni_role)과 함께만 씁니다.`);
    if (d.alumni_role && d.outcome === 'graduated' && !(d.degrees ?? []).length) errors.push(`${id}: 졸업(outcome: graduated)인데 학력(degrees)이 없습니다.`);
  }
}
for (const w of warnings) console.warn('경고  ' + w);
if (errors.length) { for (const e of errors) console.error('오류  ' + e); process.exit(1); }
console.log(`구성원 검사 통과 (경고 ${warnings.length}건).`);
