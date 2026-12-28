/* 주간 맞춤 메일 (컬처 인덱스 · 작은 우주)
 * 매체 구글 계정에서 따로 돌린다. 두 파일은 SITE 한 줄만 다르다.
 *   컬처 인덱스: cultureindex.kr@gmail.com / 작은 우주: smalluniverse.kr@gmail.com
 * 다른 계정(포밍부스 등)에 붙여 넣으면 mlGuard_ 가 발송을 막는다.
 * 처음 한 번: setupMail() 실행 → 구독자 시트와 목요일 8시 발송을 만든다. 그다음 '배포 > 새 배포 > 웹 앱'(실행: 나, 액세스: 모든 사용자).
 * 코드를 고치면: 편집기에 붙여 넣고 저장 → '배포 > 배포 관리 > 수정 > 새 버전'(주소가 바뀌지 않는다).
 * 시트 '구독자': 이메일 | 매체 | 지역 | 관심 | 상태 | 토큰 | 신청일 | 확인일 | 마지막 발송 | 발송 수
 */
var SITE = 'ci';
var TZ = 'Asia/Seoul';
var ML = {
  ci: { name: '컬처 인덱스', site: 'https://cultureindex.co.kr', color: '#1d3df2', mail: 'cultureindex.kr@gmail.com', unit: '편' },
  su: { name: '작은 우주', site: 'https://smalluniverse.co.kr', color: '#EF7D3C', mail: 'smalluniverse.kr@gmail.com', unit: '곳' }
};
var ML_PUB = '경험제작소 쿠키';
var SUB_HEAD = ['이메일', '매체', '지역', '관심', '상태', '토큰', '신청일', '확인일', '마지막 발송', '발송 수'];
var CI_INT = ['음악', '연극·뮤지컬', '무용', '전시', '축제', '행사', '기타'];
var SU_AGE = { a0: '영유아 0–4세', a1: '유치 5–7세', a2: '초등', a3: '중학' };
var SU_OLD = { '영유아': 'a0', '유치': 'a1', '초등': 'a2', '중학': 'a3' };   // 예전에 이름으로 저장된 값

