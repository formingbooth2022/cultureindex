# 컬처 인덱스 (cultureindex.co.kr)

- `site/` : Netlify가 게시하는 폴더 (netlify.toml)
- `site/data/` : 호별 데이터(JSON)
- `site/news/`, `site/pages/`, `site/sitemap.xml`, `site/robots.txt` : `python3 tools/gen_pages.py site`로 생성
- 인터넷신문 등록 전에는 `tools/gen_pages.py`의 `PRE_REG = True`(검색 차단)
- 업데이트: 2026-12-12 커버 포스터 부채 수정

## 화면 구조 (2026-12-22부터)
- 메뉴는 찾기 `#all` · 기사 `/news/` · 예술가·단체 `#submit` · 지난 호 `#iss` 네 개다.
- 메인 순서: 커버스토리 → 동네 포스터 선반(옆으로 넘김, 제목·날짜·장소만) → 이번 주 추천 → 이번 주말이 마지막 → 새 기사.
- 행사 목록과 검색은 찾기 화면 한 곳에서만 그린다. 조건은 주소에 붙는다: `#all?q=검색어&r=서울:강남&d=today|we|0~6&g=전시&c=free,cheap,kid,last&s=p|e`.
- `guide/*.html`은 조건이 켜진 찾기 화면으로 넘기는 이동 페이지다. `tools/gen_pages.py`가 만든다.
