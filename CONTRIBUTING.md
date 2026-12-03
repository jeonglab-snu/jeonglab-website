# 홈페이지 내용 고치는 법

설치할 것은 없습니다. GitHub 웹 화면에서 파일을 고치고 "변경 요청(Pull Request)"을 올리면 됩니다. 자동 검사를 통과하고 관리자가 승인하면 몇 분 안에 사이트에 반영됩니다.

## 기본 순서

1. 고칠 파일을 엽니다. (새로 만들 때는 `templates/`의 양식을 복사합니다.)
2. 연필 아이콘(Edit) 또는 **Add file → Create new file**을 누릅니다.
3. 내용을 고친 뒤 **Commit changes… → Create a new branch… → Propose changes**를 누릅니다.
4. Pull Request 제목을 `news: 대한화학회 발표 추가`처럼 적고 만듭니다.
5. 자동 검사(Check content)가 초록색이면 관리자가 확인 후 합칩니다. 빨간색이면 Details를 눌러 어느 파일이 문제인지 확인하고 고칩니다.

## 자주 하는 일

| 하고 싶은 일 | 파일 | 양식 |
| --- | --- | --- |
| 소식 올리기 (논문 게재, 수상, 학회, 행사) | `content/news/날짜-제목.md` | `templates/news.md` |
| 논문 추가 | `content/publications/연도-제목.yaml` | `templates/publication.yaml` |
| 입학 (구성원 추가) | `content/people/영문이름.yaml` | `templates/person.yaml` |
| 졸업·떠남 | 본인 파일에서 `role: alumni`, `alumni_role`, `outcome`, `end`, `degrees`, `now` 수정 (분기 점검이 S-Space로 자동 처리하기도 함) | `templates/person.yaml` |
| 노트 쓰기 | `content/notes/제목.md` | `templates/note.md` |
| 사진 올리기 | `public/images/폴더/파일.jpg` (1MB 이하) | |

## 규칙

- **파일 이름**은 영문 소문자, 숫자, 하이픈만 씁니다. 사람 파일 이름(예: `seongjun-kwak`)이 그 사람의 id입니다.
- 논문의 `lab_authors`, 소식의 `people`, 노트의 `author`에는 **사람 파일 이름**을 적습니다. 그러면 논문이 그 사람 프로필에 자동으로 나타나고, 논문 목록에서 이름이 굵게 표시됩니다.
- 논문에 적힌 영문 이름이 프로필과 다르면(예: Sungjun / Seongjun) 본인 파일에 `aliases: ["Sungjun Kwak"]`를 추가합니다.
- 날짜는 `2027-03-02`, 연월은 `"2027-03"` 형식입니다.
- 영문(`_en`) 항목은 선택입니다. 비어 있으면 영어 화면에서도 한국어가 보입니다.
- 이 저장소는 **공개**입니다. 미발표 데이터, 개인정보, 비밀번호는 올리지 않습니다.

## 운영 약속

- 논문 게재가 확정되면 제1저자가 1주 안에 논문 파일과 소식 1건을 올립니다.
- 입학·졸업 때 본인이 프로필을 추가하거나 동문(Alumni)으로 바꿉니다. 역할을 모르겠으면 관리자에게 묻고 추측해서 적지 않습니다.
- 학회·행사 뒤에는 담당자가 소식(사진 포함)을 올립니다.
