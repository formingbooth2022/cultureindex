# 컬처 인덱스 (cultureindex.co.kr)

- `site/` : Netlify가 게시하는 폴더 (netlify.toml)
- `site/data/` : 호별 데이터(JSON)
- `site/news/`, `site/pages/`, `site/sitemap.xml`, `site/robots.txt` : `python3 tools/gen_pages.py site`로 생성
- 인터넷신문 등록 전에는 `tools/gen_pages.py`의 `PRE_REG = True`(검색 차단)
- 업데이트: 2026-12-12 커버 포스터 부채 수정

## 화면 구조 (2026-12-22부터)
- 메뉴는 찾기 `#all` · 기사 `/news/` · 예술가·단체 `#submit` · 지난 호 `#iss` 네 개다.
- 메인 순서: 커버스토리 → 동네 포스터 선반(옆으로 넘김, 제목·날짜·장소만) → 사진으로 먼저 보기 → 이번 주 추천 → 기획기사 → 이번 주말이 마지막 → 공연 소식.
- 행사 목록과 검색은 찾기 화면 한 곳에서만 그린다. 조건은 주소에 붙는다: `#all?q=검색어&r=서울:강남&d=today|we|0~6&g=전시&c=free,cheap,kid,last&s=p|e`.
- `guide/*.html`은 조건이 켜진 찾기 화면으로 넘기는 이동 페이지다. `tools/gen_pages.py`가 만든다.
- 기획기사 칸은 `site/data/features.json`을 읽는다. 기사를 고친 뒤 `python3 tools/gen_pages.py site`를 돌리면 함께 만들어진다. 묶음 이름은 기사 `sr` 값, 없으면 `series()`의 규칙으로 정한다.
- 사진은 `site/data/photos.json`에 `{"행사ID":[{"f":"photos/파일.jpg","cr":"출처","u":"출처 주소","w":1200,"h":800}]}`로 적는다. 셋이 넘으면 '사진으로 먼저 보기' 칸이 열리고, 커버 기사에 나온 행사의 사진이 있으면 커버에도 쓴다. 이용 조건이 확인된 사진만 넣는다.
- 기사 창은 위쪽 막대와 글 끝에서 닫는다. 기사에서 연 행사 상세를 닫으면 읽던 자리로 돌아간다.
