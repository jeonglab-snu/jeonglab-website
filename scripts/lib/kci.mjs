// KCI(한국학술지인용색인) OpenAPI 요청.
// 키는 GitHub 저장소 Secrets의 KCI_API_KEY 로 넣습니다. 저장소가 공개이므로 키를 파일·로그·이슈에 쓰지 않습니다.
// 시험용: KCI_XML_FILE=<저장한 응답 XML> 을 주면 인터넷 대신 그 파일을 읽습니다.
import fs from 'node:fs';

const BASE = 'https://open.kci.go.kr/po/openapi/openApiSearch.kci';

const unCdata = (s) => (s ?? '').replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1').trim();
const tag = (xml, name) => unCdata((xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`)) ?? [])[1]);
const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

// 응답 XML에서 논문 기록을 꺼냅니다.
export function parseKci(xml) {
  const records = [];
  for (const [, r] of xml.matchAll(/<record>([\s\S]*?)<\/record>/g)) {
    const titles = Object.fromEntries([...r.matchAll(/<article-title lang="(\w+)">([\s\S]*?)<\/article-title>/g)].map(([, l, t]) => [l, decode(unCdata(t))]));
    const authors = [...r.matchAll(/<author(?:\s+english="([^"]*)")?>([^<]*)<\/author>/g)].map(([, en, ko]) => {
      const m = decode(ko).match(/^([^(]*)(?:\((.*)\))?$/);
      return { name: m[1].trim(), affiliation: (m[2] ?? '').trim(), english: decode(en ?? '').trim() };
    });
    const cc = r.match(/<citation-count kci="(\d+)" wos="(\d+)">(\d+)</);
    const volume = tag(r, 'volume'), issue = tag(r, 'issue'), fpage = tag(r, 'fpage'), lpage = tag(r, 'lpage');
    records.push({
      id: (r.match(/article-id="([^"]+)"/) ?? [])[1],
      title: titles.original ?? titles.english ?? '',
      title_en: titles.english ?? titles.foreign ?? '',
      journal: decode(tag(r, 'journal-name')),
      year: Number(tag(r, 'pub-year')) || undefined,
      volume, issue, fpage, lpage,
      biblio: [volume && (issue ? `${volume}(${issue})` : volume), fpage && (lpage && lpage !== fpage ? `${fpage}–${lpage}` : fpage)].filter(Boolean).join(', '),
      doi: tag(r, 'doi').replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').toLowerCase(),
      authors,
      // kci: KCI 등재지에서의 피인용, wos: KCI가 함께 보여 주는 Web of Science 피인용
      citations_kci: cc ? Number(cc[1]) : undefined,
      citations_wos: cc ? Number(cc[2]) : undefined,
      url: decode(tag(r, 'url')),
    });
  }
  const total = Number(tag(xml, 'total'));
  return { total: Number.isFinite(total) ? total : undefined, records };
}

// 저자 이름으로 KCI 논문을 모두 받아옵니다(100편씩).
export async function kciArticlesByAuthor(author) {
  if (process.env.KCI_XML_FILE) return parseKci(fs.readFileSync(process.env.KCI_XML_FILE, 'utf8')).records;
  const key = process.env.KCI_API_KEY;
  if (!key) throw new Error('KCI_API_KEY 없음: 저장소 Settings → Secrets and variables → Actions 에 KCI_API_KEY 를 넣어 주세요');
  const all = [];
  for (let page = 1; page <= 20; page++) {
    const u = `${BASE}?apiCode=articleSearch&key=${encodeURIComponent(key)}&author=${encodeURIComponent(author)}&displayCount=100&page=${page}`;
    let xml;
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await fetch(u, { signal: AbortSignal.timeout(60000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        xml = await res.text();
        break;
      } catch (e) {
        // 주소에 키가 들어 있으므로 오류 메시지에 주소를 쓰지 않습니다.
        if (attempt >= 3) throw new Error(`KCI 접속 실패 (${e.cause?.code ?? e.message})`);
        await new Promise((r) => setTimeout(r, 3000 * 2 ** attempt));
      }
    }
    if (/<error|errMsg|resultMsg/i.test(xml) && !/<record>/.test(xml)) {
      throw new Error(`KCI 응답 오류: ${(tag(xml, 'errMsg') || tag(xml, 'resultMsg') || tag(xml, 'message') || 'unknown').slice(0, 200)}`);
    }
    const { total, records } = parseKci(xml);
    all.push(...records);
    if (!records.length || records.length < 100 || (total !== undefined && all.length >= total)) break;
  }
  return all;
}
