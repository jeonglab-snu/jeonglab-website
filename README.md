# Jeong Lab website

서울대학교 정대홍 연구실(라만 분광 · 과학교육) 홈페이지입니다. 연구실의 공개 지식(구성원, 논문, 연구 주제, 소식, 노트)을 이 저장소의 텍스트 파일로 관리하고, [Astro](https://astro.build)가 이 파일들로 정적 사이트를 만들어 GitHub Pages에 배포합니다.

- 사이트: https://jeonglab.snu.ac.kr (도메인 전환 전에는 GitHub Pages 기본 주소)
- 내용을 고치는 법: [CONTRIBUTING.md](CONTRIBUTING.md)

## 폴더 구조

```
content/            ← 구성원이 고치는 곳
  people/           1인 1파일 (YAML)
  publications/     논문 1편 1파일 (YAML)
  research/         연구 주제 1개 1파일 (Markdown)
  news/             소식 1건 1파일 (Markdown)
  notes/            지식 노트 (Markdown)
  tools/            시뮬레이션·소프트웨어 소개 (YAML)
  site/             연락처·홈 문구(site.yaml), 모집 안내(join.md), 특허·저서 목록
public/images/      사진·그림 (1MB 이하)
templates/          새 파일을 만들 때 복사해 쓰는 양식
src/                사이트 코드 (관리자만)
scripts/            보조 스크립트, review/ 에 검토 대기 자료
```

각 폴더 파일의 형식은 `src/content.config.ts`에 정의되어 있습니다. 필수 항목이 빠지거나 형식이 틀리면 빌드가 실패하고, Pull Request의 자동 검사에서 어떤 파일의 어떤 항목이 문제인지 알려 줍니다.

## 로컬에서 미리보기

Node.js 22.23 이상이 필요합니다.

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # dist/ 에 사이트 생성
```

## 배포

`main` 브랜치에 변경이 합쳐지면 `.github/workflows/deploy.yml`이 사이트를 빌드해 GitHub Pages에 올립니다.

처음 한 번은 저장소 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 바꿔야 합니다.

### jeonglab.snu.ac.kr 도메인 연결

1. GitHub 계정 **Settings → Pages → Verified domains**에 `jeonglab.snu.ac.kr`을 추가하고, 안내되는 TXT 레코드를 받아 둡니다.
2. 서울대학교 DNS 담당 부서에 요청합니다: `jeonglab.snu.ac.kr`의 CNAME을 `jeonglab-snu.github.io`로 변경, 위 TXT 레코드 추가.
3. DNS가 반영되면 저장소 **Settings → Pages → Custom domain**에 `jeonglab.snu.ac.kr`을 입력하고, 인증서 발급 후 **Enforce HTTPS**를 켭니다.

기존 Google Sites 주소(`/members`, `/professor`, `/publication/...`)는 `astro.config.mjs`의 `redirects`로 새 주소에 연결됩니다.

## 데이터 출처 (2026-12 이전)

초기 내용은 기존 Google Sites 홈페이지(2026-12-03 확인)에서 옮겼습니다. 논문의 DOI·저자는 OpenAlex(저자 ID A5006933139)와 KCI 기록을 대조해 채웠고, 대조되지 않은 42편은 DOI 없이 기존 표기를 유지했습니다. 특허·저서 목록은 연구자 학술 포트폴리오(2026-12-02 확인)에서 가져왔습니다.

'논문' 탭의 **서지 분석**은 `content/publications/`의 목록만으로 빌드할 때 계산됩니다. 피인용 수(`citations`)는 OpenAlex·KCI 스냅샷(2026-12-02) 값이며, `node scripts/update-citations.mjs`를 실행하면 DOI가 있는 논문의 OpenAlex 피인용 수를 새로 받아옵니다.

'합류' 페이지는 지금 숨겨져 있습니다. `content/site/site.yaml`의 `show_join`을 `true`로 바꾸면 메뉴와 페이지가 다시 나타납니다.

`scripts/review/openalex-candidates.yaml`에는 OpenAlex에 정대홍 교수로 연결되었지만 기존 목록에 없던 논문 후보가 있었습니다. 그중 본인 논문으로 확인된 것은 2026-12-03에 목록에 옮겼고, 동명이인으로 의심되는 2편만 남아 있습니다. 확인되면 `content/publications/`로 옮겨 주세요.
