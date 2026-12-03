// OpenAlex 요청. 2026년부터 API 키가 있어야 넉넉히 쓸 수 있습니다(무료).
// 키는 GitHub 저장소 Secrets의 OPENALEX_API_KEY 로 넣습니다. 없으면 키 없이 요청합니다(하루 한도가 작음).
// 초당 한도 초과(429)는 잠시 기다렸다 다시 시도하고, 하루 한도 초과는 바로 실패합니다.
export async function openalex(url) {
  const key = process.env.OPENALEX_API_KEY;
  const u = key ? `${url}${url.includes('?') ? '&' : '?'}api_key=${encodeURIComponent(key)}` : url;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(u);
    if (res.ok) return res.json();
    const body = await res.text().catch(() => '');
    if (res.status === 429 && !body.includes('daily_budget') && attempt < 4) {
      await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt));
      continue;
    }
    const hint = res.status === 429 ? (key ? ' (하루 한도 초과)' : ' (API 키 없음: 저장소 Secrets에 OPENALEX_API_KEY 를 넣어 주세요)') : '';
    throw new Error(`OpenAlex ${res.status}${hint}`);
  }
}
