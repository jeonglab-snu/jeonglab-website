import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const yearMonth = z.string().regex(/^\d{4}(-\d{2})?$/, 'YYYY 또는 YYYY-MM 형식이어야 합니다');
const link = z.object({ label: z.string(), url: z.string().url() });
const area = z.enum(['raman', 'education']);

const people = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './content/people' }),
  schema: z.object({
    name_ko: z.string(),
    name_en: z.string().optional(),
    aliases: z.array(z.string()).default([]),
    // 현재 역할. 연구실을 떠난 사람은 alumni 로 두고, 있을 때의 역할은 alumni_role 에 적습니다.
    role: z.enum(['professor', 'postdoc', 'phd', 'ms', 'visiting', 'teacher', 'intern', 'staff', 'admin', 'undergrad', 'alumni']),
    alumni_role: z.enum(['phd', 'ms', 'postdoc', 'visiting', 'teacher', 'intern', 'staff', 'admin', 'undergrad', 'other']).optional(),
    // graduated: 학위 취득(S-Space 학위논문 확인), completed: 수료, left: 학위 없이 떠남
    outcome: z.enum(['graduated', 'completed', 'left']).optional(),
    position_ko: z.string().optional(),
    position_en: z.string().optional(),
    start: yearMonth.optional(),
    end: yearMonth.optional(),
    email: z.string().email().optional(),
    email_alt: z.string().email().optional(),
    github: z.string().optional(),
    portfolio: z.boolean().optional(), // 박사과정·박사 졸업생 외에 포트폴리오 링크를 줄 때
    degrees_checked: z.boolean().optional(),
    phone_office: z.string().optional(),
    phone_lab: z.string().optional(),
    photo: z.string().optional(),
    orcid: z.string().optional(),
    links: z.array(link).default([]),
    interests_ko: z.array(z.string()).default([]),
    interests_en: z.array(z.string()).default([]),
    degrees: z.array(z.object({
      degree: z.string(),
      date: yearMonth,
      institution: z.string().optional(),
      thesis: z.string().optional(),
      url: z.string().url().optional(), // S-Space 학위논문 주소
    })).default([]),
    // 학위논문 외의 연구 결과물 (예: 파견교사의 개인 연구 보고서, 교수·학습 자료)
    works: z.array(z.object({ title: z.string(), type: z.string().optional(), url: z.string().url().optional() })).default([]),
    career: z.array(z.object({ period: z.string(), title: z.string() })).default([]),
    now: z.string().optional(),
    order: z.number().default(99),
  }),
});

const publications = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './content/publications' }),
  schema: z.object({
    title: z.string(),
    year: z.number().int().min(1980).max(2100),
    venue: z.string(),
    biblio: z.string().optional(),
    authors: z.string().optional(),
    doi: z.string().regex(/^10\.\S+\/\S+$/, 'DOI는 10.xxxx/... 형식이어야 합니다').optional(),
    url: z.string().url().optional(),
    area,
    topics: z.array(reference('research')).default([]),
    // '라만·플라즈모닉 분광 공동연구' 페이지 안에서 논문을 나누어 보여 줄 분야
    collab: z.enum(['carbon', 'energy', 'porphyrin', 'nanobio', 'plasmonic']).optional(),
    lab_authors: z.array(reference('people')).default([]),
    selected: z.boolean().default(false),
    source: z.string().optional(),
    // 피인용 수. scripts/update-citations.mjs 가 OpenAlex에서 갱신합니다.
    authors_pending: z.boolean().default(false),
    citations: z.number().int().min(0).optional(),
    citations_source: z.enum(['openalex', 'kci', 'scholar', 'manual']).optional(),
    citations_checked: z.string().optional(),
  }),
});

const research = defineCollection({
  loader: glob({ pattern: '*.md', base: './content/research' }),
  schema: z.object({
    title_ko: z.string(),
    title_en: z.string().optional(),
    area,
    order: z.number().default(99),
    summary_ko: z.string(),
    summary_en: z.string().optional(),
    image: z.string().optional(),
    image_alt: z.string().optional(),
  }),
});

const news = defineCollection({
  loader: glob({ pattern: '*.md', base: './content/news' }),
  schema: z.object({
    date: z.coerce.date(),
    title_ko: z.string(),
    title_en: z.string().optional(),
    kind: z.enum(['paper', 'award', 'talk', 'event', 'people', 'lab']).default('lab'),
    link: z.string().url().optional(),
    image: z.string().optional(),
    images: z.array(z.string()).default([]),
    people: z.array(reference('people')).default([]),
  }),
});

const notes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content/notes' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    author: reference('people'),
    category: z.enum(['research', 'protocol', 'education', 'essay', 'lab']),
    tags: z.array(z.string()).default([]),
    summary: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

const tools = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './content/tools' }),
  schema: z.object({
    title_ko: z.string(),
    title_en: z.string().optional(),
    area,
    summary_ko: z.string(),
    summary_en: z.string().optional(),
    links: z.array(link).default([]),
    image: z.string().optional(),
    order: z.number().default(99),
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: '*.md', base: './content/site' }),
  schema: z.object({ title_ko: z.string(), title_en: z.string().optional() }),
});

export const collections = { people, publications, research, news, notes, tools, pages };
