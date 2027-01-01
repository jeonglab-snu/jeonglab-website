#!/usr/bin/env python3
"""연구자 포트폴리오 월간 KCI 갱신 반영 (2026-12-02 회차 스크립트를 저장소로 옮긴 것).

  python3 scripts/portfolio/apply_monthly.py 2027-01-01     # 저장소 맨 위 폴더에서 실행

포트폴리오 폴더는 public/r/ 아래에서 data/researchers.json 이 있는 폴더를 찾는다(폴더 이름을 코드에 적지 않음).
OpenAlex 피인용·스냅샷은 매월 GitHub Actions(scripts/portfolio/update-openalex.mjs)가 먼저 갱신하므로
openalexRefresh 는 보통 비워 둔다. 끝나면 node scripts/portfolio/check.mjs 로 검사한다.

입력 (scripts/review/portfolio/runs/<날짜>/):
  kci-citations-<날짜>.json   {"ART000…": 피인용수}  KCI OpenAPI 저자 검색 결과(Actions, kci-search/)에서 논문 번호로 읽은 값
  update-input-<날짜>.json    {"checkedAt", "kciArtFix", "kciNew", "kciExcluded", "openalexRefresh",
                               "intlNew", "intlExcluded", "statusText"(선택)}  형식은 2026-12-02 회차 파일 참고
하는 일: dist/*-publications.js 의 KCI·해외 목록 갱신 → data/researchers.json 동기화 →
        목록 카드 건수·확인일, 상세 페이지 확인일을 새 날짜로 바꿈. 변경 내역은 apply-log.txt.
이전 회차 날짜는 data/researchers.json 의 asOf 에서 읽는다. 같은 날짜로 두 번 돌리면 멈춘다.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
# 본 목록 폴더만 고친다(별도 목록 = researchers.json 에 yearFrom 이 있거나 career: true 인 폴더, lib.mjs isSubset 과 같음). 별도 목록의 공유 연구자는
# 반영 뒤 node scripts/portfolio/sync-subset.mjs 로 맞추고, 별도 목록에만 있는 연구자는 별도 목록 폴더를 직접 고친다.
import json as _json
_found = [p.parent.parent for p in (ROOT / "public/r").glob("*/data/researchers.json")
          if (lambda d: d.get("yearFrom") is None and d.get("career") is not True)(_json.loads(p.read_text(encoding="utf-8")))]
if len(_found) != 1:
    sys.exit(f"public/r/ 아래 본 포트폴리오 폴더를 하나로 특정하지 못했다 ({len(_found)}개).")
DIST = _found[0]
DATE = sys.argv[1]
DOT = DATE.replace("-", ".")
RUN = ROOT / "scripts/review/portfolio/runs" / DATE
cites = {k: int(v) for k, v in json.loads((RUN / f"kci-citations-{DATE}.json").read_text()).items()}
inp = json.loads((RUN / f"update-input-{DATE}.json").read_text())
for k in ("kciArtFix", "kciNew", "openalexRefresh", "intlNew"):
    inp.setdefault(k, {})
log = []

KCI_FILE = {"jeong-dae-hong": "kci-publications.js", "son-mi-hyun": "son-kci-publications.js",
            "lee-gyeong-geon": "lee-kci-publications.js", "park-chulkyu": "park-kci-publications.js",
            "hyesun-you": "hyesun-kci-publications.js"}
INTL_FILE = {"lee-gyeong-geon": "lee-international-publications.js", "park-chulkyu": "park-international-publications.js",
             "hyesun-you": "hyesun-international-publications.js", "son-mi-hyun": "son-international-publications.js"}
ART_URL = "https://www.kci.go.kr/kciportal/ci/sereArticleSearch/ciSereArtiView.kci?sereArticleSearchBean.artiId={}"
BLOCK = re.compile(r"(window\.(\w+)\s*=\s*)(\[.*?\n\]);", re.S)


def read_blocks(path):
    text = path.read_text(encoding="utf-8")
    return text, {m.group(2): json.loads(m.group(3)) for m in BLOCK.finditer(text)}


def write_blocks(path, text, blocks):
    def rep(m):
        return m.group(1) + json.dumps(blocks[m.group(2)], ensure_ascii=False, indent=2) + ";"
    path.write_text(BLOCK.sub(rep, text), encoding="utf-8")


def art_of(url):
    m = re.search(r"ART\d+", url or "")
    return m.group(0) if m else None


def norm(t):
    return re.sub(r"[\s\W]+", "", (t or "").lower())


data = json.loads((DIST / "data/researchers.json").read_text(encoding="utf-8"))
PREV = data["asOf"]
PREV_DOT = PREV.replace("-", ".")
if PREV == DATE:
    sys.exit(f"이미 {DATE} 로 반영되어 있다. 다시 돌리지 않는다.")
recs = {r["slug"]: r for r in data["researchers"]}

for slug, rec in recs.items():
    path = DIST / KCI_FILE.get(slug, f"{slug}-kci-publications.js")
    text, blocks = read_blocks(path)
    if "KCI_PUBLICATIONS" not in blocks:  # 빈 목록(window.KCI_PUBLICATIONS = [];)
        if not inp["kciNew"].get(slug):
            log.append(f"{slug}: KCI 목록 비어 있음")
            continue
        text = re.sub(r"window\.KCI_PUBLICATIONS\s*=\s*\[\s*\];", "window.KCI_PUBLICATIONS = [\n];", text)
        blocks["KCI_PUBLICATIONS"] = []
    arr = blocks["KCI_PUBLICATIONS"]
    changed = 0
    fix = inp["kciArtFix"].get(slug)
    for p in arr:
        if fix and norm(p["title"]) == norm(fix["title"]) and not art_of(p.get("url")):
            p["url"] = ART_URL.format(fix["art"])
            if fix.get("doi") and not p.get("doi"):
                p["doi"] = fix["doi"]
            log.append(f"{slug}: KCI 개별 서지 URL 보정 {fix['art']} — {p['title'][:40]}")
        art = art_of(p.get("url"))
        if art in cites:
            old = p.get("citations")
            p["citations"] = cites[art]
            p["citationDatabase"] = "KCI"
            p["citationCheckedAt"] = DATE
            if old != cites[art]:
                changed += 1
                log.append(f"{slug}: KCI 피인용 {old} → {cites[art]} ({art}) {p['title'][:40]}")
        else:
            log.append(f"{slug}: KCI 개별 페이지 없음, 기존 값 유지 — {p['title'][:40]}")
    have = {norm(p["title"]) for p in arr} | {art_of(p.get("url")) for p in arr}
    for n in inp["kciNew"].get(slug, []):
        if n["art"] in have or norm(n["title"]) in have:
            continue
        pages = f"{n['fp']}–{n['lp']}" if n.get("fp") and n.get("lp") else ""
        venue = f"{n['journal']}, {n['vol']}({n['issue']})" + (f", {pages}" if pages else "")
        arr.append({"title": n["title"], "authors": n["authors"], "year": n["year"], "venue": venue,
                    "doi": n.get("doi", ""), "citations": n["cites"], "citationDatabase": "KCI",
                    "url": ART_URL.format(n["art"]), "citationCheckedAt": DATE})
        log.append(f"{slug}: 신규 KCI 논문 추가 {n['art']} — {n['title'][:50]} (근거: {n['evidence']})")
    arr.sort(key=lambda p: (-int(p.get("year") or 0), p["title"]))
    write_blocks(path, text, blocks)

    # mirror into researchers.json
    by_title = {norm(p["title"]): p for p in arr}
    kept = []
    for j in rec.get("kciPublications", []):
        p = by_title.get(norm(j["title"]))
        if p:
            j["citationCount"] = p["citations"]
            j["citationDatabase"] = "KCI"
            j["recordUrl"] = p["url"]
            j["citationCheckedAt"] = DATE
            if p.get("doi") and not j.get("doi"):
                j["doi"] = p["doi"]
        kept.append(j)
    titles = {norm(j["title"]) for j in kept}
    for p in arr:
        if norm(p["title"]) not in titles:
            kept.append({"title": p["title"], "authors": p["authors"], "year": p["year"], "venue": p["venue"],
                         "doi": p.get("doi", ""), "citationCount": p["citations"], "citationDatabase": "KCI",
                         "recordUrl": p["url"], "citationCheckedAt": DATE})
    kept.sort(key=lambda p: (-int(p.get("year") or 0), p["title"]))
    rec["kciPublications"] = kept
    for j in rec.get("publications", []):
        art = art_of(j.get("citationUrl"))
        if j.get("citationDatabase") == "KCI" and art in cites:
            j["citationCount"] = cites[art]
            j["citationCheckedAt"] = DATE
    log.append(f"{slug}: KCI {len(arr)}건 (피인용 변경 {changed}건)")

# international lists
refresh = inp["openalexRefresh"]
for slug in recs:
    path = DIST / INTL_FILE.get(slug, f"{slug}-international-publications.js")
    if not path.exists():
        continue
    text, blocks = read_blocks(path)
    for name, arr in blocks.items():
        if "INTERNATIONAL" not in name:
            continue
        for p in arr:
            r = refresh.get((p.get("doi") or "").lower())
            if r and p.get("citationDatabase") == "OpenAlex":
                log.append(f"{slug}: OpenAlex 피인용 {p.get('citations')} → {r['cites']} ({p['doi']})")
                p["citations"] = r["cites"]
                p["citationUrl"] = r["work"]
                p["citationCheckedAt"] = DATE
        dois = {(p.get("doi") or "").lower() for p in arr}
        for n in inp["intlNew"].get(slug, []):
            if n["doi"].lower() in dois:
                continue
            arr.append({"title": n["title"], "authors": n["authors"], "year": n["year"], "venue": n["venue"],
                        "doi": n["doi"], "citations": n["cites"], "url": f"https://doi.org/{n['doi']}",
                        "citationDatabase": "OpenAlex", "citationUrl": n["work"], "citationCheckedAt": DATE})
            log.append(f"{slug}: 신규 해외 논문 추가 {n['doi']} (ORCID 연결 OpenAlex 기록)")
            # data/researchers.json 에도 함께 싣는다(check.mjs 목록·데이터 일치)
            pubs = recs[slug].setdefault("publications", [])
            if not any((j.get("doi") or "").lower() == n["doi"].lower() for j in pubs):
                pubs.append({"title": n["title"], "authors": n["authors"], "year": n["year"], "venue": n["venue"],
                             "doi": n["doi"], "kind": "해외 학술논문", "citationCount": n["cites"],
                             "citationDatabase": "OpenAlex", "citationUrl": n["work"], "citationCheckedAt": DATE})
        arr.sort(key=lambda p: -int(p.get("year") or 0))
    write_blocks(path, text, blocks)
    for j in recs[slug].get("publications", []):
        r = refresh.get((j.get("doi") or "").lower())
        if r and j.get("citationDatabase") == "OpenAlex":
            j["citationCount"] = r["cites"]
            j["citationUrl"] = r["work"]
            j["citationCheckedAt"] = DATE

for rec in recs.values():
    rec["lastUpdatedAt"] = DATE
data["asOf"] = DATE
data["updateStatus"] = inp.get("statusText") or (
    f"{DATE} 월간 갱신: {len(recs)}명 KCI 국내 논문 피인용을 KCI 개별 서지 페이지에서 재확인, "
    "KCI 저자명 검색으로 신규 논문 보완, OpenAlex 피인용·ORCID 기록 대조 · KCI API 미사용")
_old = (DIST / "data/researchers.json").read_text(encoding="utf-8")
_indent = len(re.match(r" *", _old.split("\n")[1]).group(0)) or 1  # 기존 파일 들여쓰기를 따름 (지금은 1칸)
(DIST / "data/researchers.json").write_text(json.dumps(data, ensure_ascii=False, indent=_indent) + ("\n" if _old.endswith("\n") else ""), encoding="utf-8")

# display sync
RESERVED = "월간 갱신 작업은 매월 1일 오전 9시(한국 시간)에 예약되어 있습니다."
HONEST = "자동 월간 갱신은 설정되어 있지 않으며, 실제로 확인한 날짜만 표시합니다."
SCHEDULED = "월간 갱신은 매월 1일에 실행하도록 예약되어 있으며, 화면에는 실제로 확인한 날짜만 표시합니다."
index = (DIST / "index.html").read_text(encoding="utf-8")
index = index.replace(f"최신 자료 반영 {PREV_DOT}", f"최신 자료 반영 {DOT}")
for slug, rec in recs.items():
    m = re.search(rf'(<article class="person-card" data-person="{re.escape(rec["name"])}.*?</article>)', index, re.S)
    if not m:
        raise RuntimeError(f"index card missing: {slug}")
    card = m.group(1)
    n = len(rec["kciPublications"])
    card = re.sub(r"KCI 논문 \d+건 (확인|보완)", lambda x: f"KCI 논문 {n}건 {x.group(1)}", card, count=1)
    # 이번 회차에 모든 연구자의 KCI 피인용을 다시 확인하므로, 카드의 확인일이 어느 회차 날짜이든 새 날짜로 바꾼다.
    card = re.sub(r'(자료 확인·반영일 <time datetime=")\d{4}-\d{2}-\d{2}(">)\d{4}\.\d{2}\.\d{2}', rf'\g<1>{DATE}\g<2>{DOT}', card)
    index = index[:m.start(1)] + card + index[m.end(1):]
(DIST / "index.html").write_text(index, encoding="utf-8")

for slug in recs:
    path = DIST / "researchers" / slug / "index.html"
    html = path.read_text(encoding="utf-8")
    html = html.replace(RESERVED, SCHEDULED).replace(HONEST, SCHEDULED)
    html = re.sub(r'<div class="update-date"><time datetime="\d{4}-\d{2}-\d{2}">\d{4}\.\d{2}\.\d{2}', f'<div class="update-date"><time datetime="{DATE}">{DOT}', html)
    html = re.sub(r"KCI 피인용 수는 \d{4}\.\d{2}\.\d{2} 확인값", f"KCI 피인용 수는 {DOT} 확인값", html)
    html = re.sub(r"KCI 피인용 수와 OpenAlex 피인용 수는 \d{4}\.\d{2}\.\d{2} 확인값", f"KCI 피인용 수와 OpenAlex 피인용 수는 {DOT} 확인값", html)
    path.write_text(html, encoding="utf-8")
    if PREV in re.sub(r"<p class=\"patent-caveat\">.*?</p>", "", html) and 'update-date' in html:
        log.append(f"{slug}: 상세 페이지에 이전 회차 날짜 {PREV}가 남음(이번에 재확인하지 않은 항목일 수 있음) — 확인")

(RUN / "apply-log.txt").write_text("\n".join(log) + "\n", encoding="utf-8")
print("\n".join(l for l in log if "피인용" not in l or "OpenAlex" in l))
print(f"log lines: {len(log)}")
