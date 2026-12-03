---
title: "홈페이지에 글 올리는 법"
date: 2026-12-03
author: dae-hong-jeong
category: lab
tags: ["가이드"]
summary: "소식, 논문, 노트를 GitHub 웹 화면에서 추가하는 방법을 정리했습니다."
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

## 논문 올리기

`content/publications/`에 `연도-제목-앞부분.yaml` 파일을 만들고 DOI와 분야만 적어도 됩니다. 자세한 필드는 저장소의 `CONTRIBUTING.md`를 참고하세요.

## 노트 쓰기

연구 해설, 실험 프로토콜, 장비 사용법, 세미나 정리 등 연구실의 지식을 `content/notes/`에 Markdown으로 쌓아 주세요. 수식, 표, 그림을 모두 쓸 수 있습니다.
