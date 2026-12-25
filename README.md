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

`scripts/review/openalex-candidates.yaml`에는 OpenAlex에 정대홍 교수로 연결되었지만 기존 목록에 없던 논문 후보가 있었습니다. 그중 본인 논문으로 확인된 것은 2026-12-03에 목록에 옮겼고, 동명이인으로 확인되어 제외한 논문은 이 파일에 기록해 두었습니다.

## 매월 자동 점검

매월 1일 오전 9시(한국 시간)에 GitHub Actions의 `Monthly paper update`가 실행됩니다.

1. `scripts/update-citations.mjs`: 목록에 있는 논문의 OpenAlex 피인용 수를 새로 받아옵니다.
2. `scripts/update-kci.mjs`: KCI OpenAPI(저장소 Secrets의 `KCI_API_KEY`)로 KCI에 '정대홍' 저자로 있는 논문을 모두 받아, 사이트 목록과 맞는 논문의 KCI 피인용 수(KCI 등재지 안의 피인용)를 갱신하고, DOI·주소가 없는 논문에는 KCI 서지 주소를 채웁니다. 사이트에 없는 KCI 논문은 `scripts/review/kci-candidates.yaml`에 적고 이슈를 엽니다(사이트에는 넣지 않음). 동명이인 논문은 `scripts/review/kci-excluded.yaml`에 적어 두면 다시 후보에 오르지 않습니다. 피인용 수는 OpenAlex 값과 KCI 값 중 큰 쪽을 씁니다(두 스크립트 모두 상대 값보다 클 때만 바꿈).
3. `scripts/find-new-papers.mjs`: OpenAlex에서 사이트에 없는 새 논문을 찾아 `scripts/review/new-candidates.yaml`에 적고, 후보가 있으면 GitHub 이슈를 엽니다. 사이트에는 자동으로 넣지 않습니다.
4. `scripts/check-graduation.mjs`: 현재 박사·석사과정 구성원의 학위논문이 S-Space(지도교수 정대홍)에 올라왔는지 확인합니다. 있으면 동문으로 옮기고(`role: alumni`, `alumni_role`, `outcome: graduated`, `end`, 학력에 논문 주소) 이슈로 알립니다. 석사 후 박사과정에 진학했다면 `role: phd`로 직접 고쳐 주세요. GitHub 서버에서는 S-Space에 접속되지 않아, 이 단계만 연구실 Mac(항상 켜 둔 self-hosted runner, 라벨 `self-hosted, macOS`)에서 따로 돌립니다(2026-12-04 시험 통과). Mac이 꺼져 있거나 S-Space에 접속하지 못하면 아무것도 바꾸지 않고, 같은 날 Claude 예약 작업이 브라우저로 대신 확인합니다.
5. 같은 날 오전 Claude 예약 작업이 후보를 검토해 확실한 논문은 추가하고, 동명이인이 의심되는 논문은 확인을 요청합니다. Google Scholar 숫자(`content/site/site.yaml`의 `scholar:`)도 이때 Chrome 확장으로 다시 읽습니다. 컴퓨터가 꺼져 있으면 Scholar 갱신만 건너뜁니다.
   - **KCI 규칙 (정대홍 교수 결정 2026-12-07, 예약 작업 지침보다 우선, 연구자 포트폴리오 절과는 무관)**: 논문 목록의 KCI는 2단계 Actions가 OpenAPI로 처리합니다. 이 예약 작업은 KCI 사이트를 브라우저로 확인하지 않습니다(예약 작업 지침 4번의 브라우저 확인·피인용 갱신 문장도 건너뜀). 'KCI 신규 논문 후보' 이슈가 있을 때만 `scripts/review/kci-candidates.yaml`을 검토해 확실한 논문은 추가하고, 아닌 논문은 `scripts/review/kci-excluded.yaml`에 적고, 동명이인이 의심되면 정대홍 교수에게 묻습니다. 'KCI 조회 실패' 이슈가 있으면 원인(대개 KCI_API_KEY)을 보고에만 적습니다.
   - 사이트 주소는 https://jeonglab.snu.ac.kr 입니다(보고에 예전 github.io 주소를 쓰지 않음).

국내 논문: DOI가 있는 국내 학술지(현장과학교육, 한국과학교육학회지, 대한화학회지 등)는 OpenAlex로 1·2단계에서 함께 처리됩니다. DOI가 없는 KCI 전용 논문과 KCI 피인용 수는 2단계(KCI OpenAPI)가 처리합니다. KCI 키가 없거나 KCI 접속이 실패하면 이슈로 알립니다. 브라우저로 KCI를 확인하지 않습니다. (KCI 상세검색에서 저자 `AU:정대홍`, 최신순. 송대빈·임기현 공저의 농업기계 논문, 식품영양 논문은 동명이인입니다.)

OpenAlex는 2026년부터 API 키가 있어야 넉넉히 쓸 수 있습니다. openalex.org 에서 무료 키를 받아 저장소 Settings → Secrets and variables → Actions 에 `OPENALEX_API_KEY`로 넣어 두세요. 키가 없거나 OpenAlex가 실패해도 다른 단계는 계속 진행하고 이슈로 알립니다.

Actions 탭에서 `Monthly paper update`를 골라 **Run workflow**를 누르면 언제든 바로 실행할 수 있습니다.

## 논문 목록 규칙 (자동 검사)

`npm run check`(빌드·배포 때 자동 실행)가 아래를 검사하고, 어기면 배포가 멈춥니다.

