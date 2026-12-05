// 공동연구 소주제 정렬 규칙 (정대홍 교수님, 2026-12-05): 최근 활동순.
// 각 소주제의 가장 최근 논문 연도가 늦은 것이 위로 가고,
// 같으면 논문이 많은 쪽, 그래도 같으면 collab-groups.json 에 적힌 순서를 따릅니다.
// pubs: [{ year, collab }]
export function collabOrder(keys, pubs) {
  const stat = Object.fromEntries(keys.map((k, i) => [k, { k, i, last: -Infinity, n: 0 }]));
  for (const p of pubs) {
    const s = stat[p.collab];
    if (!s) continue;
    s.n += 1;
    s.last = Math.max(s.last, Number(p.year) || -Infinity);
  }
  return Object.values(stat)
    .sort((a, b) => b.last - a.last || b.n - a.n || a.i - b.i)
    .map((s) => s.k);
}
