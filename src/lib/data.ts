import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const read = (p: string) => yaml.load(fs.readFileSync(path.join(process.cwd(), 'content/site', p), 'utf8')) as any;

export const site = read('site.yaml') as {
  name_ko: string; name_en: string; full_name_ko: string; full_name_en: string;
  tagline_ko: string; tagline_en: string; intro_ko: string; intro_en: string;
  address_ko: string; address_en: string; email: string; phone_office: string; phone_lab: string; github: string;
  show_join?: boolean;
  scholar?: { url?: string; h_index?: number | null; i10_index?: number | null; citations?: number | null; as_of?: string | null };
};
export const patents = read('patents.yaml') as { as_of: string; items: any[] };
export const books = read('books.yaml') as { as_of: string; korean: any[]; chapters: any[] };

// 학술지 지표(content/site/journals.yaml). 대표 논문 목록에서만 보여 줍니다.
// 공식 JCR IF(jif)를 직접 적어 두었으면 그 값을, 없으면 OpenAlex 2년 평균 피인용(if_estimate, 근사치)을 씁니다.
const normVenue = (s: string) => (s ?? '').toLowerCase().replace(/[^0-9a-z가-힣]/g, '');
const journalByVenue = new Map<string, any>();
for (const j of (read('journals.yaml')?.journals ?? []) as any[]) for (const v of j.venues ?? []) journalByVenue.set(normVenue(v), j);
export function journalIF(venue: string): { value: number; official: boolean; year?: number } | null {
  const j = journalByVenue.get(normVenue(venue));
  if (!j) return null;
  if (typeof j.jif === 'number') return { value: j.jif, official: true, year: j.jif_year ?? undefined };
  if (typeof j.if_estimate === 'number') return { value: j.if_estimate, official: false };
  return null;
}

export const areaLabel = {
  raman: { ko: '라만 분광·나노소재', en: 'Raman spectroscopy & nanomaterials' },
  education: { ko: '과학교육·화학 실험', en: 'Science education & chemistry labs' },
} as const;

export const roleLabel: Record<string, { ko: string; en: string }> = {
  professor: { ko: '책임교수', en: 'Principal Investigator' },
  postdoc: { ko: '박사후연구원', en: 'Postdoctoral researchers' },
  phd: { ko: '박사과정', en: 'Ph.D. students' },
  ms: { ko: '석사과정', en: 'M.S. students' },
  staff: { ko: '연구원', en: 'Staff' },
  admin: { ko: '행정', en: 'Administration' },
  visiting: { ko: '방문연구원', en: 'Visiting researchers' },
  teacher: { ko: '파견교사', en: 'Seconded teachers' },
  intern: { ko: '인턴', en: 'Interns' },
  undergrad: { ko: '학부연구생', en: 'Undergraduate researchers' },
  alumni: { ko: '동문', en: 'Alumni' },
};

// 배지에 쓰는 짧은 역할 이름
export const roleShort: Record<string, { ko: string; en: string }> = {
  professor: { ko: '교수', en: 'PI' },
  postdoc: { ko: '박사후연구원', en: 'Postdoc' },
  phd: { ko: '박사과정', en: 'Ph.D.' },
  ms: { ko: '석사과정', en: 'M.S.' },
  visiting: { ko: '방문연구원', en: 'Visiting' },
  teacher: { ko: '파견교사', en: 'Seconded teacher' },
  intern: { ko: '인턴', en: 'Intern' },
  staff: { ko: '연구원', en: 'Staff' },
  admin: { ko: '행정', en: 'Admin' },
  undergrad: { ko: '학부연구생', en: 'Undergrad' },
  other: { ko: '기타', en: 'Other' },
};

export const ym = (s?: string) => (s ? s.replace('-', '.') : '');
export const fmtDate = (d: Date) => `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;

// 연구 실적 포트폴리오 (Daehong 2026-12-10): 박사과정·박사 졸업생 전원 + portfolio: true 인 사람.
// 누구나 열람 가능, 검색엔진 비노출(noindex). 페이지는 jeonglab-portfolios 저장소에서 만들어짐.
export const PORTFOLIO_BASE = 'https://jeonglab-portfolios.jeonglab-snu.workers.dev';
export function portfolioUrl(p: { id: string; data: { role?: string; alumni_role?: string; portfolio?: boolean } }): string | null {
  const d = p.data;
  if (d.role === 'professor') return null;
  return d.portfolio || d.role === 'phd' || d.alumni_role === 'phd' ? `${PORTFOLIO_BASE}/${p.id}/` : null;
}