1. 저자(`authors`)는 꼭 적습니다. 정말 찾을 수 없을 때만 `authors_pending: true`를 적습니다(경고로 표시).
2. 같은 논문은 한 번만 둡니다. DOI, 같은 해의 같은 제목, 또는 연도·권·시작 쪽이 같으면 중복입니다. 국문 논문은 한글 기록 하나만 두고, 영문 기록의 DOI·피인용은 그 항목에 합칩니다.
3. 저자 목록에 있는 연구실 구성원은 `lab_authors`에 모두 들어가야 합니다. 이름은 영문, 별칭(`aliases`), 성-이름 순서, 한글 이름으로 맞춥니다. `npm run check:fix`가 자동으로 채웁니다.

## 구성원 규칙 (자동 검사)

- 현재 역할(`role`): `professor`, `postdoc`, `phd`, `ms`, `visiting`(방문연구원), `teacher`(파견교사), `intern`, `staff`, `admin`(행정), `undergrad`. 떠난 사람은 `alumni`.
- 동문은 있을 때의 역할 `alumni_role`(`phd`, `ms`, `postdoc`, `visiting`, `teacher`, `intern`, `staff`, `undergrad`, `other`)을 꼭 적습니다. 구성원 페이지의 "동문 (Alumni)"은 이 값으로 섹션이 나뉩니다.
- `outcome`: `graduated`(학위 취득, S-Space 학위논문으로 확인), `completed`(수료), `left`(학위 없이 떠남). 졸업이면 학력(`degrees`)에 학위가 있어야 합니다.
- `alumni_role`·`outcome`·`end`는 동문 기록입니다. 졸업 후 다시 합류한 사람(예: 백종호, 2026 방문연구원)은 `role`을 현재 역할로 바꾸고 동문 기록은 그대로 둡니다. 그러면 현재 구성원과 동문 표에 모두 나옵니다. `node scripts/check-people.mjs`가 빌드 전에 검사합니다.

## 구성원 페이지 표시 규칙 (2026-12 정대홍 교수 결정)

- 구성원 명단은 정대홍 교수가 확인한 것입니다. 새 사람이나 역할을 알 수 없는 사람은 목록으로 정리해 정대홍 교수에게 묻고, 추측해서 넣지 않습니다. (S-Space에만 있는 지도 학생 9명은 일부러 넣지 않았습니다.)
- 현재 구성원 카드에는 역할 배지와 성(姓) 글자 아이콘을 넣지 않습니다. 사진이 있을 때만 사진을 보여 줍니다. 역할 배지는 동문 표의 "상태" 칸에만 씁니다.
- 동문은 "동문 (Alumni)"으로 부르고 `alumni_role`별 표로 나눕니다. 모든 표는 열 너비를 같게 맞춥니다.
- 학력에는 이 연구실(정대홍 교수 지도)에서 받은 학위만 적습니다. 다른 연구실·학교 석사나 석박사 통합과정이면 석사를 적지 않고 `degrees_checked: true`로 확인했다고 표시합니다(검사 경고가 사라짐).
- 학위논문 찾는 순서 (정대홍 교수 결정, 2026-12-05): ① S-Space(지도교수 정대홍 확인) → ② 서울대 중앙도서관 학위논문 검색(Primo, 브라우저로: `https://snu-primo.hosted.exlibrisgroup.com/primo-explore/search?query=any,contains,<이름 또는 제목>&vid=82SNU`, 결과의 "학위논문" 항목) → ③ RISS. 도서관 검색은 2026-12-05 임민아 석사논문으로 시험해 찾을 수 있음을 확인했습니다. 셋 다 없으면 추측하지 않고 교수님께 묻습니다.
- 졸업(학위 취득)은 S-Space 학위논문(지도교수 정대홍)으로 확인하고 학력에 논문 제목과 주소를 넣습니다. S-Space에 없으면 RISS에서 찾아 dCollection 주소를 씁니다.
- 대표 연구 칸
  - 파견교사: 서울대 과학교육연구소(serc.snu.ac.kr) 과학교육연구 DB > 우수교사위탁연수개발자료의 **개인 연구 보고서 제목만** 적고, 파견 연도를 함께 적습니다.
  - 박사후연구원·방문연구원: 그 시기에 정대홍 교수와 함께 낸 논문 **1편만** 적습니다.
  - 찾지 못하면 비워 두고, 페이지에는 "N.A."로 나옵니다. 연락처가 없을 때도 "N.A."입니다.
- 교수 페이지: 사이트의 기존 내용이 CV보다 정확합니다. 경력은 CV로 보충하되 학회·학술지 이름은 확인합니다(한국현장과학교육학회, 현장과학교육). 학과장 경력은 서울대 겸무·보직 기록을 기준으로 하고, 전공주임·겸무 등 다른 보직은 넣지 않습니다.

## 소식 자동 게시 (이슈 양식)

