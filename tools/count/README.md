# 방문 숫자 세기와 관리자 화면

- 관리자 화면: https://culture-count.formingbooth.workers.dev/ci (컬처 인덱스), `/su` (작은 우주). 비밀번호 하나를 같이 쓴다.
- 누리집의 `count.js`(두 저장소가 같은 파일)가 숫자를 보내고, Cloudflare 워커 `culture-count`가 D1 데이터베이스 `culture-count`에 더한다.
- 이름, 이메일, 검색어, IP, 이용자 번호를 보내지도 저장하지도 않는다. 이 약속은 두 누리집의 개인정보처리방침 6번에 적혀 있으니, 세는 내용을 바꾸면 방침도 함께 고친다. 같은 이유로 워커의 로그(Observability)는 꺼 둔다.

## 파일
- `worker.js` 서버, `dash.html` 관리자 화면, `schema.sql` 표. `node tools/count/build.mjs`를 돌리면 둘을 합친 `deploy.js`가 나온다.
- 고치면 `deploy.js`를 Cloudflare 편집기에 옮겨 Deploy해야 한다(자동 배포 아님). 워커 설정의 D1 연결 이름은 `DB`다.
- `count.js`를 고치면 두 저장소에 똑같이 넣고 `count.js?v=` 숫자를 올린다. 메인의 칸을 바꾸면 `count.js`의 `PARTS`, `dash.html`의 `PT`, `worker.js`의 `KEYS.s`를 함께 고친다.

## 표 t의 종류(k)
| k | 뜻 |
|---|---|
| v, u | 방문(들어온 곳. 주소의 utm_source, 앞 사이트, 앱 안의 브라우저 이름 순서로 정한다), 방문자(new 처음, back 다시). 방문자는 기기마다 하루 한 번 |
| p | 화면. n은 그 화면을 본 방문 수, s는 보고 있던 초 |
| x | 마지막 화면. 들어오면 +1, 다른 화면으로 옮기면 -1이라 합이 곧 나간 횟수다 |
| s | 메인의 칸. n은 거기까지 내려온 방문 수, s는 초 |
| r, b, o, g | 기사 끝까지 읽음, 행사·기사에서 바깥 링크 누름, 바깥 사이트별 누름, 메일 신청 단추 |
| h, dev | 들어온 시각, 기기 |

화면 이름표: `home` 메인, `all` 찾기, `a:No.03-cover` 기사, `e:행사ID` 행사 상세, `p:이름` 정책 화면.

## 비밀번호를 잊었을 때
Cloudflare의 D1 콘솔에서 아래를 차례로 실행하고, 나온 값을 `/ci#값`으로 열면 새로 정할 수 있다. 값은 한 번 쓰면 사라진다. 저장소에 적지 말 것.
```sql
DELETE FROM meta WHERE k IN ('pw','salt');
INSERT OR REPLACE INTO meta VALUES ('code', lower(hex(randomblob(16))));
SELECT v FROM meta WHERE k='code';
```