function fmt_(d) { return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }
function addDays_(d, n) { return new Date(d.getTime() + n * 86400000); }
function mlToday_() { return fmt_(new Date()); }
function mlNow_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function mlTime_(s) { return new Date(String(s).replace(' ', 'T') + ':00+09:00').getTime(); }
function mlEsc_(x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function mlGuard_() {
  var me = Session.getEffectiveUser().getEmail();
  if (me !== ML[SITE].mail) throw new Error(ML[SITE].name + ' 메일은 ' + ML[SITE].mail + ' 계정에서만 보냅니다. 지금 계정: ' + me);
}
/* 메일에서 온 방문을 셀 수 있게 우리 홈페이지 주소에 utm_source=mail을 붙인다. 구독 확인·해지 주소와 그림은 그대로 둔다 */
function mlFrom_(html) {
  return html.replace(/href="(https:\/\/(?:cultureindex|smalluniverse)\.co\.kr(?!\/mail\/)[^"#?]*)(\?[^"#]*)?/g, function (_, u, q) { return 'href="' + u + (q ? q + '&amp;' : '?') + 'utm_source=mail'; });
}
function mlSend_(to, subject, html) {
  mlGuard_();
  MailApp.sendEmail({ to: to, subject: subject, htmlBody: mlFrom_(html), name: ML[SITE].name, replyTo: ML[SITE].mail });
}

/* ---------- 지역 판별 (홈페이지 index.html과 같은 규칙. 홈페이지를 고치면 여기도 고친다) ---------- */
var MEGU=['동대문','서대문','영등포','강남','강동','강북','강서','관악','광진','구로','금천','노원','도봉','동작','마포','서초','성동','성북','송파','양천','용산','은평','종로','중랑','중구'];
var MEVGU=[[/예술의전당/,'서초'],[/세종문화회관|성균소극장|북촌창우극장|경복궁아트홀|대학로|혜화|아르코|마로니에/,'종로'],[/국립극장|남산국악당|명동|정동|서울시청|덕수궁/,'중구'],[/꿈의숲아트센터/,'강북'],[/어린이대공원|능동|나루아트센터|유니버설아트센터/,'광진'],[/롯데월드|샤롯데|올림픽공원|잠실/,'송파'],[/국립중앙박물관|블루스퀘어|한남/,'용산'],[/홍대|합정|상암|망원/,'마포'],[/광림아트센터|건설회관|코엑스|삼성동|선릉/,'강남'],[/서울라이티움|서울숲|성수/,'성동'],[/영산아트홀|여의도|문래/,'영등포'],[/마곡|LG아트센터 서울/,'강서'],[/천호/,'강동'],[/신림/,'관악'],[/노원|상계/,'노원'],
[/링크아트센터|링크더스페이스|나인진홀|봄날아트홀|스케치홀|서연아트홀|유니플렉스|여행자극장|설렘아트홀|서울연극창작센터|레드루즈|라온씨어터|씨어터조이|도토리씨어터|아트포레스트|시윤아트홀|지즐소극장|예스24 ?스테이지|티오엠|예술가의 집|인사아트|아라아트|노화랑|국립현대미술관 서울|국립고궁박물관|서울공예박물관|구름아래소극장|브이씨어터|업스테이지|제이원 씨어터|더 씨어터|한바탕 소극장|동숭|R&J씨어터|씨어터 쿰|소극장 창덕궁|JCC 아트센터|드림아트센터|자유극장|아트원씨어터|대학로|두산아트센터|플러스씨어터|자유소극장|학전|굿씨어터|해오름|열린극장|소극장 혜화당/,'종로'],
[/금호아트홀 연세|연세대학교|이화여자대학교|모두예술극장|신촌/,'서대문'],[/서강대|무신사 개러지/,'마포'],[/롯데콘서트홀/,'송파'],[/국립국악원|반포심산|국립중앙도서관|서초/,'서초'],
[/명보아트홀|충무아트센터|서울시립미술관|CKL스테이지|정동극장/,'중구'],[/일신홀|후암스테이지|용산아트홀/,'용산'],[/KBS스포츠월드|KBS아레나/,'강서'],[/entry55|사당/,'동작'],
[/석관동|국민대학교|미아리|NOL 서경스퀘어|서경대/,'성북'],[/서울대학교/,'관악'],[/뚝섬/,'광진'],[/김근태기념도서관|서울시립 사진미술관|창동/,'도봉'],[/서서울미술관/,'금천'],[/경운박물관|세우아트센터|압구정|청담|도산/,'강남'],
[/안똔체홉|피카소소극장|연우소극장|선돌극장|미마지아트센터|민송아트홀|블라인드아트홀|정극장|보라 ?아트홀|초록씨어터|나온씨어터|파랑씨어터|극장 봄|코델아트홀|플랫폼74|JS아트홀|틴틴홀|하마씨어터|상명아트홀|루미나아트홀|올웨이즈 ?씨어터|제나아트홀|한성아트홀|콘텐츠박스|아스가르드|댕로홀|에이치씨어터|라온아트홀|컬쳐씨어터|뜻밖의 극장|et theatre|큐씨어터|SH아트홀|소극장 공유|명륜아트홀|아루또소극장|예그린씨어터|해피씨어터|비유아트홀|지인시어터|다케이씨어터|서울돈화문국악당|통의동|서울아트센터|옵신 스페이스|부암아트홀/,'종로'],
[/삼일로창고극장|장충체육관|남산골한옥마을/,'중구'],[/산울림소극장|롤링홀|웨스트브릿지|성미산마을극장|상상마당 B4|연남스페이스|CJ아지트 광흥창|맥거핀 서교|채널 1969|클럽 프리버드/,'마포'],
[/한전아트센터/,'서초'],[/GS아트센터|백암아트홀|한국문화의집|KOUS|상상마당 대치/,'강남'],[/현대카드 언더스테이지/,'용산'],[/예스24 라이브홀|세종대학교/,'광진'],
[/삼청각|고려대학교/,'성북'],[/경희대학교|휘경/,'동대문'],[/KBS \[본관\]|KBS홀/,'영등포'],[/연희예술극장/,'서대문']];
var MEZONE={'강북':'종로 중구 용산 성동 광진 동대문 중랑 성북 강북 도봉 노원','강서':'은평 서대문 마포 양천 강서 구로 금천 영등포','강남':'동작 관악 서초 강남','강동':'송파 강동'};
var MEGG = '수원 고양 용인 성남 부천 화성 안산 남양주 안양 평택 시흥 파주 의정부 김포 광명 군포 하남 오산 이천 양주 안성 구리 포천 의왕 양평 여주 동두천 과천 가평 연천 광주'.split(' ');
var MLREG = '서울 경기 인천 부산 대구 광주·전남 대전 울산 세종 강원 충북 충남 전북 경북 경남 제주'.split(' ');
function mlFix_(r) { r = String(r || ''); return /전남광주|광주·전남|^광주$|^전남$|광주광역/.test(r) ? '광주·전남' : r; }
function mlGu_(c, v) {
  var t = (String(c || '') + ' ' + String(v || '')).replace(/^서울\s*/, '');
  for (var i = 0; i < MEGU.length; i++) if (t.indexOf(MEGU[i]) >= 0) return MEGU[i];
  for (var j = 0; j < MEVGU.length; j++) if (MEVGU[j][0].test(t)) return MEVGU[j][1];
  return '';
}
function mlZone_(c, v) { var g = mlGu_(c, v); if (!g) return ''; for (var z in MEZONE) if (MEZONE[z].split(' ').indexOf(g) >= 0) return z; return ''; }
function mlGg_(c, v) { var t = String(c || '') + ' ' + String(v || ''); for (var i = 0; i < MEGG.length; i++) if (t.indexOf(MEGG[i]) >= 0) return MEGG[i]; return ''; }
function mlRegOk_(key, r, c, v) {
  if (!key) return true; var p = key.split(':');
  if (mlFix_(r) !== p[0]) return false; if (!p[1]) return true;
  if (p[0] === '서울') return mlZone_(c, v) === p[1];
  if (p[0] === '경기') return mlGg_(c, v) === p[1];
  return true;
}
function mlRegLabel_(key) { if (!key) return '전국'; var p = key.split(':'); return p[1] ? p[0] + ' ' + p[1] : p[0]; }   // mail_notes.json의 지역 이름
function mlRegName_(key) { if (!key) return '전국'; var p = key.split(':'); return !p[1] ? p[0] : p[0] === '서울' ? '서울 ' + p[1] + '권' : p[1]; }   // 메일에 보이는 이름
function mlRegClean_(s) {   // 신청 값은 아는 지역만 받는다
  var p = String(s || '').split(':');
  if (MLREG.indexOf(p[0]) < 0) return '';
  if (p[1] && !(p[0] === '서울' ? MEZONE[p[1]] : p[0] === '경기' && MEGG.indexOf(p[1]) >= 0)) return p[0];
  return p[1] ? p[0] + ':' + p[1] : p[0];
}
function mlInts_(m, s) {
  return String(s || '').split(',').map(function (k) { k = k.trim(); return m === 'su' ? (SU_OLD[k] || k) : k; })
    .filter(function (k) { return m === 'su' ? SU_AGE[k] : CI_INT.indexOf(k) >= 0; });
}
function interestLabel_(m, s) {
  var a = mlInts_(m, s);
  return m === 'su' ? (a.length ? a.map(function (k) { return SU_AGE[k]; }).join(', ') : '모든 나이') : (a.length ? a.join(', ') : '공연·전시 전체');
}

/* ---------- 구독자 시트 ---------- */
function subBook_() {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('SUB_BOOK');
  if (id) return SpreadsheetApp.openById(id);   // 잠깐 못 열어도 새 시트를 만들지 않는다(구독자가 갈라지지 않게)
  var ss = SpreadsheetApp.create(ML[SITE].name + ' 메일 구독자'); P.setProperty('SUB_BOOK', ss.getId());
  ss.getSheets()[0].setName('구독자'); ss.insertSheet('발송 기록').appendRow(['시각', '구분', '내용']); return ss;
}
function subSheet_() {
  var ss = subBook_(), sh = ss.getSheetByName('구독자') || ss.insertSheet('구독자');
  if (String(sh.getRange(1, 1).getValue()) !== SUB_HEAD[0]) {
    if (sh.getLastRow() > 0) sh.insertRowBefore(1);
    sh.getRange(1, 1, 1, SUB_HEAD.length).setValues([SUB_HEAD]); sh.setFrozenRows(1);
  }
  return sh;
}
function subRows_() { var sh = subSheet_(), n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, SUB_HEAD.length).getValues(); }
function findTok_(t) {
  if (!t) return null; var rows = subRows_();
  for (var i = 0; i < rows.length; i++) if (rows[i][5] === t) return { i: i, r: rows[i] };
  return null;
}
function mlLog_(k, msg) { subBook_().getSheetByName('발송 기록').appendRow([mlNow_(), k, msg]); }
function mlLocked_(fn) { var l = LockService.getScriptLock(); l.waitLock(20000); try { return fn(); } finally { SpreadsheetApp.flush(); l.releaseLock(); } }

/* ---------- 웹 앱: 신청 → 확인 메일 → 확인 → 구독 / 수신거부 ---------- */
function mlJson_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doPost(e) {
  try { return mlJson_(subscribe_((e && e.parameter) || {})); } catch (err) { return mlJson_({ ok: false, msg: '잠시 뒤 다시 신청해 주세요.' }); }
}
function doGet(e) {
  var p = (e && e.parameter) || {}, o;
  if (p.a === 'confirm') o = confirm_(p.t);
  else if (p.a === 'unsub') o = unsub_(p.t);
  else if (p.a === 'preview') {
    var row = ['', SITE, mlRegClean_(p.reg), String(p.i || ''), '구독', 'PREVIEW', '', '', '', 0], M = mlMake_(row, mlWeek_(SITE));
    return HtmlService.createHtmlOutput(M.html).setTitle(M.subject);
  } else o = { title: '주간 맞춤 메일', msg: '메일은 홈페이지에서 신청하실 수 있습니다.' };
  if (p.j) return mlJson_(o);
  var s = ML[SITE];
  return HtmlService.createHtmlOutput('<div style="max-width:520px;margin:12vh auto;padding:0 20px;font-family:sans-serif;line-height:1.7;color:#171717"><p style="font-weight:900;font-size:20px;color:' + s.color + '">' + s.name + '</p><h1 style="font-size:26px;margin:8px 0 12px">' + o.title + '</h1><p>' + o.msg + '</p><p><a target="_top" href="' + s.site + '" style="color:' + s.color + ';font-weight:800">' + s.name + ' 바로가기 →</a></p></div>')
    .setTitle(o.title).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function subscribe_(p) {
  if (p.hp) return { ok: true, msg: '확인 메일을 보냈습니다.' };   // 봇 차단용 빈 칸
  var email = String(p.email || '').trim().toLowerCase(), m = SITE;
  if (!/^[a-z0-9][^\s@,;<>"']*@[^\s@,;<>"']+\.[^\s@,;<>"']{2,}$/.test(email) || email.length > 120) return { ok: false, msg: '이메일 주소를 다시 확인해 주세요.' };
  if (String(p.agree) !== '1') return { ok: false, msg: '메일을 보내 드리려면 동의가 필요합니다. 동의 칸을 눌러 주세요.' };
  var reg = mlRegClean_(p.reg), ints = mlInts_(m, p.i).join(',');
  return mlLocked_(function () {
    var sh = subSheet_(), rows = subRows_(), row = -1, tok = Utilities.getUuid().replace(/-/g, ''), now = mlNow_();
    for (var i = 0; i < rows.length; i++) if (rows[i][0] === email && rows[i][1] === m) { row = i; break; }
    if (row < 0) sh.appendRow([email, m, reg, ints, '대기', tok, now, '', '', 0]);
    else {
      var on = rows[row][4] === '구독';
      if (!on && rows[row][6] && Date.now() - mlTime_(rows[row][6]) < 10 * 60000) return { ok: true, msg: '확인 메일을 이미 보냈습니다. 스팸함까지 확인해 주세요.' };
      sh.getRange(row + 2, 3, 1, 5).setValues([[reg, ints, on ? '구독' : '대기', tok, now]]);
      if (on) { sendNote_(email, reg, ints, tok, true); return { ok: true, msg: '조건을 바꿨습니다. 다음 메일부터 새 조건으로 보내 드립니다.' }; }
    }
    sendNote_(email, reg, ints, tok, false);
    return { ok: true, msg: '확인 메일을 보냈습니다. 메일 속 버튼을 누르면 구독이 시작됩니다.' };
  });
}
function confirm_(t) {
  return mlLocked_(function () {
    var f = findTok_(t); if (!f) return { title: '지금은 쓸 수 없는 링크입니다', msg: '이미 처리됐거나 오래된 링크입니다. 홈페이지에서 다시 신청하실 수 있습니다.' };
    if (f.r[4] !== '구독') { subSheet_().getRange(f.i + 2, 5).setValue('구독'); subSheet_().getRange(f.i + 2, 8).setValue(mlNow_()); }
    return { m: SITE, title: '구독을 시작했습니다', msg: '매주 목요일 아침 8시에 <b>' + mlEsc_(mlRegName_(f.r[2]) + ' · ' + interestLabel_(SITE, f.r[3])) + '</b> 소식을 골라 보내 드립니다. 메일 맨 아래에서 언제든 조건을 바꾸거나 그만 받으실 수 있습니다.' };
  });
}
function unsub_(t) {
  return mlLocked_(function () {
    var f = findTok_(t); if (!f) return { title: '이미 구독을 해지하셨습니다', msg: '앞으로 메일을 보내 드리지 않습니다.' };
    subSheet_().deleteRow(f.i + 2);   // 수신거부 즉시 이메일·설정을 지운다
    return { m: SITE, title: '구독을 해지했습니다', msg: '이메일 주소와 고르신 조건을 모두 지웠습니다. 그동안 읽어 주셔서 고맙습니다.' };
  });
}
function mlLinks_(m, reg, ints, tok) {
  var s = ML[m], ok = s.site + '/mail/ok.html', a = mlInts_(m, ints);   // 구글 다중 로그인 오류를 피하려고 홈페이지 페이지를 거친다
  var q = '?reg=' + encodeURIComponent(reg) + (m === 'su' ? '&age=' + encodeURIComponent(a[0] || '') : '&g=' + encodeURIComponent(a.join(',')));
  return { unsub: ok + '?a=unsub&t=' + tok, confirm: ok + '?a=confirm&t=' + tok, setting: s.site + '/' + q + '#mail', site: s.site + '/' + q };
}
function sendNote_(email, reg, ints, tok, changed) {
  var s = ML[SITE], L = mlLinks_(SITE, reg, ints, tok), cond = '<b>' + mlEsc_(mlRegName_(reg) + ' · ' + interestLabel_(SITE, ints)) + '</b>';
  var h = changed
    ? '<div style="font-size:24px;font-weight:900;line-height:1.35">메일 조건을 바꿨습니다</div><p style="font-size:16px;line-height:1.8">새 조건: ' + cond + '<br>다음 목요일 메일부터 이 조건으로 보내 드립니다.</p>'
    : '<div style="font-size:24px;font-weight:900;line-height:1.35">버튼을 누르면 구독이 시작됩니다</div><p style="font-size:16px;line-height:1.8">신청한 조건: ' + cond + '<br>매주 목요일 아침 8시에 이번 주말 소식을 골라 보내 드립니다.</p>' + vBtn_(L.confirm, '구독 확인하기', s.color)
      + '<p style="font-size:13px;line-height:1.7;color:#777">직접 신청하지 않으셨다면 이 메일은 무시하셔도 됩니다. 버튼을 누르지 않으시면 메일을 보내 드리지 않습니다.</p>';
  mlSend_(email, '[' + s.name + '] ' + (changed ? '맞춤 메일 조건을 바꿨습니다' : '주간 맞춤 메일 구독을 확인해 주세요'), vShell_(vRow_(h, 30), changed ? L : null));
}

/* ---------- 이번 주 자료 ---------- */
function mlFetch_(url) { var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true }); if (r.getResponseCode() !== 200) throw new Error(url + ' ' + r.getResponseCode()); return JSON.parse(r.getContentText()); }
function mlTry_(url, dflt) { try { return mlFetch_(url); } catch (e) { return dflt; } }
function mlId_(id) { return String(id || '').split('@')[0]; }
function mlOk_(x) { return x && !/확인 필요|미정/.test(x) ? String(x) : ''; }
function mlWeek_(m) {
  var s = ML[m], D = s.site + '/data/', t = mlToday_();
  var iss = (mlFetch_(D + 'issues.json').issues || []).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  var pick = iss.filter(function (x) { return x.date >= t; })[0], late = !pick;
  if (late) pick = iss[iss.length - 1];   // 다음 호가 아직 없으면 마지막 호 목록에서 끝나지 않은 것만 보낸다
  if (!pick) throw new Error('호 목록이 비었습니다');
  var now = new Date(), wd = (Number(Utilities.formatDate(now, TZ, 'u')) || 7) % 7, sat = late ? fmt_(addDays_(now, wd === 0 ? -1 : 6 - wd)) : pick.date;
  var j = mlFetch_(D + 'all_' + pick.no + '.json'), one = mlTry_(D + pick.no + '.json', {}), photos = mlTry_(D + 'photos.json', {}), items = [];
  if (m === 'ci') {
    (j.rows || []).forEach(function (r) { var o = {}; j.cols.forEach(function (k, i) { o[k] = r[i]; }); items.push({ id: o.id, n: o.t, g: o.g, r: mlFix_(o.r), c: o.c, v: o.v, tm: o.tm, dy: o.dy, p: mlOk_(o.p), age: mlOk_(o.age), u: o.u, sd: o.sd, ed: o.ed, img: o.pi || '' }); });
  } else {
    (j.ev || []).forEach(function (e) { items.push({ id: e.id, n: e.n, g: e.g, r: mlFix_(e.r), c: e.c, v: e.v, tm: (e.t || []).join(', '), p: e.free ? '무료' : mlOk_(e.p), age: mlOk_(e.a) || (e.agel || []).join('·'), ages: e.ages || [], kind: e.kind, apply: mlOk_(e.apply), u: e.u, sd: e.sd, ed: e.ed, img: e.img ? s.site + '/' + e.img : (e.pi || '') }); });
  }
  var ev = {}; (one.ev || []).forEach(function (e) { ev[mlId_(e.id)] = e; });
  items.forEach(function (it) {
    var k = mlId_(it.id), e = ev[k], ph = (photos[k] || []).filter(function (p) { return p.w >= 480; })[0];
    if (ph) { it.ph = s.site + '/' + ph.f; it.cr = String(ph.cr || ''); }
    if (e) { it.pick = true; it.txt = polite(mlPara_(e.b, 2)); it.why = polite(e.why); if (!it.img && e.img) it.img = s.site + '/' + e.img; }
  });
  if (m === 'ci') {
    var hot = {}; (mlTry_(D + 'hot.json', {}).items || []).forEach(function (x, i) { hot[mlId_(x.id)] = { i: i, why: x.why }; });
    items.forEach(function (it) { var h = hot[mlId_(it.id)]; it.kid = mlKid_(it.n, it.v, it.age, it.g); if (h) { it.hot = h.i; it.hw = polite(h.why); } });
  }
  var feed = (mlTry_(D + 'feed.json', {}).items || []).filter(function (x) { return x.img && (!x.at || x.at <= mlNow_()); });
  return { no: pick.no, date: sat, late: late, items: mlDedup_(items), feed: feed, notes: mlTry_(D + 'mail_notes.json', {}) };
}
function vApply_(s) { return String(s).replace(/\d{4}-(\d{1,2})-(\d{1,2})/g, function (_, a, b) { return +a + '월 ' + +b + '일'; }); }
function polite(s){
 var ADJ=/(다르|크|바쁘|하|쁘|프|빠르|이르|흐르|느리|비싸|싸|아니|시|되)$/,NI=/(놀이|어린이|아이|나들이|차이|사이|종이|높이|길이|이야기|먹이|맞이)$/;
 function end(w){
  var c=w.charCodeAt(w.length-1)-44032,j=c%28,h=w.slice(0,-1);
  if(c<0||c>11171)return w+'입니다';
  if(/아니$/.test(w))return h+'닙니다';
  if(/(니|마|보|바)$/.test(w))return w+'다';
  if(/(확인|문의)한$/.test(w))return h+'해 주세요';
  if(/챙긴$/.test(w))return h+'겨 주세요';
  if(j==4)return /[는]$/.test(w)&&w.length>1?h+'습니다':h+String.fromCharCode(44032+c+13)+'니다';
  if(j==8)return h+String.fromCharCode(44032+c+9)+'니다';
  if(j)return w+'습니다';
  if(NI.test(w))return w+'입니다';
  if(/이$/.test(w))return h+'입니다';
  if(ADJ.test(w)&&!/(행사|역사|전시|다시|동시|도시)$/.test(w))return h+String.fromCharCode(44032+c+17)+'니다';
  return w+'입니다';
 }
 return String(s==null?'':s).split(/("[^"]*"|“[^”]*”|‘[^’]*’|'[^']*'|〈[^〉]*〉|《[^》]*》|<[^>]*>)/).map(function(x,i){
  return i%2?x:x.replace(/^(이)?다(?=[.!](?:\s|$)|$)/,i?'입니다':'$&').replace(/([가-힣A-Za-z0-9%㎡]+)다(?=[.!](?:\s|$)|$)/g,function(_,w){return end(w)}).replace(/누리집이(?=\s)/g,'홈페이지가').replace(/누리집은/g,'홈페이지는').replace(/누리집을/g,'홈페이지를').replace(/누리집으로/g,'홈페이지로').replace(/누리집/g,'홈페이지');
 }).join('');
}
function mlPara_(b, n) {   // 이번 호 소개글에서 앞 문장만
  var t = String(b || '').split(/<br\s*\/?>/)[0].replace(/<[^>]+>/g, '').trim(), a = t.match(/[^.]+(?:\.(?!\s|$)[^.]*)*\.(?=\s|$)/g);
  return a ? a.slice(0, n).join('').trim() : t;
}
/* 출처가 달라 제목 표기만 다른 같은 공연을 하나로 합친다. 사진 있는 쪽을 남기고 빈 칸은 다른 쪽 값으로 채운다. */
function mlKey_(it) {
  var core = function (x, n) { return String(x || '').toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]|<[^>]*>|＜[^＞]*＞|〈[^〉]*〉|사단법인/g, '').replace(/[^0-9a-z가-힣]/g, '').replace(/^\d+/, '').replace(/20\d\d/g, '').slice(0, n); };
  return core(it.v, 4) + '|' + it.sd + '|' + it.ed + '|' + core(it.n, 6);
}
function mlNorm_(x) { return String(x || '').toLowerCase().replace(/^\s*(\[[^\]]*\]\s*)+/, '').replace(/&[a-z]+;|사단법인|\(사\)|20\d\d|\d+월|크리스마스|콘서트|공연|서울|경기/g, '').replace(/[^0-9a-z가-힣]/g, ''); }
function mlLcs_(x, y) { var b = 0, p = new Array(y.length + 1).fill(0); for (var i = 0; i < x.length; i++) { var q = new Array(y.length + 1).fill(0); for (var j = 0; j < y.length; j++) if (x[i] === y[j]) { q[j + 1] = p[j] + 1; if (q[j + 1] > b) b = q[j + 1]; } p = q; } return b; }
function mlSame_(a, b) {
  var x = mlNorm_(a.n), y = mlNorm_(b.n); if (Math.min(x.length, y.length) < 6) return x === y;
  var dx = x.match(/(\d+)$/), dy = y.match(/(\d+)$/); if (dx && dy && dx[1] !== dy[1]) return false;
  return mlLcs_(x, y) >= Math.max(7, Math.min(x.length, y.length) * 0.6);
}
function mlDedup_(items) {
  var grp = {}, out = [];
  items.forEach(function (it) {
    var g = mlKey_(it).split('|').slice(0, 3).join('|'), L = grp[g] || (grp[g] = []), o = null;
    for (var i = 0; i < L.length; i++) if (mlKey_(L[i]) === mlKey_(it) || mlSame_(L[i], it)) { o = L[i]; break; }
    if (!o) { L.push(it); out.push(it); return; }
    if ((!o.img && it.img) || (!o.pick && it.pick)) { out[out.indexOf(o)] = it; L[L.indexOf(o)] = it; var t = o; o = it; it = t; }
    for (var f in it) if (o[f] === '' || o[f] == null) o[f] = it[f];
  });
  return out;
}
function mlCat_(g) { return /음악|클래식|국악|대중/.test(g) ? '음악' : CI_INT.indexOf(g) >= 0 ? g : '기타'; }
function vDays_(x) { return (x.sd && x.ed) ? Math.round((new Date(x.ed) - new Date(x.sd)) / 864e5) + 1 : 0; }
function mlRank_(it, W) {   // 0 이번 주 시작 · 1 이번 주 끝 · 2 진행 중 · 3 오래 여는 곳
  if (it.ed && it.ed >= W.mon && it.ed <= W.sun && vDays_(it) >= 7) return 1;
  if (it.sd && it.sd >= W.mon && it.sd <= W.sun) return 0;
  return vDays_(it) > 90 || !it.ed ? 3 : 2;
}
function mlFits_(m, it, ints) {
  if (!ints.length) return true;
  return m === 'ci' ? ints.indexOf(mlCat_(it.g)) >= 0 : (it.ages || []).some(function (a) { return ints.indexOf(a) >= 0; });
}
/* 컬처 인덱스는 20~40대 관객이 먼저 본다. 어린이·가족 행사인지 가린다(홈페이지 index.html의 kidShow와 같은 규칙. 함께 고친다) */
function mlKid_(n, v, a, g) {
  var name = String(n || ''), age = String(a || ''), y = age.match(/(\d+)\s*세/), mo = age.match(/(\d+)\s*개월\s*(이상|~|부터)/), stage = /연극|뮤지컬|기타|축제|행사/.test(g || '');
  if (/난타|점프 JUMP|페인터즈/.test(name)) return false;
  if (/어린이|유아|아동|키즈|가족 ?뮤지컬|가족 ?공연|인형극|아기상어|핑크퐁|베베핀|티니핑|시크릿쥬쥬|로보카|옥토넛|뽀로로|포켓몬|겨울왕국/.test(name)) return true;
  if (/어린이|키즈|유아(?!트)|상상나라|아이들극장|키움센터/.test(String(v || '').replace(/어린이대공원/g, ''))) return true;
  if (/어린이|유아|영아|초등학생 동반/.test(age) && !/^전|성인[,(\s]|청소년|누구나|제한없음|무료/.test(age)) return true;
  if (/^\D*\d+\s*~\s*([1-9]|1[0-3])\s*세/.test(age)) return true;
  if (/전시/.test(g || '')) return false;
  if (mo) return +mo[1] <= (stage ? 48 : 30);
  if (stage && y && +y[1] <= 4) return true;
  return stage && !(y && +y[1] >= 7) && /산타|루돌프|호두까기|백설공주|피노키오|돼지|빨간 ?모자|브레멘|신데렐라|인어공주|피터팬|오즈의|동화|성냥팔이|미녀와 야수|앨리스|달샤베트|알사탕|스크루지|눈의 여왕|로봇특공대|다이노|공룡|버블|똥/.test(name);
}
var ML_NEAR = [['서울', '경기', '인천'], ['부산', '울산', '경남'], ['대구', '경북'], ['대전', '세종', '충남', '충북'], ['광주·전남', '전북']];
/* 고른 지역에 성인 관객이 볼 것이 적을 때 가까운 지역에서 채운다. 화제의 전시(hot.json), 이번 호 추천, 곧 끝나는 것 차례 */
function mlNearFor_(m, sub, wk, n) {
  if (n < 1 || !sub[2]) return [];
  var ints = mlInts_(m, sub[3]), t = mlToday_(), sat = new Date(wk.date + 'T00:00:00+09:00'), W = { mon: fmt_(addDays_(sat, -5)), sun: fmt_(addDays_(sat, 1)) }, me = sub[2].split(':')[0];
  var G = ML_NEAR.filter(function (a) { return a.indexOf(me) >= 0; })[0] || [me];
  return wk.items.filter(function (it) {
    return !it.kid && (it.hot != null || it.pick || /^KOPIS-/.test(it.id) && vDays_(it) >= 14) && (it.ph || it.img) && G.indexOf(it.r) >= 0 && !(it.ed && it.ed < t) && !(it.sd && it.sd > W.sun) && !mlRegOk_(sub[2], it.r, it.c, it.v) && mlFits_(m, it, ints);
  }).map(function (it) { it.rk = mlRank_(it, W); return it; }).sort(function (a, b) { return (a.hot == null ? 99 : a.hot) - (b.hot == null ? 99 : b.hot) || (!!b.pick) - (!!a.pick) || a.rk - b.rk || String(a.n).localeCompare(String(b.n)); }).slice(0, n);
}
function mlPickFor_(m, sub, wk) {
  var ints = mlInts_(m, sub[3]), t = mlToday_(), sat = new Date(wk.date + 'T00:00:00+09:00'), W = { mon: fmt_(addDays_(sat, -5)), sun: fmt_(addDays_(sat, 1)) };
  var L = wk.items.filter(function (it) {
    if (it.ed && it.ed < t) return false;
    if (it.kind !== '참여·모집' && it.sd && it.sd > W.sun) return false;
    return mlRegOk_(sub[2], it.r, it.c, it.v) && mlFits_(m, it, ints);
  });
  L.forEach(function (it) { it.rk = mlRank_(it, W); });
  return L.sort(function (a, b) { return (a.rk - b.rk) || ((!!b.img) - (!!a.img)) || String(a.n).localeCompare(String(b.n)); });
}
function mlImgOk_(u) {   // 안 열리는 그림은 메일에 넣지 않는다. 메일에 실제로 싣는 것만 확인한다
  if (!u) return false; var c = CacheService.getScriptCache(), k = 'img' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, u)), v = c.get(k);
  if (v) return v === '1';
  var ok = false; try { var r = UrlFetchApp.fetch(u, { muteHttpExceptions: true }), h = r.getHeaders(); ok = r.getResponseCode() === 200 && /image/.test(String(h['Content-Type'] || h['content-type'] || '')); } catch (e) {}
  c.put(k, ok ? '1' : '0', 21600); return ok;
}