- 재학생은 [소식 올리기 양식](https://github.com/jeonglab-snu/jeonglab-website/issues/new?template=news.yml)으로 소식과 사진을 올립니다. 자세한 안내는 CONTRIBUTING.md 맨 위에 있습니다.
- `.github/workflows/news-from-issue.yml` 과 `scripts/news-from-issue.mjs` 가 이슈를 `content/news/<날짜>-issue-<번호>.md` 와 `public/images/news/` 사진(최대 1600px, 1MB 미만)으로 바꿔 main에 올리고, 배포는 자동으로 이어집니다.
- 바로 게시되는 사람: 저장소 주인, 그리고 구성원 파일에 `github:` 아이디가 적힌 현재 구성원(동문 제외). 졸업해서 `role: alumni` 가 되면 자동으로 권한이 없어집니다.
- 그 밖의 사람이 올린 이슈는 관리자가 이슈에 `게시` 라벨을 붙이면 게시됩니다.
- 이 경로는 소식 폴더와 소식 사진 폴더만 바꿉니다. 학생을 저장소 협업자(collaborator)로 초대할 필요가 없습니다.
- 옛 Google Sites 사진과 소식의 대응표: `scripts/review/old-site-photos.txt`.

## 연구실 Mac 러너 (self-hosted runner)

- 매월 점검의 졸업 확인 작업(`monthly.yml`의 `graduation`)만 이 Mac에서 돌립니다. 다른 작업은 GitHub 서버에서 돕니다.
- 공개 저장소라서, 외부인이 보낸 Pull Request의 워크플로가 이 Mac에서 돌지 않도록 Settings → Actions → General → "Approval for running fork pull request workflows from contributors"를 **Require approval for all external contributors**로 두세요. 학생 소식은 이슈 양식으로 올리므로 영향이 없습니다.
- 러너 상태: Settings → Actions → Runners 에서 Idle(초록)이면 정상입니다.

## 대표 논문 규칙 (정대홍 교수 결정, 2026-12-05)

- 대표 논문(`selected: true`)은 **10편**입니다. Claude가 아래 규칙으로 고른 뒤 **정대홍 교수가 확인하면** 반영합니다.
- 대상: **정대홍 교수가 교신저자이고 연구실 학생(재학생·동문)이 제1저자인 논문만.** 공동연구 논문(연구 주제 `raman-collab`)은 제외합니다. 교신저자는 OpenAlex 교신저자 표시로 확인하고, 표시가 없으면(주로 국내 학술지) 마지막 저자인 경우를 "교신 추정"으로 봅니다.
- 고르는 순서(앞에서 이미 뽑힌 논문은 건너뛰고 다음 논문을 뽑음; 2026-12-05 수정):
  1. 과학 연구(`area: raman`) 피인용 상위 3편
  2. 학술지 지표 상위 2편 (같으면 피인용 많은 쪽)
  3. 과학교육 연구(`area: education`) 피인용 상위 2편
  4. 과학 연구 중 최근 2편
  5. 과학교육 연구 중 최근 1편
- 학술지 지표: `content/site/journals.yaml`의 `if_estimate`(OpenAlex 2년 평균 피인용, 공식 JCR IF의 근사치)를 씁니다. 사이트에는 표시하지 않습니다.
- 표시 순서: 최근 연도가 위로 옵니다.

## 학술지 지표 표 (내부용, 2026-12-05)

- `content/site/journals.yaml`: 논문 목록의 학술지마다 한 줄. 사이트에는 표시하지 않습니다.
- 매월 `Monthly paper update`가 `scripts/update-journals.mjs`로 최신 값을 채웁니다.
  - `if_estimate`: OpenAlex 2년 평균 피인용(공식 JCR IF의 근사치). 값이 없으면 null(N.A.), 주로 국내 학술지입니다.
  - `sjr`, `sjr_quartile`: SCImago. 현재 SCImago가 자동 내려받기를 막아(403) 비어 있습니다. 받아지면 자동으로 채웁니다.
  - `jif`, `jif_year`, `note`: 직접 적는 칸(예: 도서관에서 확인한 공식 JCR IF). 스크립트가 바꾸지 않습니다.
- 같은 작업에서 `scripts/suggest-selected.mjs`가 대표 논문 규칙으로 10편을 다시 계산해 `scripts/review/selected-suggestion.md`에 적습니다. 현재 대표 논문과 다르면 검토 이슈를 열고, 사이트는 바꾸지 않습니다.

## 연구자 포트폴리오 (숨김 페이지, 2026-12-05)

- 정대홍 교수가 조사한 연구자 18명(정대홍 교수 본인 포함, 2026-12-16)의 학술 실적 페이지입니다. `public/r/` 아래 폴더 하나에 정적 파일 그대로 들어 있고, 메뉴·사이트맵에 없으며 모든 HTML에 `noindex,nofollow`가 있어 검색엔진에 나오지 않습니다. 주소는 정대홍 교수만 압니다.
- 주의: 공개 저장소 + GitHub Pages라서 **주소를 아는 사람은 누구나 볼 수 있고 저장소에서도 파일이 보입니다.** 비밀 자료는 넣지 않습니다.
- 정대홍 교수 본인 페이지(`researchers/jeong-dae-hong`, `kci-publications.js`·`jeong-publication-tabs.js`, OpenAlex 스냅샷 A5006933139)도 넣습니다(정대홍 교수 결정, 2026-12-16. 예전에는 넣지 않았음). 서지 분석의 '함께 등재'에도 정대홍 교수를 포함하고 정대홍 교수 페이지로 링크합니다(정대홍 교수 결정, 2026-12-17).
- 연구자를 추가할 때(2026-12-16 김진영·심지민·박진균·권승룡 추가 방식): 기관·연구실 페이지에서 이메일·경력·ORCID 확인 → ORCID가 연결된 OpenAlex 저자 기록의 학술지 논문을 `*-international-publications.js`로 큐레이션(같은 이름의 다른 사람 논문이 섞이면 연구실 논문 목록으로 걸러 `excluded.yaml`에 기록) → Actions `Portfolio KCI author search`(Run workflow, 이름 입력)로 KCI OpenAPI 저자 검색 결과를 `scripts/review/portfolio/kci-search/<이름>.json`에 받아 소속으로 본인 논문만 `*-kci-publications.js`에 반영 → `index.html` 카드, `data/researchers.json`(`orcid`, `openalexAuthorId` 포함), `researchers/<slug>/`, `other-publication-tabs.js` 이름 목록, `research-categories.yaml` 규칙 추가 → `gen-analysis.cjs` → `check.mjs`.
- 새 연구자는 폴더마다 `other-publication-tabs.js`의 이름 별칭 목록에 한글·영문 이름을 꼭 넣습니다. 논문에 `S. C. Chae`처럼 머리글자로만 적힌 이름도 함께 넣어야 제1저자 논문이 주저자 목록에 나옵니다.
- 원본은 이 폴더입니다(처음 자료는 Claude 아티팩트 "연구자 학술 포트폴리오"에서 가져옴). 갱신은 Claude 프로젝트 "연구자 포트폴리오 관리"가 이 폴더를 직접 고쳐 main에 push합니다.
  - 연구자별 `*-kci-publications.js`(KCI 국내 논문·피인용), `*-international-publications.js`(해외 논문), `openalex-snapshot.js`(OpenAlex 저자 ID별 논문 목록), `data/researchers.json`(소속·이메일·분야·asOf), `researchers/<slug>/` 페이지를 고칩니다. 상대 경로만 씁니다.
  - 화면은 목록 js 파일을 씁니다. `data/researchers.json`의 KCI 목록·피인용은 목록 js와 같아야 합니다(검사가 확인).
  - 동명이인이 의심되는 논문은 넣지 말고 정대홍 교수에게 묻습니다. 넣지 않기로 한 논문은 `scripts/review/portfolio/excluded.yaml`에 이유와 함께 적습니다.
  - 바꾼 연구자 카드의 "자료 확인·반영일"과 `index.html` 상단 "최신 자료 반영" 날짜를 고칩니다.
  - 페이지 주소(폴더 이름)는 이슈·커밋 메시지·보고에 쓰지 않습니다. 스크립트도 폴더 이름을 적지 않고 `public/r/` 아래에서 찾습니다.

### 별도 연구자 목록: 인포스피어 사업단 (2026-12-17)

- 정대홍 교수 요청으로 만든 두 번째 숨김 목록입니다. `public/r/` 아래 다른 폴더에 있고, 본 목록과 같은 구조·디자인이지만 주소가 따로입니다(주소는 정대홍 교수만 압니다. 이슈·커밋·보고에 폴더 이름을 쓰지 않습니다).
- 대상: 서울대 물리·화학·생물·지구과학교육과 교수 22명(2026-12-24 이경호·유준화 추가), **이름 가나다순**으로 표시(정대홍 교수 결정 2026-12-24, 예전 학과별 묶음 대체. 최근판·통산판 모두, 영문 이름은 한글 이름 다음, 검사 15번). **최근 5년(2022~2026) 학술연구논문과 저술·교재**를 싣습니다(정대홍 교수 결정; 저술은 2026-12-21 요청으로 추가). 학위논문·특허는 조사하지 않습니다.
- **저술·교재**(2026-12-21): 과학·교육 분야로 나누지 않고(정대홍 교수 결정) 저서·교과서·교재·교육자료·역서·북 챕터로 묶어 국내·해외 출판을 표시합니다. 자료는 이 폴더의 `data/books.json`(YES24 저자 검색 + 도서별 저자 소개·목차로 본인 확인, OpenAlex 책·북 챕터), 공유 연구자는 본 목록 페이지의 저술·교재 카드 중 2022년 이후 것. `node scripts/portfolio/gen-books.mjs`가 연구자 페이지의 '저술·교재' 절(`<!-- books:start/end -->`)을 만들고, 검사 12번이 맞는지 확인합니다. 본인인지 확인하지 못한 도서는 `pending`에 적어 페이지에 밝히고 싣지 않으며, 정대홍 교수가 확인하면 `items`로 옮깁니다(2026-12-21 김재근 3건·이준규 1건 확인). 첫 화면 요약표에 저술·교재 건수 열이 있습니다. 이 폴더의 `data/researchers.json`에 `yearFrom: 2022`가 있으면 별도 목록으로 봅니다.
- 본 목록에 이미 있는 연구자 6명(정대홍·박진균·김진영·심지민·하민수·심수연)은 `shared: true`입니다. 새로 조사하지 않고 `node scripts/portfolio/sync-subset.mjs`가 본 목록의 KCI·해외 목록(정대홍 교수는 OpenAlex 스냅샷)에서 2022년 이후 논문만 옮겨 씁니다. 본 목록을 고친 뒤에는 이 스크립트를 돌립니다(월간 Actions도 돌림). 검사가 두 목록이 다르면 멈춥니다.
- 나머지 14명은 이 폴더에서 직접 관리합니다: 학과·과학교육연구소 교수 소개 → KCI OpenAPI 저자 검색(서울대 소속, 또는 OpenAlex 본인 기록과 DOI가 같은 논문) → ORCID 연결 OpenAlex 기록(이름이 같은 다른 사람 논문은 `excluded.yaml`). 파일 이름은 `<slug>-kci-publications.js`, `<slug>-international-publications.js`. 키워드 규칙은 같은 `research-categories.yaml`(slug별)을 씁니다.
- 결정(정대홍 교수, 2026-12-17): 조정효 교수는 서울대 OpenAlex 기록 우선. 저자 30명이 넘는 대형 공동연구 논문(최변각·권우진 등)은 싣되 저자를 앞 10명으로 줄이고 "대형 공동연구"로 표시합니다.
- 검사·분석·월간 스크립트는 폴더마다 따로 돕니다. `gen-analysis.cjs`·`gen-categories.cjs`는 폴더를 주지 않으면 폴더마다 실행하고, 하나만 할 때는 `PORTFOLIO_DIR=<폴더>`를 줍니다. `update-openalex.mjs`는 별도 목록에만 있는 연구자의 OpenAlex 피인용·새 논문 후보(2022년 이후)도 다룹니다. `apply_monthly.py`는 본 목록만 고칩니다.

- **통산 실적판**(정대홍 교수 요청 2026-12-23): 같은 20명·같은 양식으로 통산 논문·저술을 싣는 세 번째 숨김 폴더가 있습니다. `researchers.json`에 `career: true`(기간 필드 없음)와 짝 폴더 상대 주소 `pair`·`pairLabel`이 있고, 최근판 `researchers.json`에도 `pair`가 있습니다. 첫 화면 요약표 제목 옆 단추(`categories.cjs`의 `scope-switch`)와 연구자 페이지 머리의 링크로 두 판을 오갑니다. 공유 6명은 `sync-subset.mjs`가 본 목록 기록을 기간 제한 없이 옮기고, 나머지 14명은 이전 소속(OpenAlex·KCI)까지 넣어 직접 관리합니다. 동명이인이 의심되던 13편은 정대홍 교수 확인 후 실었습니다. 저술은 이 폴더 `data/books.json`(2022년 이전 포함). 최근판에 새 논문을 넣으면 통산판에도 같이 넣습니다.

- **명함의 5년 단위 그림**(통산판 첫 화면, 정대홍 교수 요청 2026-12-24): 연구자 카드의 소속 오른쪽에 지난 25년을 5년씩 묶은 논문 수를 **왼쪽 정렬 누적 막대**로 둡니다(처음의 좌우 대칭 막대를 같은 날 바꿈). 과학 다음에 교육이 이어지고, 교육은 내용 쪽·사이·교육 쪽과 두 쪽에 걸친 겹침(빗금)으로 나눕니다. 왼쪽 숫자가 과학, 오른쪽 숫자가 교육이며, 맨 위가 최근 구간이고 구간은 '최신 자료 반영' 연도를 끝으로 합니다. 막대 길이는 연구자마다 가장 많았던 구간 기준입니다. 과학·교육 구분은 카드의 분야별 편수와 같은 `publication-fields.js`를 씁니다. `gen-categories.cjs`(와 `gen-analysis.cjs`)가 `research-categories.json`의 `trend`, 카드, 색 안내(`trend-legend`)를 함께 다시 만들고(`categories.cjs`의 `trendOf`·`trendHtml`·`legendHtml`), 검사 14번이 확인합니다.
  - **세부 분류 자료**: `scripts/review/portfolio/education-orientation.json`에 연구자마다 제목 → 분류(`P` 내용 쪽, `Q` 사이, `R` 교육 쪽, 겹침은 `PQ`·`PR`·`QR`). 과학 주제를 바꾸면 연구가 성립하지 않으면 내용 쪽, 특정 주제로 수업·프로그램을 만들고 이해·역량 성장을 함께 다루면 사이, 주제를 바꿔도 연구가 남으면 교육 쪽입니다. 제목·키워드·초록까지 보고 정합니다. 1차 판정이며 이름은 임시입니다.
  - **새 교육 논문**: 이 파일에 없으면 회색 '분류 전'으로 그려지고 검사가 경고만 냅니다(배포는 막지 않음). 월간 갱신 때 새 논문을 분류해 이 파일에 넣고 `gen-categories.cjs`를 다시 돌립니다. 제목을 고치면 이 파일의 제목도 고칩니다.

- **확장 인포스피어 그룹**(정대홍 교수 요청 2026-12-24): 기존 인포스피어 명단 22명에 2002년 이후 서울대 과학교육계열 교수로 재직하고 정년퇴임한 6명(김찬종·김희백·송진웅·유재훈·전상학·홍훈기)을 더한 네 번째 숨김 폴더입니다. 두 명단을 **구별해 각각 가나다순**으로 보입니다(정대홍 교수 결정). 이 폴더의 `researchers.json`에는 6명만 있고(`career: true`), 22명은 `base`에 적은 통산판 폴더에서 카드와 요약표 줄을 그대로 읽어 `<!-- base-cards:start/end -->`와 요약표에 넣습니다. 통산판을 고친 뒤에는 이 폴더도 `gen-categories.cjs`로 다시 만듭니다(검사 16번). 연구자마다 나뉜 OpenAlex 기록은 `openalexAuthorIds`에 모두 적었지만, 월간 새 논문 후보는 첫 기록(`openalexAuthorId`)만 봅니다. 본인 확인을 기다리는 논문은 싣지 않고 `excluded.yaml`에 '본인 확인 대기'로 적었습니다.

### 포트폴리오 자동 검사 (`scripts/portfolio/check.mjs`)

`npm run check`, Pull Request 검사, 배포 때 함께 돌고, 어기면 배포가 멈춥니다.

1. 모든 HTML에 `noindex,nofollow`, 내부 링크는 상대 경로, API 키·토큰 없음.
2. (없앰, 2026-12-17) 정대홍 교수 페이지와 '함께 등재'의 정대홍 교수 포함은 허용.
3. 피인용: 확인한 수(0 포함)는 0 이상의 정수 + 출처(`citationDatabase`) + 근거 주소. 확인 불가는 `null` 또는 `"N.A."`. 학위논문에는 피인용이 없음.
4. 한 연구자의 화면 목록(KCI + 해외)에 같은 논문이 두 번 없음: DOI, 같은 해의 같은 제목, 같은 해의 같은 권(호)·시작 쪽, 연도가 달라도 같은 제목·권(호)·시작 쪽(온라인 게재와 권·호 연도가 다른 경우).
5. KCI 목록 js와 `data/researchers.json`의 KCI 목록·피인용이 같음.
6. 상단 연구자 수, 카드 수, 카드의 확인일(`lastUpdatedAt`), 상단 "최신 자료 반영"(`asOf`)이 데이터와 같음.
7. 카드의 '논문 키워드', 총 연구논문 수, 분야별 논문 수, 국제학술지 논문 수: `data/research-categories.json`이 분류 규칙으로 다시 센 결과와 같고, 카드 표시가 그 파일과 같으며, 목록 논문이 모두 분류에 들어 있음. 연구자마다 카테고리 3~5개.
8·9. 별도 목록의 기간, 공유 연구자 일치(인포스피어 절 참고).
10. 분야 구분 파일 `publication-fields.js`가 폴더마다 같고, 모든 연구자 기록 페이지가 `publication-fields.js`·`field-groups.js`를 불러옴.
11. 별도 목록 첫 화면 요약표의 숫자가 `research-categories.json`·저술 카드 수와 같음.
12. 별도 목록의 저술·교재 절이 `data/books.json`·본 목록 기록과 같음(`gen-books.mjs --check`).
13. 주저자 근거 파일(`publication-corresponding-evidence.js`)이 저장된 확인 결과와 같음(`gen-roles.mjs --check`).
14. 통산판 카드의 5년 단위 그림이 목록의 연도·분야별 편수·교육 세부 분류와 같음('분류 전' 논문은 경고).
15. 별도 목록(최근판·통산판)의 연구자 순서가 카드·요약표·`researchers.json` 모두 이름 가나다순.
16. 확장 목록(`base`): 기준 명단의 카드·요약표 줄이 기준 폴더와 같고 두 명단에 같은 사람이 없음.

### 논문 키워드 (목록 카드의 연구 분야 카테고리, 2026-12-05)

홈페이지가 논문마다 연구 주제(`topics`)를 붙여 주제별로 모으는 방식을 연구자별로 적용한 것입니다(정대홍 교수 승인, 2026-12-05).

- **카테고리**: 연구자마다 따로 3~4개, '기타'가 많으면 하나 더(하민수·윤지현 5개, 2026-12-05 승인). 그 연구자의 화면 목록(기록 페이지 '전체' 탭, KCI·해외·OpenAlex 목록을 중복 없이 합친 것)의 논문 제목에서 되풀이되는 주제로 정했습니다. 카드의 초록색 분야 태그 자리를 이 키워드·편수가 대신합니다(예전 프로필 기준 태그는 카드에서 뺌, `data/researchers.json`의 `fields`는 남겨 둠. 정대홍 교수 요청 2026-12-05).
- **분류 근거**: 논문 제목. 규칙은 `scripts/review/portfolio/research-categories.yaml`에 카테고리별 제목 키워드로 적습니다(대소문자 무시, `/.../`는 정규식). 자동 분류가 틀린 논문은 같은 파일 `overrides`에 제목 앞부분 → 카테고리 목록으로 직접 정합니다.
- **산식**: 카테고리 편수 = 그 카테고리 키워드가 제목에 하나라도 들어 있는 논문 수. **한 논문이 여러 카테고리에 겹쳐 셀 수 있어서**(정대홍 교수 결정, 2026-12-05) 카테고리 편수의 합은 전체 편수와 다를 수 있습니다. 어느 카테고리에도 안 걸린 논문은 '기타'로 세고, 1편 이상일 때만 카드에 보입니다. 키워드 태그 끝에 '전체 N편 · 겹쳐 셈'(화면 목록 논문 수)을 함께 적습니다.
- **갱신**: `node scripts/portfolio/gen-analysis.cjs`가 서지 분석과 함께 카드 키워드를 다시 셉니다. 키워드만 다시 셀 때는 `node scripts/portfolio/gen-categories.cjs`(playwright 필요). 실행 로그의 `기타(...)` 줄은 규칙에 안 걸린 새 논문이니, 맞는 카테고리가 있으면 키워드나 `overrides`를 추가하고 다시 실행합니다. 결과는 `index.html` 카드와 `data/research-categories.json`(논문별 분류)에 저장됩니다.
- 연구자를 추가하면 yaml에 그 연구자 규칙을 먼저 넣습니다(없으면 검사가 멈춤).
- **총 연구논문 수**(카드 우상단 '연구논문 총 N편', 2026-12-05 정대홍 교수 요청으로 예전 'KCI 논문 N건 확인' 표기를 대체): 화면 목록(기록 페이지 '전체' 탭, KCI·해외·OpenAlex 중복 제거)의 학술연구논문 수 = 키워드의 '전체 N편'과 같은 값. 곧 KCI 국내 논문 + 국제학술지 논문이며, 겹치는 논문은 한 번만 셉니다. 겹침은 기록 페이지(`publications.js`)가 DOI·제목, 그리고 국내 논문은 같은 해·권·시작 쪽으로 합치고(국문 KCI 기록과 영문 OpenAlex 기록), 서지가 없어 못 합치는 국문·영문 쌍은 `SAME_WORK_DUPLICATES`에 OpenAlex 작업 ID를 적어 뺍니다.
- **국제학술지 논문 수**(총 연구논문 수 아래, 2026-12-05 요청): 화면 목록에서 '국제학술지' 배지(예전 '해외 학술논문')가 붙은 논문 수(중복 제거 후, OpenAlex 스냅샷 포함). 기록 페이지가 해외 목록(`*-international-publications.js`·`openalex-snapshot.js`)을 싣지 않은 연구자는 조사하지 않은 것이므로 0이 아니라 `N.A.`로 적습니다(빈 해외 목록 파일을 실은 연구자는 확인된 0). 같은 생성기가 함께 세어 `data/research-categories.json`의 `international`에 저장하고, 검사가 카드와 맞는지 확인합니다.

### 업적 분류: 과학 분야·교육 분야·저술·교재 (2026-12-21)

정대홍 교수 결정으로 학술연구논문을 국제·국내 대신 **과학 분야**와 **교육 분야**로 나누고, 저술·교재를 세 번째 묶음으로 나란히 둡니다(홈페이지 논문의 `area: raman / education` 구분과 `books.yaml`의 유형 표시를 옮긴 것).

- **분야 기준**(`publication-fields.js`, 폴더마다 같은 파일, 검사 10번): ① 예외 목록 `OVERRIDES`(제목 앞부분 → `science`·`education`) ② 교육 학술지(학술지 이름에 교육·교과·교사·영재·Education·Teaching·Learning 등)면 교육 ③ 과학 학술지라도 제목이 교육 연구(학생·교사·수업·교과서·교육과정·영재·수능·student·teacher·curriculum 등)면 교육 ④ 나머지는 과학. 대한화학회지처럼 두 분야가 같이 실리는 학술지는 ③으로 갈립니다. 틀린 분류는 `OVERRIDES`에 넣고 `gen-categories.cjs`를 다시 돌립니다.
- **업적 탭**(2026-12-21 정대홍 교수 요청): 연구자 기록 페이지 위쪽에 '과학 분야 논문 · 교육 분야 논문 · 저술·교재' 탭(`field-groups.js`, `.category-tabs`). 논문 탭은 학술연구논문 절에서 그 분야 묶음만 보이고('전체'·'주저자' 보기만, '최근 3년' 보기는 정대홍 교수 요청으로 숨김), 저술·교재 탭은 저술·교재 절만 보입니다. 처음에는 논문이 더 많은 분야 탭이 열리고, 주소 끝 `#science`·`#education`·`#books`로 바로 열 수 있습니다. 박사학위논문·특허 절은 탭과 상관없이 아래에 그대로 있습니다.
- **연구자 기록 페이지**: `field-groups.js`가 '최근 3년·전체·주저자' 탭 안의 논문을 과학 분야·교육 분야 묶음으로 나누고, 묶음 제목에 국제학술지·국내학술지 편수를 적습니다. 논문 배지는 '국제학술지'·'국내학술지'(예전 '해외 학술논문'·'국내 학술논문'). 새 연구자 페이지에는 `publication-fields.js`, `field-groups.js`를 `publications.js` 바로 앞에 불러옵니다(검사가 확인).
- **저술·교재**(본 목록만, 정적 HTML): 박사학위논문 앞, 학술연구논문 바로 다음 절. 유형 묶음 저서·교과서·교재·교육자료·역서·북 챕터, 카드마다 '국내 출판'·'해외 출판'과 유형 배지(`.writing-badges`). 유형은 서지 설명(교과서 저술·교재 저술·번역·Book chapter 등)으로 정했습니다. 예전 국내·해외 소제목 아래 있던 조사 범위 문구는 '조사 범위' 아래에 '국내 저술'·'해외 저술' 표시와 함께 남겼습니다.
- **목록 카드**: 총 연구논문 수 아래 '과학 분야 N편 · 교육 분야 N편'(`research-categories.json`의 `fields`, 합 = 총 편수), 그 아래 국제학술지 논문 수. 세 표시는 `.paper-counts` 묶음.
- **별도 목록 첫 화면 요약표**(인포스피어, 정대홍 교수 요청 2026-12-21): 연구자 카드 위에 카드와 같은 가나다순(이름 옆에 학과)으로 둔 '분야별 논문 수 한눈에 보기' 표(과학·교육 편수와 그중 국제학술지, 전체). `gen-categories.cjs`가 `<!-- field-summary:start/end -->` 사이를 다시 만들고(`research-categories.json`의 `fieldIntl` 포함), 검사 11번이 숫자를 확인합니다.
- **서지 분석**: '국내·해외 구성' 대신 '분야별 구성'(분야 × 국제·국내), 요약 문장도 분야 기준. 기록 구성의 '저술·북 챕터'는 '저술·교재'.

### 주저자 기준과 교신저자 확인 (정대홍 교수 결정, 2026-12-21)

- **주저자 = 제1저자 또는 교신저자.** 교신저자는 논문에 적힌 표기로 확인합니다. 마지막 저자라는 이유만으로 교신저자로 보지 않습니다.
- 근거는 이 순서로 씁니다. 새 논문을 넣을 때도 똑같이 확인합니다.
  1. `scripts/review/portfolio/author-roles.yaml`: 논문 원문 첫 쪽(각주 '교신저자', 이름의 * 표시, 연락 전자우편)이나 출판사 저자 정보에서 직접 확인한 것. KCI 저자 순서가 원문과 다르면 여기에 `first`로 적습니다. DOI도 KCI 번호도 없는 논문은 목록의 `url`을 키로 씁니다.
  2. `scripts/review/portfolio/kci-roles.json`: KCI OpenAPI `articleDetail`의 '제1·교신·단독' 구분. Actions `Portfolio KCI author search`를 `roles` 켜고 실행하면 새 논문만 받아 저장합니다. `part`가 비었거나 아무도 '교신'이 아닌 논문은 원문을 열어 확인합니다.
  3. `scripts/review/portfolio/openalex-roles.json`: OpenAlex `is_corresponding: true`. KCI에 다른 사람이 교신저자로 적혀 있으면 쓰지 않습니다.
- `node scripts/portfolio/gen-roles.mjs --openalex`가 OpenAlex 표시를 새로 받고 폴더마다 `publication-corresponding-evidence.js`를 다시 만듭니다(직접 고치지 않음). 검사 13번이 근거 파일과 맞는지 확인합니다. 그다음 `gen-analysis.cjs`로 서지 분석의 주저자 수를 맞춥니다.
- 확인은 Claude가 끝까지 맡고, 정대홍 교수에게 논문별로 묻지 않습니다(2026-12-21). 순서:
  1. 월간 Actions가 KCI·OpenAlex 표시를 다시 받고, 아직 모르는 논문을 `scripts/review/portfolio/roles-pending.json`에 적습니다.
  2. 월간 Claude 작업이 `roles-pending.json`의 새 논문을 공개된 원문에서 확인합니다: KCI 원문 PDF → 출판사 페이지 → OpenAlex `locations`의 공개본(대학 저장소·arXiv·저자 원고) → 학술지 PDF → 저자 연구실 논문 목록의 * 표시. 이름만 있고 '교신' 표시 없이 연락 전자우편이 한 사람 것만 있으면 그 사람을 연락 저자로 봅니다.
  3. 우리 연구자가 교신저자면 `author-roles.yaml`의 해당 묶음(`open_copy` 등)에 주소와 함께, 다른 사람이거나 표기가 없으면 `settled`에 이유와 함께 적습니다. `settled`에 적은 논문은 다시 찾지 않습니다.
  4. 그래도 모르는 논문은 '주저자' 보기에 넣지 않고 `roles-pending.json`에 남겨 다음 달 표시가 생기면 저절로 반영되게 합니다.
- 자동 접속을 막는 출판사 페이지는 우회하지 않습니다. Scopus는 문서 화면에 교신저자가 나오지만 Elsevier 약관이 자동 프로그램·AI 도구 사용을 제한해 쓰지 않습니다.

### 포트폴리오 매월 갱신

1. **매월 1일 09:07 (GitHub Actions `Portfolio monthly update`)**: `scripts/portfolio/update-openalex.mjs`
   - 해외 목록과 `data/researchers.json`에서 출처가 OpenAlex인 논문의 피인용을 DOI로 다시 받습니다(논문별 `citationCheckedAt`만 바뀜).
   - `openalex-snapshot.js`(OpenAlex 저자 ID로 목록을 보여 주는 연구자)를 다시 받습니다. 건수가 크게 줄면 바꾸지 않습니다.
   - `openalexAuthorId`가 있는 연구자의 OpenAlex 논문 중 목록에 없는 것을 `scripts/review/portfolio/new-candidates.yaml`에 적고 이슈로 알립니다(`likely`: ORCID 일치, `check`: 동명이인일 수 있음). 사이트에는 넣지 않습니다.
   - Actions 탭에서 Run workflow로 언제든 실행할 수 있고, `dry_run`을 켜면 저장·이슈 없이 결과만 로그로 봅니다.
   - 검사·빌드를 통과하면 main에 커밋하고 배포가 이어집니다. 실패하면 기존 값을 두고 이슈로 알립니다. 기록은 `scripts/review/portfolio/openalex-log.txt`.
2. **같은 날 09:47 (Claude 예약 작업)**: KCI 피인용·새 논문을 확인합니다. 2026-12-16부터 KCI OpenAPI 사용 가능(정대홍 교수 결정, 예전 'KCI API 금지' 규칙 해제): Actions `Portfolio KCI author search`로 이름별 결과를 받아 씁니다. 1단계 후보도 검토합니다.
   - 입력 `scripts/review/portfolio/runs/<날짜>/kci-citations-<날짜>.json`, `update-input-<날짜>.json` → `python3 scripts/portfolio/apply_monthly.py <날짜>` (목록 js·researchers.json·카드 확인일을 함께 바꿈)
   - `node scripts/portfolio/gen-analysis.cjs` 로 서지 분석 페이지와 카드의 논문 키워드를 다시 만듭니다(playwright 필요, 로그의 `기타(...)` 논문 검토). '함께 등재'는 정대홍 교수를 포함한 명단 전체 사이를 셉니다(정대홍 교수 결정, 2026-12-17; 예전 2026-12-05 제외 결정은 바뀜).
   - `roles-pending.json`에 새로 생긴 논문의 교신저자를 공개 원문에서 확인합니다(위 '주저자 기준과 교신저자 확인' 절).
   - `node scripts/portfolio/check.mjs` → `npm run build` → main push → 배포 확인.
