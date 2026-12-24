# 컬처 인덱스 (cultureindex.co.kr)

- `site/` : Netlify가 게시하는 폴더 (netlify.toml)
- `site/data/` : 호별 데이터(JSON)
- `site/news/`, `site/pages/`, `site/sitemap.xml`, `site/robots.txt` : `python3 tools/gen_pages.py site`로 생성
- 인터넷신문 등록 전에는 `tools/gen_pages.py`의 `PRE_REG = True`(첫 화면과 소개만 검색에 열고 기사는 noindex)
- 업데이트: 2026-12-12 커버 포스터 부채 수정

## 화면 구조 (2026-12-22부터)
- 메뉴는 찾기 `#all` · 기사 `/news/` · 소개 `/about.html` · 예술가·단체 `#submit` · 지난 호 `#iss` 다섯 개다.
- 메인 순서: 아이콘 줄(누르면 이번 주 행사 하나를 랜덤으로 뽑는다) → 커버스토리 → 동네 포스터 선반(옆으로 넘김, 제목·날짜·장소만) → 이미지로 보는 뉴스 → 이번 주 추천 → 기획기사 → 이번 주말이 마지막 → 공연 소식.
- 행사 목록과 검색은 찾기 화면 한 곳에서만 그린다. 조건은 주소에 붙는다: `#all?q=검색어&r=서울:강남&d=today|we|wk|w1~w5|2027-01-14&g=전시&c=free,cheap,kid,last&s=p|e`.
- `guide/*.html`은 조건이 켜진 찾기 화면으로 넘기는 이동 페이지다. `tools/gen_pages.py`가 만든다.
- 기획기사 칸은 `site/data/features.json`을 읽는다. 기사를 고친 뒤 `python3 tools/gen_pages.py site`를 돌리면 함께 만들어진다. 묶음 이름은 기사 `sr` 값, 없으면 `series()`의 규칙으로 정한다.
- 방문 숫자는 `site/count.js`가 센다. 뜻과 고치는 법, 관리자 화면은 `tools/count/README.md`.
- 사진은 `site/data/photos.json`에 `{"행사ID":[{"f":"photos/파일.jpg","cr":"출처","u":"출처 주소","w":1200,"h":800}]}`로 적는다. 셋이 넘으면 '이미지로 보는 뉴스' 칸이 열리고, 커버 기사에 나온 행사의 사진이 있으면 커버에도 쓴다. 이용 조건이 확인된 사진만 넣는다.
- 앞에 둘 큰 전시는 `site/data/hot.json`에 `{"asof":"2026-12-22","items":[{"id":"행사ID","why":"고른 이유 한 줄","u":"근거 주소"}]}`로 적는다. 앞에 적은 것부터 '이번 주 추천' 여섯 칸과 찾기의 전시 '추천 순'에 먼저 나온다. 끝난 전시는 저절로 빠지고, 사진이나 포스터가 있는 전시가 먼저다. 이유는 카드와 상세 창에 그대로 보인다.
- 기사 창은 위쪽 막대와 글 끝에서 닫는다. 기사에서 연 행사 상세를 닫으면 읽던 자리로 돌아간다.
- 움직이는 화면은 `site/stage.js`가 맡는다: `Stage.cover`(커버), `Stage.mount`(이미지로 보는 뉴스), `Stage.accordion`(기획기사). 작은 우주의 `stage.js`와 같은 파일이니 함께 고친다. 고치면 index.html의 `stage.js?v=` 숫자를 올린다. 움직임 줄이기 설정에서는 저절로 넘어가지 않는다.
- 찾기에 동네 이름을 치면 그 동네가 든 권역이 나온다. 규칙은 `dong.js`(두 저장소가 같은 파일), 이름표는 `data/dong.json`(작은 우주 저장소의 `tools/gen_dong.py`로 만든다). 화면 안내 문구는 존댓말로 쓴다.
- 찾기는 이번 주 목록 뒤에 다음 번호의 `data/all_No.XX.json`을 없을 때까지 다섯 개까지 읽어 합친다(번호가 이어져야 한다). 같은 id는 한 번만 보이고, 주마다 다른 시간표는 그 주 월요일별로 둔다. 새 주의 파일을 올리면 날짜 단추가 저절로 는다.