/* ---------- 메일 모양 ---------- */
var VF = "font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;word-break:keep-all;";
function vRow_(html, top) { return '<tr><td style="background:#fff;padding:' + (top || 0) + 'px 26px 4px;' + VF + 'color:#171717">' + html + '</td></tr>'; }
function vHead_(t, color) { return '<div style="font-size:21px;line-height:1.3;font-weight:900;letter-spacing:-.5px;color:#171717;border-top:3px solid ' + color + ';padding-top:14px">' + t + '</div>'; }
function vBtn_(href, t, color) { return '<a href="' + mlEsc_(href) + '" style="display:inline-block;margin-top:14px;background:' + color + ';color:#fff;font-size:15px;font-weight:800;text-decoration:none;padding:12px 18px">' + t + '</a>'; }
function vWide_(u) { return '<img src="' + mlEsc_(u) + '" width="588" style="display:block;width:100%;max-width:588px;height:auto;border:0" alt="">'; }
/* object-fit을 못 쓰는 메일 앱에서도 찌그러지지 않게, 그림은 가로만 정하고 바깥 상자에서 자른다. */
function vCrop_(u, w, h, wide) {
  return '<div style="' + 'width:' + (wide ? '100%' : w + 'px') + ';max-height:' + h + 'px;overflow:hidden"><img src="' + mlEsc_(u) + '" width="' + w + '" style="display:block;width:' + (wide ? '100%' : w + 'px') + ';height:auto;border:0" alt=""></div>';
}
function vName_(x) { return String(x.n).replace(/&lsquo;|&rsquo;|&#39;/g, '’').replace(/&ldquo;|&rdquo;/g, '”').replace(/&lt;/g, '〈').replace(/&gt;/g, '〉').replace(/&amp;/g, '&').replace(/\s*\[[^\]]*\]\s*$/, '').trim(); }
function vD_(s) { return Number(s.slice(5, 7)) + '월 ' + Number(s.slice(8)) + '일(' + '일월화수목금토'[new Date(s + 'T12:00:00Z').getUTCDay()] + ')'; }
function vWhen_(x) { return !x.sd ? '' : !x.ed ? vD_(x.sd) + '부터' : x.ed === x.sd ? vD_(x.sd) : vDays_(x) > 60 ? vD_(x.ed) + '까지' : vD_(x.sd) + '~' + vD_(x.ed); }
function vPrice_(p) { p = String(p || ''); if (p.length <= 60) return p; var a = p.split(/,\s+|\s*\/\s*/), o = a[0]; for (var i = 1; i < a.length && (o + a[i]).length < 50; i++) o += ', ' + a[i]; return o.slice(0, 80) + ' 등'; }
function vPlace_(x) { var v = String(x.v || ''), c = String(x.c || x.r || ''); return v.indexOf(c) >= 0 ? v : [c, v].filter(String).join(' '); }
function vShut_(a) {   // 신청 마감일이 지났는지. 마감일이 분명할 때만 거른다
  var y = mlToday_(), e = String(a).split('~')[1] || '', d = e.match(/(?:(20\d\d)-)?(\d\d)-(\d\d)/), b = String(a).match(/(20\d\d)-(\d\d)/);
  if (!d || !b) return false; var yr = d[1] || (d[2] < b[2] ? Number(b[1]) + 1 : b[1]); return yr + '-' + d[2] + '-' + d[3] < y;
}
function vFact_(x) {   // 소개글이 없는 곳은 자료에 있는 사실만 쓴다
  var w = [], n = vDays_(x);
  if (n === 1) w.push(vD_(x.sd) + ' 하루만 엽니다.');
  else if (x.rk === 1) w.push(vD_(x.ed) + '에 끝납니다.');
  else if (n > 1 && n <= 4) w.push(n + '일 동안만 엽니다.');
  else if (x.rk === 0) w.push(vD_(x.sd) + '에 시작합니다.');
  else if (x.ed && n <= 90) w.push(vD_(x.ed) + '까지 이어집니다.');
  if (/^(전석\s*)?무료/.test(x.p || '')) w.push('무료입니다.');
  return w.join(' ');
}
function vOn_(x, d) {   // 그날 여는지, 몇 시인지. 요일별 자료가 있으면 그것을 따른다
  if ((x.sd && x.sd > d.iso) || (x.ed && x.ed < d.iso)) return null;
  var dy = x.dy || [], known = dy.some(function (t) { return t && t !== '·' && t !== '휴관'; });
  if (known) { var t = dy[d.i]; return !t || t === '휴관' ? null : t === '·' ? '' : t.replace(/,\s*/g, ' · '); }
  return d.i === 5 && x.tm ? x.tm.replace(/,\s*/g, ' · ') : '';   // tm은 토요일 시각이다
}
function vFoot_(L) {
  var s = ML[SITE], a = 'color:#666;text-decoration:underline';
  return '<tr><td style="background:#fff;padding:30px 26px 34px;' + VF + 'font-size:12.5px;line-height:1.8;color:#777"><div style="border-top:1px solid #ddd;padding-top:16px">'
    + (L ? '홈페이지에서 신청하고 확인 버튼을 누른 분께만 보냅니다. 일정과 가격은 바뀔 수 있으니 가기 전에 공식 안내를 확인해 주세요.<br><a href="' + mlEsc_(L.setting) + '" style="' + a + '">조건 바꾸기</a> &nbsp; <a href="' + mlEsc_(L.unsub) + '" style="' + a + '">수신거부</a><br>' : '')
    + s.name + ' · 발행처 ' + ML_PUB + ' · 인터넷신문 등록 준비 중<br>문의 <a href="mailto:' + s.mail + '" style="' + a + '">' + s.mail + '</a></div></td></tr>';
}
function vShell_(rows, L, pre, band) {
  var s = ML[SITE], T = '<table cellpadding="0" cellspacing="0" width="100%" style="max-width:640px;margin:0 auto;border-collapse:collapse">';
  var top = band || '<tr><td style="padding:20px 26px;' + VF + 'font-size:20px;font-weight:900;letter-spacing:-.5px;color:#fff">' + s.name + '</td></tr>';
  return (pre ? '<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#fff">' + mlEsc_(pre) + new Array(40).join('&nbsp;&zwnj;') + '</div>' : '')
    + '<table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse"><tr><td style="background:' + s.color + '">' + T + top + '</table></td></tr><tr><td style="background:#fff">' + T + rows + vFoot_(L) + '</table></td></tr></table>';
}
function mlMake_(sub, wk) {
  var m = SITE, s = ML[m], C = s.color, RED = '#d8341f', links = mlLinks_(m, sub[2], sub[3], sub[5]), reg = mlRegName_(sub[2]), N = wk.notes || {}, h = '';
  var L = mlPickFor_(m, sub, wk), see = L.filter(function (x) { return x.kind !== '참여·모집' && !x.kid; }), kids = L.filter(function (x) { return x.kid; }), near = m === 'ci' ? mlNearFor_(m, sub, wk, Math.min(6, 8 - see.length)) : [], ap = L.filter(function (x) { return x.kind === '참여·모집' && x.apply && !vShut_(x.apply); });
  var sat = new Date(wk.date + 'T00:00:00+09:00'), days = [-2, -1, 0, 1].map(function (k) { var d = fmt_(addDays_(sat, k)); return { iso: d, i: k + 5, lab: '목금토일'[k + 2], n: Number(d.slice(8)) }; }).filter(function (d) { return d.iso >= mlToday_(); });
  function href(x) { return /^https?:/.test(x.u || '') ? x.u : links.site; }
  function pic(x) { if (x.shown == null) x.shown = [x.ph, x.img].filter(mlImgOk_)[0] || ''; return x.shown; }
  function poster(x) { return x.img && mlImgOk_(x.img) ? x.img : pic(x); }
  function note(x) { return (N.items || {})[x.id] || null; }
  function text(x) { var n = note(x); return n && n.body && n.body.length ? n.body : x.pick ? [x.txt, x.why].filter(String) : []; }
  function line(x) { var n = note(x); return n && n.hook ? n.hook : x.pick && x.why ? mlPara_(x.why, 1) : x.hw ? x.hw.replace(/다$/, '다.') : vFact_(x); }
  function info(x) { return mlEsc_(vPlace_(x)) + '<br>' + mlEsc_(vWhen_(x)) + (x.age || x.p ? '<br>' + mlEsc_([x.age, vPrice_(x.p)].filter(String).join(' · ')) : ''); }
  function link(x, size) { return '<a href="' + mlEsc_(href(x)) + '" style="font-size:' + size + 'px;line-height:1.35;font-weight:900;letter-spacing:-.4px;color:#171717;text-decoration:none">' + mlEsc_(vName_(x)) + '</a>'; }
  function side(x, w, ht, body, wrap) {
    var p = poster(x);
    return '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;' + (wrap || '') + '"><tr>' + (p ? '<td width="' + (w + 16) + '" valign="top" style="padding:14px 16px 14px 0"><a href="' + mlEsc_(href(x)) + '">' + vCrop_(p, w, ht) + '</a></td>' : '') + '<td valign="top" style="padding:14px 0;' + VF + '">' + body + '</td></tr></table>';
  }
  function big(x) {
    var p = pic(x), T = text(x);
    return (p ? '<a href="' + mlEsc_(href(x)) + '">' + (p === x.ph ? vWide_(p) : vCrop_(p, 588, 520, true)) + '</a>' + (p === x.ph && x.cr ? '<div style="font-size:10px;color:#999;padding-top:4px">' + mlEsc_(x.cr) + '</div>' : '') : '')
      + '<div style="padding-top:14px">' + link(x, 23) + '</div>'
      + (T.length ? T.map(function (t) { return '<div style="font-size:16px;line-height:1.8;color:#222;margin-top:10px">' + mlEsc_(t) + '</div>'; }).join('') : '<div style="font-size:16px;line-height:1.7;font-weight:800;color:' + (x.rk === 1 ? RED : C) + ';margin-top:8px">' + mlEsc_(line(x)) + '</div>')
      + '<div style="font-size:14px;line-height:1.75;color:#555;margin-top:10px">' + info(x) + '</div>' + vBtn_(href(x), '공식 안내 보기', C);
  }
  // 차례: 글로 지정한 대표 → 소개글 있는 것 → 그림 있는 것 → 오래 여는 곳은 뒤로 → 짧게 여는 것 먼저
  var R = (N.no === wk.no && (N.regions || {})[mlRegLabel_(sub[2])]) || {};
  function score(x) { return [x.id === R.hero && !x.kid ? 0 : 1, text(x).length ? 0 : 1, x.ph || x.img ? 0 : 1, x.rk === 3 ? 1 : 0, vDays_(x) || 999]; }
  var ord = see.map(function (x) { return [score(x), x]; }).sort(function (a, b) { for (var i = 0; i < 5; i++) if (a[0][i] !== b[0][i]) return a[0][i] - b[0][i]; return 0; }).map(function (a) { return a[1]; });
  // 동네에 그림 있는 성인 행사가 없으면 가까운 지역의 화제작을 대표로 세운다
  var far = near.length > 0 && !(ord[0] && (ord[0].ph || ord[0].img)), hero = far ? near.shift() : ord[0], used = {}, more = far ? ord.slice(0, 8) : ord.slice(1, 9); [hero].concat(more, near).forEach(function (x) { if (x) used[mlId_(x.id)] = 1; });
  var last = see.filter(function (x) { return x.rk === 1; }).length, fresh = see.filter(function (x) { return x.rk === 0; }).length, wide = see.length < 4 && (near.length || far), total = wide ? see.length + near.length + (far ? 1 : 0) : see.length, cnt = total.toLocaleString('en-US') + s.unit;

  var facts = [fresh ? '새로 시작하는 ' + fresh.toLocaleString('en-US') + s.unit : '', last ? '이번 주에 끝나는 ' + last.toLocaleString('en-US') + s.unit : ''].filter(String).join(', ');
  var band = '<tr><td style="padding:26px 26px 30px;' + VF + 'color:#fff"><div style="font-size:19px;font-weight:900;letter-spacing:-.5px">' + s.name + '</div>'
    + '<div style="font-size:36px;line-height:1.2;font-weight:900;letter-spacing:-1.5px;margin-top:22px">' + (total ? '이번 주말,<br>' + mlEsc_(reg) + (m === 'su' ? '에서 아이와 갈 ' : wide ? ((reg.charCodeAt(reg.length - 1) - 44032) % 28 ? '과' : '와') + ' 가까운 곳에서<br>볼 ' : '에서 볼 ') + cnt : '이번 주말에<br>' + (m === 'su' ? '아이와 갈 곳' : '볼 공연과 전시')) + '</div>'
    + '<div style="font-size:15px;line-height:1.6;font-weight:700;margin-top:12px">' + vD_(wk.date) + (facts ? ' · ' + facts : '') + '<br>' + mlEsc_(reg + ' · ' + interestLabel_(m, sub[3])) + '</div></td></tr>';

  var cov = wk.late ? null : wk.feed.filter(function (a) { return a.no === wk.no && a.aid === 'cover'; })[0];
  function art(a) { return { u: s.site + '/news/' + a.id + '.html', t: mlEsc_(String(a.t).replace(/^\[임시\]\s*/, '')), d: mlEsc_(a.d || ''), img: s.site + '/' + a.img }; }
  if (cov) {
    var c = art(cov);
    h += vRow_('<a href="' + c.u + '">' + (/^posters\//.test(cov.img) ? vCrop_(c.img, 588, 520, true) : vWide_(c.img)) + '</a><div style="padding-top:16px"><a href="' + c.u + '" style="font-size:25px;line-height:1.35;font-weight:900;letter-spacing:-.8px;color:#171717;text-decoration:none">' + c.t + '</a></div><div style="font-size:16px;line-height:1.8;color:#333;margin-top:10px">' + c.d + '</div>' + vBtn_(c.u, '커버스토리 읽기', '#171717'), 26);
  }
  if (hero) h += vRow_(vHead_(mlEsc_(far ? '가까운 곳에서 먼저 볼 ' : sub[2] ? reg + '에서 먼저 볼 ' : '먼저 볼 ') + (m === 'su' ? '곳' : '한 편'), C) + '<div style="padding-top:16px">' + big(hero) + '</div>', 44);
  else h += vRow_(vHead_(mlEsc_(reg) + ' 소식은 다음 주에', C) + '<div style="font-size:16px;line-height:1.8;margin-top:10px">이번 주에는 고르신 조건에 꼭 맞는 소식이 없어, 다른 지역의 추천을 대신 보내 드립니다. <a href="' + mlEsc_(links.setting) + '" style="color:' + C + '">조건 바꾸기</a></div>', 44);
  function rows(L) { return L.map(function (x) {
    return side(x, 104, 140, link(x, 17) + (line(x) ? '<div style="font-size:14.5px;line-height:1.6;font-weight:700;color:' + (x.rk === 1 ? RED : '#333') + ';margin-top:5px">' + mlEsc_(line(x)) + '</div>' : '') + '<div style="font-size:13px;line-height:1.7;color:#666;margin-top:5px">' + info(x) + '</div>', 'border-bottom:1px solid #e6e4de');
  }).join(''); }
  if (more.length) h += vRow_(vHead_((far ? mlEsc_(reg) + '에서 볼 ' : '함께 볼 ') + (m === 'su' ? '곳' : '공연과 전시'), C) + rows(more), 44);
  if (near.length) h += vRow_(vHead_('가까운 ' + near.map(function (x) { return x.r; }).filter(function (r, i, a) { return a.indexOf(r) === i; }).join('·') + '에서 볼 공연과 전시', C) + rows(near), 44);

  var perf = see.filter(function (x) { return !/전시/.test(x.g || '') && x.rk !== 3 && vDays_(x) <= 31; });
  var cal = days.map(function (d) {
    var xs = perf.map(function (x) { return [x, vOn_(x, d)]; }).filter(function (a) { return a[1] !== null; }).sort(function (a, b) { return (a[1] ? 0 : 1) - (b[1] ? 0 : 1) || vDays_(a[0]) - vDays_(b[0]); });
    if (!xs.length) return '';
    return '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-bottom:1px solid #e6e4de"><tr><td width="74" valign="top" style="padding:14px 0;' + VF + 'color:' + (d.i >= 5 ? C : '#171717') + '"><div style="font-size:34px;line-height:1;font-weight:900;letter-spacing:-1.5px">' + d.n + '</div><div style="font-size:13px;font-weight:800;margin-top:4px">' + d.lab + '요일</div></td><td valign="top" style="padding:10px 0;' + VF + '">'
      + xs.slice(0, 5).map(function (a) { return '<div style="padding:5px 0">' + link(a[0], 15.5) + (a[1] ? '<div style="font-size:13px;font-weight:700;color:#666">' + mlEsc_(a[1]) + '</div>' : '') + '</div>'; }).join('')
      + (xs.length > 5 ? '<div style="padding:5px 0;font-size:13.5px"><a href="' + mlEsc_(links.site) + '" style="color:' + C + ';font-weight:800;text-decoration:none">이날 ' + (xs.length - 5) + s.unit + ' 더 보기</a></div>' : '') + '</td></tr></table>';
  }).join('');
  if (cal && (m === 'su' || perf.length > 2)) h += vRow_(vHead_('날짜별로 고르기', C) + cal, 44);

  if (ap.length) h += vRow_(vHead_('지금 신청 받는 프로그램', C) + ap.sort(function (a, b) { return (b.sd >= mlToday_()) - (a.sd >= mlToday_()) || vDays_(a) - vDays_(b); }).slice(0, 5).map(function (x) {
    return '<div style="padding:14px 0;border-bottom:1px solid #e6e4de">' + link(x, 16.5) + '<div style="font-size:13.5px;line-height:1.7;color:#666;margin-top:4px">' + mlEsc_(vPlace_(x)) + '<br><b style="color:' + C + '">신청 ' + mlEsc_(vApply_(x.apply)) + '</b></div></div>';
  }).join(''), 44);

  // 이번 호 추천(전국): 소개글과 사진이 있는 이번 호 추천 가운데 위에 나오지 않은 것
  var ints = mlInts_(m, sub[3]), t = mlToday_(), rec = wk.items.filter(function (x) { return x.pick && !x.kid && !used[mlId_(x.id)] && (!x.ed || x.ed >= t) && x.why && (x.ph || x.img) && mlFits_(m, x, ints); });
  rec = rec.sort(function (a, b) { return (!!b.ph) - (!!a.ph); }).filter(function (x) { return pic(x); }).slice(0, 3);
  if (rec.length && sub[2]) h += vRow_(vHead_('이번 호 추천', C) + rec.map(function (x) { return '<div style="padding:18px 0 22px">' + big(x) + '</div>'; }).join(''), 44);

  // 어린이·가족 행사는 빼지 않고 뒤쪽에 짧게 모은다
  if (kids.length) h += vRow_(vHead_('아이와 함께라면', C) + kids.slice(0, 3).map(function (x) { return '<div style="padding:12px 0;border-bottom:1px solid #e6e4de">' + link(x, 15.5) + '<div style="font-size:13px;line-height:1.7;color:#666;margin-top:3px">' + mlEsc_(vPlace_(x)) + ' · ' + mlEsc_(vWhen_(x)) + '</div></div>'; }).join(''), 44);

  var arts = wk.feed.filter(function (a) { return a !== cov && a.aid !== 'cover' && !(m === 'ci' && /어린이|아이(를|와|가|들)|그림책|동화/.test(a.t)); }).slice(0, 3).map(art);
  if (arts.length) h += vRow_(vHead_('새로 올라온 기사', C) + arts.map(function (a) {
    return '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-bottom:1px solid #e6e4de"><tr><td width="136" valign="top" style="padding:14px 16px 14px 0"><a href="' + a.u + '">' + vCrop_(a.img, 120, 120) + '</a></td><td valign="top" style="padding:14px 0;' + VF + '"><a href="' + a.u + '" style="font-size:16.5px;line-height:1.45;font-weight:900;letter-spacing:-.4px;color:#171717;text-decoration:none">' + a.t + '</a></td></tr></table>';
  }).join(''), 44);
  h += vRow_('<div style="text-align:center">' + vBtn_(links.site, (see.length ? mlEsc_(reg) + ' ' + (m === 'su' ? cnt : L.length.toLocaleString('en-US') + s.unit) + ' 모두 보기' : s.name + '에서 찾아보기'), '#171717') + '</div>', 30);

  var subject = (R.subject && (R.ids || []).every(function (id) { return see.some(function (x) { return x.id === id; }); })) ? R.subject
    : !sub[2] && cov ? String(cov.t).replace(/^\[임시\]\s*/, '') : hero ? (!sub[2] ? '' : far ? '이번 주말 ' + reg + ' 가까이, ' : reg + ' ') + (far ? '' : '이번 주말, ') + vName_(hero).slice(0, 40) + (total > 1 ? ' 외 ' + (total - 1).toLocaleString('en-US') + s.unit : '') : '이번 주말 ' + s.name + ' 추천';
  return { subject: '[' + s.name + '] ' + subject, html: vShell_(h, links, hero ? [line(hero), vPlace_(hero)].filter(String).join(' ') : '', band) };
}

/* ---------- 매주 목요일 8시 발송 ---------- */
function weeklyMail() {
  mlGuard_(); mlClear_('weeklyMailMore');
  mlLocked_(function () { var sh = subSheet_(), rows = subRows_(), lim = Date.now() - 30 * 864e5; for (var i = rows.length - 1; i >= 0; i--) if (rows[i][4] === '대기' && rows[i][6] && mlTime_(rows[i][6]) < lim) sh.deleteRow(i + 2); });
  var P = PropertiesService.getScriptProperties(), start = Date.now(), sent = 0, skip = 0, fail = 0, later = '', wk;
  try { wk = mlWeek_(SITE); } catch (e) {
    var n = Number(P.getProperty('RETRY') || 0) + 1; P.setProperty('RETRY', String(n)); mlLog_('메일', '홈페이지 자료를 읽지 못함(' + n + '번째): ' + e);
    if (n <= 3) mlLater_(60); else { P.deleteProperty('RETRY'); MailApp.sendEmail(ML[SITE].mail, '[' + ML[SITE].name + '] 주간 메일을 보내지 못했습니다', String(e)); }
    return;
  }
  P.deleteProperty('RETRY');
  var rows = subRows_();
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i]; if (r[4] !== '구독' || r[1] !== SITE) continue;
    if (r[8] && Date.now() - mlTime_(r[8]) < 4 * 864e5) { skip++; continue; }   // 이번 주에 이미 보냄
    if (MailApp.getRemainingDailyQuota() < 3) { later = '하루 한도'; mlLater_(24 * 60); break; }   // 남은 분은 다음 날 이어서 보낸다
    if (Date.now() - start > 4.5 * 60000) { later = '실행 시간'; mlLater_(2); break; }
    try {
      var f = findTok_(r[5]); if (!f || f.r[4] !== '구독') { skip++; continue; }   // 보내는 사이 수신거부한 분
      var M = mlMake_(r, wk); mlSend_(r[0], M.subject, M.html); sent++;
      mlLocked_(function () { var g = findTok_(r[5]); if (g) subSheet_().getRange(g.i + 2, 9, 1, 2).setValues([[mlNow_(), (Number(g.r[9]) || 0) + 1]]); });
    } catch (e) { fail++; mlLog_('메일', (i + 2) + '행 발송 실패: ' + e); }
  }
  mlLog_('메일', wk.no + ' 발송 ' + sent + '건 / 건너뜀 ' + skip + ' / 실패 ' + fail + (later ? ' / ' + later + '로 나눠 보냄' : '') + ' / 남은 한도 ' + MailApp.getRemainingDailyQuota());
}
function weeklyMailMore() { weeklyMail(); }
function mlClear_(fn) { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === fn) ScriptApp.deleteTrigger(t); }); }
function mlLater_(min) { mlClear_('weeklyMailMore'); ScriptApp.newTrigger('weeklyMailMore').timeBased().after(min * 60000).create(); }

/* 견본: 구독자 시트를 건드리지 않고 매체 메일함으로만 보낸다 */
function testMail() {
  var wk = mlWeek_(SITE), row = ['', SITE, '경기:고양', SITE === 'ci' ? '연극·뮤지컬,전시' : 'a1', '구독', 'TEST', '', '', '', 0], M = mlMake_(row, wk);
  mlSend_(ML[SITE].mail, '[견본] ' + M.subject, M.html); mlLog_('메일', '견본 메일 보냄');
}
function setupMail() {
  mlGuard_(); mlClear_('weeklyMail');
  ScriptApp.newTrigger('weeklyMail').timeBased().onWeekDay(ScriptApp.WeekDay.THURSDAY).atHour(8).inTimezone(TZ).create();
  subSheet_(); mlLog_('메일', '주간 맞춤 메일: 매주 목요일 8시');
}
