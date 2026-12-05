---
title: "홈페이지에 글 올리는 법"
date: 2026-12-03
author: dae-hong-jeong
category: lab
tags: ["가이드"]
summary: "소식, 연구 그림, 논문, 노트를 GitHub 웹 화면에서 추가하는 방법을 정리했습니다."
---
이 홈페이지의 모든 내용은 GitHub 저장소의 `content/` 폴더에 있는 텍스트 파일에서 만들어집니다. 파일을 고치고 변경 요청(Pull Request)을 올리면, 검토 후 몇 분 안에 사이트에 반영됩니다.

## 소식 올리기

1. `content/news/` 폴더에서 **Add file → Create new file**을 누릅니다.
2. 파일 이름을 `2026-12-10-학회발표.md`처럼 날짜로 시작하게 짓습니다.
3. 아래 형식으로 내용을 적습니다.

```markdown
---
date: 2026-12-10
title_ko: "대한화학회에서 구두 발표했습니다"
title_en: "Oral presentation at the KCS meeting"
people: ["seongjun-kwak"]
---
본문은 선택입니다. 짧은 소식은 제목만으로 충분합니다.
```

4. **Propose changes**를 누르고 Pull Request를 만듭니다.

## 연구 그림 바꾸기

연구 페이지의 주제별 대표 그림은 구성원 누구나 바꿀 수 있습니다.

1. 저장소의 **Issues → New issue → 연구 그림 바꾸기**를 누릅니다.
2. **연구 주제**를 고르고, 새 그림 파일(PNG 또는 JPG) 한 장을 **그림** 칸에 끌어다 놓습니다.
3. 저작권 확인 칸을 체크하고 **Create**를 누릅니다.

구성원 명단에 GitHub 아이디가 등록된 현재 구성원이 올리면 몇 분 안에 사이트에 바로 반영됩니다. 아이디가 등록되지 않았다면 교수님이 확인한 뒤 반영됩니다.

- 그림은 가로:세로 16:9로 자동으로 맞춰지고, 남는 부분은 흰색으로 채워집니다. 처음부터 16:9(예: 1600×900)로 만들면 가장 깔끔합니다.
- 지금 쓰는 그림의 원본(SVG)은 `public/images/research/` 폴더에 있습니다. 내려받아 Illustrator나 Inkscape에서 고친 뒤 PNG로 내보내 올려도 됩니다.
- 학술지에 실린 그림을 그대로 쓰면 출판사 저작권 문제가 생길 수 있습니다. 직접 만든 그림이나 원본 파일을 쓰세요.
- 처음 그림으로 돌아가려면 같은 양식에서 **기본 그림으로 되돌리기**를 체크해 올리면 됩니다.

## 논문 올리기

`content/publications/`에 `연도-제목-앞부분.yaml` 파일을 만들고 DOI와 분야만 적어도 됩니다. 자세한 필드는 저장소의 `CONTRIBUTING.md`를 참고하세요.

공동연구 논문은 `topics`에 `raman-collab`을, `collab`에 소주제(`energy`, `plasmonic`, `carbon`, `nanobio`, `porphyrin`)를 적어 주세요. 공동연구 소주제는 **최근 활동순**으로 보입니다. 가장 최근 논문 연도가 늦은 소주제가 위로 가고, 같으면 논문이 많은 쪽이 위로 갑니다. 논문 목록은 자동으로 정렬되고, 본문 순서는 `node scripts/sort-collab-sections.mjs`로 맞춥니다(매월 자동 실행, PR에서는 검사).

## 노트 쓰기

연구 해설, 실험 프로토콜, 장비 사용법, 세미나 정리 등 연구실의 지식을 `content/notes/`에 Markdown으로 쌓아 주세요. 수식, 표, 그림을 모두 쓸 수 있습니다.
