/* 주간 맞춤 메일 — 매체 계정에서 따로 돌리는 독립 스크립트
 * 이 계정의 매체: 아래 SITE 한 줄만 'ci'(컬처 인덱스) 또는 'su'(작은 우주)로 둔다.
 * 처음 한 번: setupMail() 실행 → 구독자 시트를 만들고 목요일 8시 발송을 건다. 그다음 '배포 > 새 배포 > 웹 앱'(실행: 나, 액세스: 모든 사용자).
 */
var SITE = 'su';
var TZ = 'Asia/Seoul';
function fmt_(d) { return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }
function addDays_(d, n) { return new Date(d.getTime() + n * 86400000); }

/* ============================================================
 * 주간 맞춤 메일 (컬처 인덱스 · 작은 우주)  2026-12-18
 * - 구독 신청(doPost) → 확인 메일 → 확인 링크(doGet confirm) → 구독
 * - 매주 목요일 08:00 weeklyMail() : 구독자마다 지역·관심에 맞는 이번 주 목록 발송
 * - 모든 메일에 수신거부·설정 바꾸기 링크
 * 시트 '구독자' : 이메일 | 매체 | 지역 | 관심 | 상태 | 토큰 | 신청일 | 확인일 | 마지막 발송 | 발송 수
 * ============================================================ */
var ML = {
  ci: { name: '컬처 인덱스', site: 'https://cultureindex.co.kr', color: '#1d3df2', all: '/data/all_', base: '/' },
  su: { name: '작은 우주', site: 'https://smalluniverse.co.kr', color: '#EF7D3C', all: '/data/all_', base: '/' }
};
var ML_CONTACT = Session.getEffectiveUser().getEmail() || 'formingbooth@gmail.com';
var ML_PUB = '경험제작소 쿠키';
var SUB_HEAD = ['이메일', '매체', '지역', '관심', '상태', '토큰', '신청일', '확인일', '마지막 발송', '발송 수'];

/* ---------- 지역 판별 (사이트 reglib.js와 같은 규칙) ---------- */
var MEGU = ['동대문','서대문','영등포','강남','강동','강북','강서','관악','광진','구로','금천','노원','도봉','동작','마포','서초','성동','성북','송파','양천','용산','은평','종로','중랑','중구'];
var MEZONE = {'강남':'강남 서초 송파','강북':'종로 중구 용산 성동 광진 동대문 중랑 성북 강북 도봉 노원 은평 서대문 마포','강서':'강서 양천 구로 금천 영등포 동작 관악','강동':'강동'};
var MEVG = [[/예술의전당/,'서초'],[/세종문화회관|대학로|혜화|아르코|마로니에|경복궁|인사동|북촌/,'종로'],[/국립극장|남산|명동|정동|서울시청|덕수궁|충무아트/,'중구'],[/꿈의숲/,'강북'],[/어린이대공원|능동|나루아트|유니버설아트/,'광진'],[/롯데월드|샤롯데|올림픽공원|잠실|롯데콘서트/,'송파'],[/국립중앙박물관|블루스퀘어|한남|이태원/,'용산'],[/홍대|합정|상암|망원/,'마포'],[/광림아트|코엑스|삼성동|선릉|청담|압구정/,'강남'],[/라이티움|서울숲|성수/,'성동'],[/영산아트홀|여의도|문래/,'영등포'],[/마곡|LG아트센터/,'강서'],[/천호|고덕/,'강동'],[/신림/,'관악'],[/노원|상계/,'노원']];
var MEGG = ['고양','수원','성남','용인','부천','안산','안양','화성','남양주','의정부','파주','김포','평택','시흥','하남','광명','군포','오산','이천','구리','과천','안성','양주','포천','여주','의왕','동두천','가평','양평','연천','광주'];
function mlFix_(r) { r = String(r || ''); return /전남광주|^광주$|^전남$|광주광역/.test(r) ? '광주·전남' : r; }
function mlGu_(c, v) {
  var t = String(c || '') + ' ' + String(v || '');
  var m = t.match(/([가-힣]{1,3})구(?![가-힣])/g) || [];
  for (var i = 0; i < m.length; i++) { var g = m[i].replace(/구$/, ''); if (g === '중') g = '중구'; if (MEGU.indexOf(g) >= 0) return g; }
  for (var j = 0; j < MEVG.length; j++) if (MEVG[j][0].test(String(v || ''))) return MEVG[j][1];
  return '';
}
function mlZone_(c, v) { var g = mlGu_(c, v); if (!g) return ''; for (var z in MEZONE) if (MEZONE[z].split(' ').indexOf(g) >= 0) return z; return ''; }
function mlGg_(c, v) { var t = String(c || '') + ' ' + String(v || ''); for (var i = 0; i < MEGG.length; i++) if (t.indexOf(MEGG[i]) >= 0) return MEGG[i]; return ''; }
function mlRegOk_(key, r, c, v) {
  if (!key) return true; var p = key.split(':'); r = mlFix_(r);
  if (r !== p[0]) return false; if (!p[1]) return true;
  if (p[0] === '서울') return mlZone_(c, v) === p[1];
  if (p[0] === '경기') return mlGg_(c, v) === p[1];
  return true;
}
function mlRegLabel_(key) { if (!key) return '전국'; var p = key.split(':'); return p[1] ? p[0] + ' ' + p[1] : p[0]; }

/* ---------- 시트 ---------- */
function subBook_() {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('SUB_BOOK');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) {} }
  var ss = SpreadsheetApp.create(ML[SITE].name + ' 메일 구독자'); P.setProperty('SUB_BOOK', ss.getId());
  ss.getSheets()[0].setName('구독자'); ss.insertSheet('발송 기록').appendRow(['시각', '구분', '내용']); return ss;
}
function subSheet_() {
  var ss = subBook_(), sh = ss.getSheetByName('구독자');
  if (!sh) sh = ss.insertSheet('구독자');
  if (String(sh.getRange(1, 1).getValue()) !== SUB_HEAD[0]) {   // 1행은 항상 머리글: 없으면 끼워 넣는다(첫 구독자가 1행에 들어가 토큰을 못 찾던 문제)
    if (sh.getLastRow() > 0) sh.insertRowBefore(1);
    sh.getRange(1, 1, 1, SUB_HEAD.length).setValues([SUB_HEAD]); sh.setFrozenRows(1);
  }
  return sh;
}
function subRows_() { var sh = subSheet_(), n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, SUB_HEAD.length).getValues(); }
function mlToday_() { return fmt_(new Date()); }
function mlLog_(k, msg) { subBook_().getSheetByName('발송 기록').appendRow([mlNow_(), k, msg]); }
function mlNow_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function mlToken_() { return Utilities.getUuid().replace(/-/g, ''); }
function mlUrl_() { return ScriptApp.getService().getUrl(); }

/* ---------- 웹 앱 ---------- */
function doPost(e) {
  var p = (e && e.parameter) || {};
  try { return mlJson_(subscribe_(p)); } catch (err) { return mlJson_({ ok: false, msg: '잠시 후 다시 시도해 주세요.' }); }
}
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.a === 'sub') return mlJson_(subscribe_(p));
  if (p.a === 'confirm') return p.j ? mlJson_(confirm_(p.t)) : mlPage_(confirm_(p.t));
  if (p.a === 'unsub') return p.j ? mlJson_(unsub_(p.t)) : mlPage_(unsub_(p.t));
  if (p.a === 'preview') { var wk = mlWeek_(SITE), row = ['', SITE, String(p.reg || ''), String(p.i || ''), '구독', 'PREVIEW', '', '', '', 0]; return HtmlService.createHtmlOutput(mlBody_(SITE, row, wk, mlPickFor_(SITE, row, wk))).setTitle('미리보기'); }
  return mlPage_({ title: '주간 맞춤 메일', msg: '컬처 인덱스·작은 우주 주간 맞춤 메일 주소예요.' });
}
function mlJson_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function mlPage_(o) {
  var s = ML[o.m] || { name: '컬처 인덱스 · 작은 우주', site: 'https://cultureindex.co.kr', color: '#171717' };
  var h = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + o.title + '</title>'
    + '<div style="max-width:520px;margin:12vh auto;padding:0 20px;font-family:-apple-system,\'Apple SD Gothic Neo\',sans-serif;line-height:1.7;color:#171717">'
    + '<p style="font-weight:900;font-size:20px;color:' + s.color + '">' + s.name + '</p><h1 style="font-size:26px;margin:8px 0 12px">' + o.title + '</h1><p>' + o.msg + '</p>'
    + '<p><a href="' + s.site + '" style="color:' + s.color + ';font-weight:800">' + s.name + ' 바로가기 →</a></p></div>';
  return HtmlService.createHtmlOutput(h).setTitle(o.title).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function subscribe_(p) {
  if (p.hp) return { ok: true, msg: '확인 메일을 보냈어요.' };                 // 봇 차단용 빈 칸
  var email = String(p.email || '').trim().toLowerCase(), m = SITE;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) return { ok: false, msg: '이메일 주소를 다시 확인해 주세요.' };
  if (String(p.agree) !== '1') return { ok: false, msg: '개인정보 수집·이용과 메일 수신에 동의해 주세요.' };
  var reg = String(p.reg || '').slice(0, 30), interest = String(p.i || '').slice(0, 120);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = subSheet_(), rows = subRows_(), row = -1;
    for (var i = 0; i < rows.length; i++) if (rows[i][0] === email && rows[i][1] === m) { row = i; break; }
    var tok = mlToken_(), now = mlNow_();
    if (row >= 0) {
      var last = String(rows[row][6] || '');
      if (rows[row][4] === '대기' && last && (new Date() - new Date(last.replace(' ', 'T') + ':00+09:00')) < 10 * 60000) return { ok: true, msg: '확인 메일을 이미 보냈어요. 메일함(스팸함 포함)을 확인해 주세요.' };
      var st = rows[row][4] === '구독' ? '구독' : '대기';
      sh.getRange(row + 2, 3, 1, 5).setValues([[reg, interest, st, tok, now]]);
      if (st === '구독') { sendSetting_(email, m, reg, interest, tok); return { ok: true, msg: '설정을 바꿨어요. 다음 메일부터 새 조건으로 보내 드려요.' }; }
    } else {
      sh.appendRow([email, m, reg, interest, '대기', tok, now, '', '', 0]);
    }
    sendConfirm_(email, m, reg, interest, tok);
    return { ok: true, msg: '확인 메일을 보냈어요. 메일 속 버튼을 누르면 구독이 시작돼요.' };
  } finally { lock.releaseLock(); }
}
function findTok_(t) {
  if (!t) return null; var rows = subRows_();
  for (var i = 0; i < rows.length; i++) if (rows[i][5] === t) return { i: i, r: rows[i] };
  return null;
}
function confirm_(t) {
  var f = findTok_(t); if (!f) return { title: '링크가 맞지 않아요', msg: '이미 처리됐거나 오래된 링크예요. 사이트에서 다시 신청해 주세요.' };
  var sh = subSheet_(); sh.getRange(f.i + 2, 5).setValue('구독'); sh.getRange(f.i + 2, 8).setValue(mlNow_());
  var s = ML[f.r[1]];
  return { m: f.r[1], title: '구독이 시작됐어요', msg: '매주 목요일 아침 8시에 <b>' + mlRegLabel_(f.r[2]) + '</b> ' + interestLabel_(f.r[1], f.r[3]) + ' 소식을 ' + s.name + '이(가) 골라 보내 드려요. 메일마다 아래에 수신거부와 설정 바꾸기 링크가 있어요.' };
}
function unsub_(t) {
  var f = findTok_(t); if (!f) return { title: '이미 수신거부됐어요', msg: '더 이상 메일을 보내지 않아요.' };
  subSheet_().deleteRow(f.i + 2);   // 수신거부 즉시 이메일·설정을 지운다
  return { m: f.r[1], title: '수신거부를 마쳤어요', msg: '이메일 주소와 설정을 바로 지웠어요. 그동안 읽어 주셔서 고마워요.' };
}

var CI_INT = ['음악', '연극·뮤지컬', '무용', '전시', '축제', '행사', '기타'];
var SU_AGE = { a0: '영유아 0–4세', a1: '유치 5–7세', a2: '초등', a3: '중학' };
function interestLabel_(m, s) {
  var a = String(s || '').split(',').filter(String);
  if (m === 'su') return a.length ? a.map(function (k) { return SU_AGE[k] || k; }).join('·') + ' 아이와 갈 곳' : '아이와 갈 곳';
  return a.length ? a.join('·') : '공연·전시';
}
function mlLinks_(m, reg, interest, tok) {
  var s = ML[m], u = mlUrl_();
  var q = m === 'su' ? ('?reg=' + encodeURIComponent(reg) + '&age=' + encodeURIComponent(String(interest).split(',')[0] || '')) : ('?reg=' + encodeURIComponent(reg) + '&g=' + encodeURIComponent(interest));
  var ok = s.site + '/mail/ok.html';   // 구글 다중 로그인(/u/N/) 오류를 피하려고 우리 누리집 페이지를 거친다
  return { unsub: ok + '?a=unsub&t=' + tok, confirm: ok + '?a=confirm&t=' + tok, setting: s.site + '/' + q + '#mail', site: s.site + '/' + q };
}
function mlWrap_(m, inner, L) {
  var s = ML[m];
  return '<div style="background:#f3f2ee;padding:24px 0"><div style="max-width:600px;margin:0 auto;background:#fff;font-family:-apple-system,\'Apple SD Gothic Neo\',\'Malgun Gothic\',sans-serif;color:#171717;line-height:1.6">'
    + '<div style="padding:22px 24px;border-bottom:3px solid #171717"><span style="font-size:22px;font-weight:900;letter-spacing:-1px">' + s.name + '<span style="color:' + s.color + '">.</span></span></div>'
    + '<div style="padding:22px 24px">' + inner + '</div>'
    + '<div style="padding:18px 24px 24px;border-top:1px solid #ddd;font-size:12.5px;color:#666">' + s.name + ' · 발행처 ' + ML_PUB + ' · 인터넷신문 등록 준비 중<br>문의 ' + ML_CONTACT + ' · formingbooth@gmail.com<br>'
    + '이 메일은 ' + s.name + ' 누리집에서 주간 맞춤 메일을 신청하고 확인 버튼을 누른 분께만 보내요. 일정·가격은 바뀔 수 있으니 가기 전에 공식 안내를 꼭 확인해 주세요.<br>'
    + (L ? '<a href="' + L.setting + '" style="color:#666">설정 바꾸기</a> · <a href="' + L.unsub + '" style="color:#666">수신거부</a>' : '') + '</div></div></div>';
}
function sendConfirm_(email, m, reg, interest, tok) {
  var s = ML[m], L = mlLinks_(m, reg, interest, tok);
  var inner = '<h1 style="font-size:22px;margin:0 0 10px">주간 맞춤 메일, 아래 버튼을 눌러야 시작돼요</h1>'
    + '<p>신청하신 조건: <b>' + mlRegLabel_(reg) + '</b> · <b>' + interestLabel_(m, interest) + '</b></p>'
    + '<p>매주 목요일 아침 8시에 이번 주말 소식을 골라 보내 드려요. 본인이 신청하지 않았다면 이 메일은 무시해 주세요. 버튼을 누르지 않으면 메일을 보내지 않아요.</p>'
    + '<p style="margin:22px 0"><a href="' + L.confirm + '" style="background:' + s.color + ';color:#fff;text-decoration:none;font-weight:800;padding:13px 22px;display:inline-block">구독 확인하기</a></p>';
  MailApp.sendEmail({ to: email, subject: '[' + s.name + '] 주간 맞춤 메일 구독을 확인해 주세요', htmlBody: mlWrap_(m, inner, null), name: s.name, replyTo: ML_CONTACT });
}
function sendSetting_(email, m, reg, interest, tok) {
  var s = ML[m], L = mlLinks_(m, reg, interest, tok);
  var inner = '<h1 style="font-size:22px;margin:0 0 10px">설정을 바꿨어요</h1><p>새 조건: <b>' + mlRegLabel_(reg) + '</b> · <b>' + interestLabel_(m, interest) + '</b></p><p>다음 목요일 메일부터 이 조건으로 보내 드려요.</p>';
  MailApp.sendEmail({ to: email, subject: '[' + s.name + '] 맞춤 메일 설정을 바꿨어요', htmlBody: mlWrap_(m, inner, L), name: s.name, replyTo: ML_CONTACT });
}

/* ---------- 이번 주 데이터 ---------- */
function mlFetch_(url) { var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true }); if (r.getResponseCode() !== 200) throw new Error(url + ' ' + r.getResponseCode()); return JSON.parse(r.getContentText()); }
function mlWeek_(m) {
  var s = ML[m], iss = mlFetch_(s.site + '/data/issues.json').issues || [];
  var t = mlToday_(); var pick = iss.filter(function (x) { return x.date >= t; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0];
  if (!pick) return null;
  var j = mlFetch_(s.site + '/data/all_' + pick.no + '.json'), items = [];
  if (m === 'ci') {
    var C = j.cols; (j.rows || []).forEach(function (r) { var o = {}; C.forEach(function (k, i) { o[k] = r[i]; }); items.push({ id: o.id, n: o.t, g: o.g, r: mlFix_(o.r), c: o.c, v: o.v, tm: o.tm, p: o.p, pm: o.pm, age: o.age, u: o.u, sd: o.sd, ed: o.ed, img: o.pi || (/^KOPIS-/.test(o.id) ? s.site + '/posters/' + String(o.id).split('@')[0] + '.jpg' : '') }); });
  } else {
    (j.ev || []).forEach(function (e) { items.push({ id: e.id, n: e.n, g: e.g, r: mlFix_(e.r), c: e.c, v: e.v, tm: (e.t || []).join(', '), p: e.free ? '무료' : (e.p || ''), pm: e.pm, age: e.a || (e.agel || []).join('·'), ages: e.ages || [], kind: e.kind, apply: e.apply, u: e.u, sd: e.sd, ed: e.ed, img: e.img ? s.site + '/' + e.img : (e.pi || '') }); });
  }
  items = mlDedup_(items);
  var feed = []; try { feed = (mlFetch_(s.site + '/data/feed.json').items || []).filter(function (x) { return !x.at || x.at <= mlNow_(); }); } catch (e) {}
  return { no: pick.no, date: pick.date, items: items, feed: feed };
}
/* 출처가 달라 제목 표기만 다른 같은 공연을 하나로 합친다(장소 앞 4글자 + 날짜 + 제목 핵심 6글자).
   사진 있는 쪽을 남기고, 빈 칸은 다른 쪽 값으로 채운다. */
function mlKey_(it) {
  var core = function (x, n) { return String(x || '').toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]|<[^>]*>|＜[^＞]*＞|〈[^〉]*〉|사단법인/g, '').replace(/[^0-9a-z가-힣]/g, '').replace(/^\d+/, '').replace(/20\d\d/g, '').slice(0, n); };
  return core(it.v, 4) + '|' + it.sd + '|' + it.ed + '|' + core(it.n, 6);
}
function mlNorm_(x) { return String(x || '').toLowerCase().replace(/^\s*(\[[^\]]*\]\s*)+/, '').replace(/&[a-z]+;|사단법인|\(사\)|20\d\d|\d+월|크리스마스|콘서트|공연|서울|경기/g, '').replace(/[^0-9a-z가-힣]/g, ''); }
function mlLcs_(x, y) { var b = 0, p = new Array(y.length + 1).fill(0); for (var i = 0; i < x.length; i++) { var q = new Array(y.length + 1).fill(0); for (var j = 0; j < y.length; j++) if (x[i] === y[j]) { q[j + 1] = p[j] + 1; if (q[j + 1] > b) b = q[j + 1]; } p = q; } return b; }
function mlSame_(a, b) {   // 같은 장소·날짜에서 제목이 길게(짧은 쪽의 60%·7글자 이상) 겹치면 같은 공연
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
    if (!o.img && it.img) { out[out.indexOf(o)] = it; L[L.indexOf(o)] = it; var t = o; o = it; it = t; }
    for (var f in it) if (o[f] === '' || o[f] == null) o[f] = it[f];
  });
  return out;
}
function mlCat_(g) { return /음악|클래식|국악|대중/.test(g) ? '음악' : g; }
function mlRank_(it, W) {
  var span = (it.sd && it.ed) ? (new Date(it.ed) - new Date(it.sd)) / 864e5 : 0;
  if (it.sd && it.sd >= W.mon && it.sd <= W.sun) return 0;
  if (it.ed && it.ed >= W.mon && it.ed <= W.sun && span >= 7) return 1;
  if (span > 90) return 3; return 2;
}
function mlBadge_(k) { return ['이번 주 시작', '마지막 주', '', '상시'][k]; }
function mlPickFor_(m, sub, wk) {
  var reg = sub[2], ints = String(sub[3] || '').split(',').filter(String), t = mlToday_();
  var sat = new Date(wk.date + 'T00:00:00+09:00'), W = { mon: fmt_(addDays_(sat, -5)), sun: fmt_(addDays_(sat, 1)) };
  var L = wk.items.filter(function (it) {
    if (it.ed && it.ed < t) return false;
    if (!mlRegOk_(reg, it.r, it.c, it.v)) return false;
    if (m === 'ci') return !ints.length || ints.indexOf(mlCat_(it.g)) >= 0 || (ints.indexOf('기타') >= 0 && CI_INT.indexOf(mlCat_(it.g)) < 0);
    return !ints.length || (it.ages || []).some(function (a) { return ints.indexOf(a) >= 0; });
  });
  L.forEach(function (it) { it.rk = mlRank_(it, W); });
  L.sort(function (a, b) { return (a.rk - b.rk) || ((!!b.img) - (!!a.img)) || String(a.n).localeCompare(String(b.n)); });
  return L;
}
function mlImgOk_(u) {
  if (!u) return false; var c = CacheService.getScriptCache(), k = 'img' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, u)), v = c.get(k);
  if (v) return v === '1';
  var ok = false; try { var r = UrlFetchApp.fetch(u, { muteHttpExceptions: true, method: 'get', followRedirects: true }); ok = r.getResponseCode() === 200 && /image/.test(String(r.getHeaders()['Content-Type'] || r.getHeaders()['content-type'] || '')); } catch (e) {}
  c.put(k, ok ? '1' : '0', 21600); return ok;
}
function mlCard_(it, s) {
  if (it.img && !mlImgOk_(it.img)) it.img = '';
  var b = mlBadge_(it.rk), meta = [it.c || it.r, it.v].filter(String).join(' · ');
  var when = it.kind === '참여·모집' ? ('신청 ' + (it.apply || '공지 확인')) : (it.tm || ((it.sd || '').slice(5).replace('-', '.') + (it.ed && it.ed !== it.sd ? '–' + it.ed.slice(5).replace('-', '.') : '')));
  var href = it.u && /^https?:/.test(it.u) ? it.u : s.site + '/';
  return '<tr><td style="padding:12px 0;border-bottom:1px solid #eee;vertical-align:top;width:76px">' + (it.img ? '<img src="' + it.img + '" width="64" style="display:block;width:64px;height:86px;object-fit:cover;background:#eee" alt="">' : '<div style="width:64px;height:86px;background:#f3f2ee"></div>') + '</td>'
    + '<td style="padding:12px 0 12px 12px;border-bottom:1px solid #eee;vertical-align:top">' + (b ? '<span style="font-size:11px;font-weight:800;color:' + s.color + '">' + b + '</span><br>' : '')
    + '<a href="' + href + '" style="font-size:16px;font-weight:800;color:#171717;text-decoration:none">' + mlEsc_(it.n) + '</a><br>'
    + '<span style="font-size:13px;color:#555">' + mlEsc_(meta) + '</span><br><span style="font-size:13px;font-weight:700">' + mlEsc_([when, it.age, it.p].filter(String).join(' · ')) + '</span></td></tr>';
}
function mlEsc_(x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function mlBody_(m, sub, wk, L) {
  var s = ML[m], links = mlLinks_(m, sub[2], sub[3], sub[5]);
  var reg = mlRegLabel_(sub[2]), il = interestLabel_(m, sub[3]);
  var dd = Number(wk.date.slice(5, 7)) + '월 ' + Number(wk.date.slice(8, 10)) + '일';
  var see = L.filter(function (x) { return x.kind !== '참여·모집'; }), ap = L.filter(function (x) { return x.kind === '참여·모집'; }).slice(0, 4);
  see.forEach(function (x) { if (x.img && !mlImgOk_(x.img)) x.img = ''; });
  var withImg = see.filter(function (x) { return x.img; });
  var hero = withImg[0] || see[0], rest = see.filter(function (x) { return x !== hero; });
  rest.sort(function (a, b) { return (!!b.img) - (!!a.img) || a.rk - b.rk; });
  var grid = rest.slice(0, 8), more = L.length - 1 - grid.length - ap.length;
  var F = "font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;";
  function when(x) { return x.tm || ((x.sd || '').slice(5).replace('-', '.') + (x.ed && x.ed !== x.sd ? '–' + x.ed.slice(5).replace('-', '.') : '')); }
  function href(x) { return x.u && /^https?:/.test(x.u) ? x.u : links.site; }
  function badge(x) { var b = mlBadge_(x.rk); return b ? '<span style="display:inline-block;' + F + 'font-size:11px;font-weight:800;color:#fff;background:' + (x.rk === 1 ? '#e2412b' : s.color) + ';padding:3px 8px;margin-bottom:6px">' + b + '</span><br>' : ''; }
  var h = '';
  // 머리띠
  h += '<tr><td style="background:' + s.color + ';padding:30px 28px 26px;' + F + 'color:#fff">'
     + '<div style="font-size:13px;font-weight:800;letter-spacing:1px;opacity:.85">' + wk.no + ' · ' + dd + ' 토요일이 있는 한 주</div>'
     + '<div style="font-size:30px;line-height:1.2;font-weight:900;letter-spacing:-1px;margin-top:10px">이번 주말, ' + mlEsc_(reg) + '에서<br>' + (m === 'su' ? '아이와 갈 곳 ' : '볼 ' + mlEsc_(il) + ' ') + L.length + (m === 'su' ? '곳' : '편') + '</div>'
     + '<div style="font-size:14px;margin-top:10px;opacity:.9">' + mlEsc_(reg) + ' · ' + mlEsc_(il) + ' 조건으로 골랐어요</div></td></tr>';
  // 대표 한 편
  if (hero) {
    h += '<tr><td style="padding:24px 28px 8px;' + F + '">'
       + (hero.img ? '<a href="' + href(hero) + '"><img src="' + hero.img + '" width="544" style="display:block;width:100%;max-width:544px;height:auto;max-height:640px;object-fit:cover;border:0" alt=""></a>' : '')
       + '<div style="padding-top:16px">' + badge(hero) + '<a href="' + href(hero) + '" style="font-size:24px;line-height:1.3;font-weight:900;color:#171717;text-decoration:none;letter-spacing:-.5px">' + mlEsc_(hero.n) + '</a>'
       + '<div style="font-size:14.5px;color:#555;margin-top:6px">' + mlEsc_([hero.c || hero.r, hero.v].filter(String).join(' · ')) + '</div>'
       + '<div style="font-size:15px;font-weight:800;margin-top:4px">' + mlEsc_([when(hero), hero.age, hero.p].filter(String).join(' · ')) + '</div>'
       + '<a href="' + href(hero) + '" style="display:inline-block;margin-top:12px;font-size:14px;font-weight:800;color:' + s.color + ';text-decoration:none">공식 안내·예매 보기 →</a></div></td></tr>';
  }
  // 2열 포스터 그리드
  if (grid.length) {
    h += '<tr><td style="padding:22px 28px 4px;' + F + '"><div style="font-size:19px;font-weight:900;border-top:3px solid #171717;padding-top:12px">이번 주 더 볼 곳</div></td></tr><tr><td style="padding:8px 20px 0"><table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse">';
    for (var i = 0; i < grid.length; i += 2) {
      h += '<tr>';
      [grid[i], grid[i + 1]].forEach(function (x) {
        h += '<td width="50%" valign="top" style="padding:8px;' + F + '">';
        if (x) h += '<a href="' + href(x) + '" style="text-decoration:none;color:#171717">' + (x.img ? '<img src="' + x.img + '" width="256" style="display:block;width:100%;max-width:256px;height:320px;object-fit:cover;border:0;background:#eee" alt="">' : '<div style="height:120px;background:' + s.color + ';color:#fff;font-size:15px;font-weight:900;padding:14px;box-sizing:border-box">' + mlEsc_(x.g || '') + '</div>')
            + '<div style="padding-top:8px">' + badge(x) + '<span style="font-size:15.5px;line-height:1.35;font-weight:800">' + mlEsc_(x.n) + '</span><br><span style="font-size:12.5px;color:#666">' + mlEsc_([x.c || x.r, x.v].filter(String).join(' · ')) + '</span><br><span style="font-size:13px;font-weight:800">' + mlEsc_([when(x), x.p].filter(String).join(' · ')) + '</span></div></a>';
        h += '</td>';
      });
      h += '</tr>';
    }
    h += '</table></td></tr>';
  }
  if (ap.length) {
    h += '<tr><td style="padding:22px 28px 4px;' + F + '"><div style="font-size:19px;font-weight:900;border-top:3px solid #171717;padding-top:12px">지금 신청 받는 프로그램</div>'
       + ap.map(function (x) { return '<div style="padding:12px 0;border-bottom:1px solid #eee"><a href="' + href(x) + '" style="font-size:15.5px;font-weight:800;color:#171717;text-decoration:none">' + mlEsc_(x.n) + '</a><br><span style="font-size:13px;color:#555">' + mlEsc_([x.c || x.r, x.v].filter(String).join(' · ')) + '</span><br><span style="font-size:13px;font-weight:800;color:' + s.color + '">신청 ' + mlEsc_(x.apply || '공지 확인') + '</span></div>'; }).join('') + '</td></tr>';
  }
  var arts = wk.feed.filter(function (a) { return a.img; }).slice(0, 2).concat(wk.feed.filter(function (a) { return !a.img; })).slice(0, 2);
  if (arts.length) {
    h += '<tr><td style="padding:22px 28px 4px;' + F + '"><div style="font-size:19px;font-weight:900;border-top:3px solid #171717;padding-top:12px">이번 주 기사</div>'
       + arts.map(function (a) { var u = s.site + '/news/' + a.id + '.html'; return '<table cellpadding="0" cellspacing="0" width="100%" style="margin-top:12px"><tr>' + (a.img ? '<td width="96" valign="top"><a href="' + u + '"><img src="' + s.site + '/' + a.img + '" width="84" style="display:block;width:84px;height:112px;object-fit:cover;border:0" alt=""></a></td>' : '') + '<td valign="top" style="' + F + '"><a href="' + u + '" style="font-size:15.5px;line-height:1.4;font-weight:800;color:#171717;text-decoration:none">' + mlEsc_(a.t) + '</a><div style="font-size:13px;color:#555;margin-top:4px">' + mlEsc_(String(a.d || '').slice(0, 90)) + '…</div></td></tr></table>'; }).join('') + '</td></tr>';
  }
  h += '<tr><td align="center" style="padding:28px 28px 30px;' + F + '"><a href="' + links.site + '" style="display:inline-block;background:#171717;color:#fff;text-decoration:none;font-size:16px;font-weight:900;padding:16px 28px">' + (more > 0 ? '나머지 ' + more + '곳까지 모두 보기 →' : s.name + '에서 자세히 보기 →') + '</a></td></tr>';
  return mlShell_(m, h, links);
}
function mlShell_(m, rows, L) {
  var s = ML[m], F = "font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;";
  return '<div style="background:#efede7;padding:20px 0"><table cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin:0 auto;background:#fff;border-collapse:collapse">'
    + '<tr><td style="padding:16px 28px;' + F + 'border-bottom:1px solid #eee"><span style="font-size:20px;font-weight:900;letter-spacing:-1px;color:#171717">' + s.name + '<span style="color:' + s.color + '">.</span></span><span style="float:right;font-size:12px;color:#888;padding-top:6px">주간 맞춤 메일</span></td></tr>'
    + rows
    + '<tr><td style="padding:18px 28px 26px;border-top:1px solid #ddd;' + F + 'font-size:12px;line-height:1.7;color:#777">' + s.name + ' · 발행처 ' + ML_PUB + ' · 인터넷신문 등록 준비 중 · 문의 ' + ML_CONTACT + '<br>'
    + '누리집에서 주간 맞춤 메일을 신청하고 확인 버튼을 누른 분께만 보내요. 일정·가격은 바뀔 수 있으니 가기 전에 공식 안내를 꼭 확인해 주세요.<br>'
    + (L ? '<a href="' + L.setting + '" style="color:#777">조건 바꾸기</a> · <a href="' + L.unsub + '" style="color:#777">수신거부</a>' : '') + '</td></tr></table></div>';
}

/* ---------- 매주 발송 ---------- */
function purgePending_() {
  var sh = subSheet_(), rows = subRows_(), lim = new Date(Date.now() - 30 * 864e5);
  for (var i = rows.length - 1; i >= 0; i--) if (rows[i][4] === '대기' && rows[i][6] && new Date(String(rows[i][6]).replace(' ', 'T') + ':00+09:00') < lim) sh.deleteRow(i + 2);
}
function weeklyMail() {
  purgePending_();
  var sh = subSheet_(), rows = subRows_(), sent = 0, skip = 0, fail = 0, W = {};
  [SITE].forEach(function (m) { try { W[m] = mlWeek_(m); } catch (e) { W[m] = null; mlLog_('메일', m + ' 데이터 실패: ' + e); } });
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i]; if (r[4] !== '구독') continue;
    var m = r[1], wk = W[m]; if (!wk) { skip++; continue; }
    if (String(r[8]).slice(0, 10) === mlToday_()) { skip++; continue; }          // 같은 날 두 번 안 보냄
    if (MailApp.getRemainingDailyQuota() < 1) { mlLog_('메일', '하루 발송 한도 도달, 남은 ' + (rows.length - i) + '명은 다음 실행'); break; }
    var L = mlPickFor_(m, r, wk); if (!L.length) { skip++; continue; }
    try {
      var s = ML[m], lab = mlRegLabel_(r[2]) + ' ' + interestLabel_(m, r[3]);
      var subj, html; try { subj = vSubj_(m, r, wk, L); html = vB5_(m, r, wk, JSON.parse(JSON.stringify(L))); } catch (e) { subj = '[' + s.name + '] 이번 주 ' + lab + ' ' + L.length + '곳'; html = mlBody_(m, r, wk, L); mlLog_('메일', '새 형식 실패, 옛 형식으로: ' + e); }
      MailApp.sendEmail({ to: r[0], subject: subj, htmlBody: html, name: s.name, replyTo: ML_CONTACT });
      sh.getRange(i + 2, 9, 1, 2).setValues([[mlNow_(), (Number(r[9]) || 0) + 1]]); sent++;
    } catch (e) { fail++; }
  }
  mlLog_('메일', '주간 맞춤 메일 발송 ' + sent + '건 / 건너뜀 ' + skip + ' / 실패 ' + fail + ' / 남은 한도 ' + MailApp.getRemainingDailyQuota());
}
/* 테스트: 구독자 시트를 건드리지 않고 나에게 견본 메일 2통 */
function testMail() {
  var me = 'eboyou@naver.com';  // 견본 받는 주소
  [SITE === 'ci' ? ['ci', '경기:고양', '연극·뮤지컬,전시'] : ['su', '서울:강북', 'a1']].forEach(function (x) {
    var wk = mlWeek_(x[0]), row = [me, x[0], x[1], x[2], '구독', 'TEST', '', '', '', 0], L = mlPickFor_(x[0], row, wk);
    MailApp.sendEmail({ to: me, subject: '[견본] [' + ML[x[0]].name + '] 이번 주 ' + mlRegLabel_(x[1]) + ' ' + interestLabel_(x[0], x[2]) + ' ' + L.length + '곳', htmlBody: mlBody_(x[0], row, wk, L), name: ML[x[0]].name });
  });
  mlLog_('메일', '견본 메일 보냄 → ' + me);
}
function setupMail() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'weeklyMail') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('weeklyMail').timeBased().onWeekDay(ScriptApp.WeekDay.THURSDAY).atHour(8).inTimezone(TZ).create();
  subSheet_(); mlLog_('메일', '주간 맞춤 메일 트리거: 매주 목요일 8시');
}
// 메일 시안 1·2·3안 — mail_ci.gs의 데이터 함수(mlWeek_, mlPickFor_ 등)를 그대로 쓰고 본문 모양만 바꾼다.
// 공통: 네이버 등 넓은 메일 화면에서 양옆이 회색으로 비지 않도록 바깥 배경을 '의도된 면'으로 채운다.
var VF = "font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;word-break:keep-all;";
function vWhen_(x) { return x.tm || ((x.sd || '').slice(5).replace('-', '.') + (x.ed && x.ed !== x.sd ? '–' + x.ed.slice(5).replace('-', '.') : '')); }
function vDate_(x) { return (x.sd || '').slice(5).replace('-', '.') + (x.ed && x.ed !== x.sd ? '–' + x.ed.slice(5).replace('-', '.') : ''); }
function vPrep_(m, sub, wk, L) {
  var s = ML[m], links = mlLinks_(m, sub[2], sub[3], sub[5]);
  var see = L.filter(function (x) { return x.kind !== '참여·모집'; }), ap = L.filter(function (x) { return x.kind === '참여·모집'; }).slice(0, 4);
  see.forEach(function (x) { if (x.img && !mlImgOk_(x.img)) x.img = ''; });
  var sat = new Date(wk.date + 'T00:00:00+09:00');
  return { s: s, links: links, see: see, ap: ap, reg: mlRegLabel_(sub[2]), il: interestLabel_(m, sub[3]), unit: m === 'su' ? '곳' : '편',
    sat: sat, dd: Number(wk.date.slice(5, 7)) + '월 ' + Number(wk.date.slice(8, 10)) + '일',
    href: function (x) { return x.u && /^https?:/.test(x.u) ? x.u : links.site; } };
}
function vFoot_(P, dark) {
  var c = dark ? '#9a9a9a' : '#777';
  return '<tr><td style="padding:22px 28px 30px;' + VF + 'font-size:12px;line-height:1.7;color:' + c + '">' + P.s.name + ' · 발행처 ' + ML_PUB + ' · 인터넷신문 등록 준비 중 · 문의 ' + ML_CONTACT + '<br>'
    + '누리집에서 주간 맞춤 메일을 신청하고 확인 버튼을 누른 분께만 보내요. 일정·가격은 바뀔 수 있으니 가기 전에 공식 안내를 꼭 확인해 주세요.<br>'
    + '<a href="' + P.links.setting + '" style="color:' + c + '">조건 바꾸기</a> · <a href="' + P.links.unsub + '" style="color:' + c + '">수신거부</a></td></tr>';
}
function vImg_(u, w, h, extra) { return '<img src="' + u + '" width="' + w + '" style="display:block;width:100%;max-width:' + w + 'px;' + (h ? 'height:' + h + 'px;object-fit:cover;' : 'height:auto;') + 'border:0;background:#333' + (extra || '') + '" alt="">'; }

/* ───────── 1안: 카드뉴스형 (검은 바탕, 한 편 = 한 장) ───────── */
function vA_(m, sub, wk, L) {
  var P = vPrep_(m, sub, wk, L), s = P.s, H = P.href;
  var cards = P.see.filter(function (x) { return x.img; }).concat(P.see.filter(function (x) { return !x.img; })).slice(0, 8);
  var cov = cards.filter(function (x) { return x.img; }).slice(0, 4);
  var h = '';
  // 표지: 포스터 4장 모자이크 + 큰 제목
  h += '<tr><td style="padding:26px 24px 6px;' + VF + 'color:#fff"><span style="font-size:18px;font-weight:900;letter-spacing:-1px">' + s.name + '<span style="color:' + s.color + '">.</span></span><span style="float:right;font-size:12px;color:#aaa;padding-top:5px">' + wk.no + ' · ' + P.dd + ' 주말</span></td></tr>';
  if (cov.length >= 2) {
    h += '<tr><td style="padding:14px 24px 0"><table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse"><tr>';
    cov.forEach(function (x) { h += '<td width="' + Math.floor(100 / cov.length) + '%" style="padding:0 2px">' + vImg_(x.img, 140, 190) + '</td>'; });
    h += '</tr></table></td></tr>';
  }
  h += '<tr><td style="padding:22px 24px 8px;' + VF + 'color:#fff">'
     + '<div style="font-size:13px;font-weight:800;color:' + (m === 'su' ? s.color : '#8fa6ff') + '">' + mlEsc_(P.reg) + ' · ' + mlEsc_(P.il) + '</div>'
     + '<div style="font-size:34px;line-height:1.2;font-weight:900;letter-spacing:-1.2px;margin-top:8px">이번 주말<br>' + (m === 'su' ? '아이와 갈 곳' : mlEsc_(P.il)) + ' <span style="color:' + (m === 'su' ? s.color : '#8fa6ff') + '">' + L.length + P.unit + '</span></div>'
     + '<div style="font-size:14px;color:#bbb;margin-top:10px">한 장씩 넘겨 보듯 내려 보세요. ‘이번 주 시작’·‘마지막 주’ 표시를 붙였어요.</div></td></tr>';
  // 카드
  cards.forEach(function (x, i) {
    var no = (i < 9 ? '0' : '') + (i + 1), b = mlBadge_(x.rk);
    h += '<tr><td style="padding:26px 24px 0;' + VF + 'color:#fff">'
       + (x.img ? '<a href="' + H(x) + '">' + vImg_(x.img, 552, 0, ';max-height:620px;object-fit:cover') + '</a>' : '<div style="height:90px;background:' + s.color + '"></div>')
       + '<div style="padding:16px 0 0">'
       + '<span style="font-size:15px;font-weight:900;color:' + (m === 'su' ? s.color : '#8fa6ff') + '">' + no + '</span>'
       + (b ? ' <span style="font-size:11px;font-weight:800;color:#111;background:' + (x.rk === 1 ? '#ff6b57' : '#fff') + ';padding:2px 7px;margin-left:6px">' + b + '</span>' : '')
       + '<div style="font-size:22px;line-height:1.3;font-weight:900;letter-spacing:-.5px;margin-top:4px"><a href="' + H(x) + '" style="color:#fff;text-decoration:none">' + mlEsc_(x.n) + '</a></div>'
       + '<div style="font-size:14px;line-height:1.75;color:#ddd;margin-top:8px">📍 ' + mlEsc_([x.c || x.r, x.v].filter(String).join(' · '))
       + '<br>🗓 ' + mlEsc_([vDate_(x), x.tm].filter(String).join(' | '))
       + ((x.p || x.age) ? '<br>🎟 ' + mlEsc_([x.p, x.age].filter(String).join(' · ')) : '') + '</div>'
       + '<a href="' + H(x) + '" style="display:inline-block;margin-top:12px;font-size:14px;font-weight:800;color:#111;background:#fff;text-decoration:none;padding:9px 14px">공식 안내·예매 →</a></div></td></tr>';
  });
  var more = L.length - cards.length - P.ap.length;
  h += '<tr><td align="center" style="padding:36px 24px 8px;' + VF + 'color:#fff"><div style="font-size:15px;color:#bbb">' + (more > 0 ? '여기 못 담은 ' + more + P.unit + '도 있어요' : '이번 주 목록은 누리집에도 있어요') + '</div>'
     + '<a href="' + P.links.site + '" style="display:inline-block;margin-top:12px;background:' + s.color + ';color:#fff;text-decoration:none;font-size:17px;font-weight:900;padding:17px 30px">' + (more > 0 ? '나머지 ' + more + P.unit + ' 보기 →' : s.name + '에서 보기 →') + '</a></td></tr>';
  return '<div style="background:#111;padding:10px 0 0"><table cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin:0 auto;background:#111;border-collapse:collapse">' + h + vFoot_(P, true) + '</table></div>';
}

/* ───────── 2안: 주말 달력형 (요일별 한눈표 + 마감 임박 먼저) ───────── */
function vB_(m, sub, wk, L) {
  var P = vPrep_(m, sub, wk, L), s = P.s, H = P.href;
  var days = [-2, -1, 0, 1].map(function (k) { var d = addDays_(P.sat, k); return { iso: fmt_(d), lab: ['목', '금', '토', '일'][k + 2], n: Number(fmt_(d).slice(8)) }; });
  function on(x, d) { return (!x.sd || x.sd <= d.iso) && (!x.ed || x.ed >= d.iso); }
  var h = '';
  // 머리: 브랜드색 띠 (바깥 전체 폭까지 칠함)
  h += '<tr><td style="padding:28px 26px 24px;' + VF + 'color:#fff">'
     + '<div style="font-size:14px;font-weight:800;opacity:.85">' + s.name + ' · ' + wk.no + '</div>'
     + '<div style="font-size:15px;font-weight:800;margin-top:14px">' + mlEsc_(P.reg) + ' · ' + mlEsc_(P.il) + '</div>'
     + '<div style="font-size:40px;line-height:1.1;font-weight:900;letter-spacing:-1.5px;margin-top:6px">' + days[0].n + '–' + days[3].n + '일, ' + L.length + P.unit + '</div>'
     + '<div style="font-size:14px;margin-top:10px;opacity:.9">요일별로 볼 수 있는 곳을 표로 먼저 보여 드려요.</div></td></tr>';
  var hdr = h; h = '';
  // 달력표
  var pool = P.see.filter(function (x) { return x.rk !== 3; }).slice(0, 14);
  h += '<tr><td style="background:#fff;padding:22px 16px 6px"><table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;table-layout:fixed">';
  h += '<tr>' + days.map(function (d) { var we = d.lab === '토' || d.lab === '일'; return '<td style="' + VF + 'padding:0 3px 8px;text-align:center"><div style="font-size:12px;font-weight:800;color:' + (we ? s.color : '#888') + '">' + d.lab + '</div><div style="font-size:22px;font-weight:900;color:' + (we ? s.color : '#171717') + '">' + d.n + '</div></td>'; }).join('') + '</tr><tr>';
  days.forEach(function (d) {
    var xs = pool.filter(function (x) { return on(x, d); }).slice(0, 4);
    h += '<td valign="top" style="padding:0 3px;' + VF + '">' + xs.map(function (x) {
      return '<a href="' + H(x) + '" style="display:block;text-decoration:none;color:#171717;margin-bottom:6px;background:' + (x.rk === 1 ? '#fff0ec' : '#f4f3ef') + ';border-top:3px solid ' + (x.rk === 1 ? '#e2412b' : s.color) + '">'
        + (x.img ? '<img src="' + x.img + '" width="130" style="display:block;width:100%;height:84px;object-fit:cover;border:0" alt="">' : '')
        + '<div style="padding:5px 6px 7px;font-size:11.5px;line-height:1.35;font-weight:800;word-break:keep-all">' + mlEsc_(String(x.n).replace(/\s*\[[^\]]*\]\s*$/, '').slice(0, 22)) + '</div></a>';
    }).join('') + (pool.filter(function (x) { return on(x, d); }).length > 4 ? '<div style="font-size:11px;color:#888;text-align:center">+' + (pool.filter(function (x) { return on(x, d); }).length - 4) + '</div>' : '') + '</td>';
  });
  h += '</tr></table><div style="' + VF + 'font-size:11.5px;color:#888;padding:4px 4px 0"><span style="color:#e2412b">■</span> 이번 주가 마지막 &nbsp; <span style="color:' + s.color + '">■</span> 진행 중</div></td></tr>';
  // 목록: 마지막 주 → 이번 주 시작 → 진행 중 → 상시 (Time Out식 왼쪽 사진·오른쪽 글)
  var groups = [[1, '⏰ 이번 주가 마지막', '#e2412b'], [0, '🆕 이번 주 시작', s.color], [2, '진행 중', '#171717'], [3, '언제 가도 되는 곳', '#777']];
  groups.forEach(function (g) {
    var xs = P.see.filter(function (x) { return x.rk === g[0]; }).slice(0, g[0] === 3 ? 3 : 5);
    if (!xs.length) return;
    h += '<tr><td style="background:#fff;padding:22px 26px 2px;' + VF + '"><div style="font-size:18px;font-weight:900;color:' + g[2] + ';border-bottom:2px solid ' + g[2] + ';padding-bottom:8px">' + g[1] + ' <span style="font-size:14px">' + xs.length + '</span></div>';
    xs.forEach(function (x) {
      h += '<table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;border-bottom:1px solid #eee"><tr>'
         + '<td width="118" valign="top" style="padding:14px 14px 14px 0"><a href="' + H(x) + '">' + (x.img ? '<img src="' + x.img + '" width="104" style="display:block;width:104px;height:138px;object-fit:cover;border:0" alt="">' : '<div style="width:104px;height:138px;background:#f4f3ef"></div>') + '</a></td>'
         + '<td valign="top" style="padding:14px 0;' + VF + '"><a href="' + H(x) + '" style="font-size:17px;line-height:1.35;font-weight:900;color:#171717;text-decoration:none">' + mlEsc_(x.n) + '</a>'
         + '<div style="font-size:13.5px;color:#555;margin-top:6px">' + mlEsc_([x.c || x.r, x.v].filter(String).join(' · ')) + '</div>'
         + '<div style="font-size:14px;font-weight:800;margin-top:3px">' + mlEsc_([vWhen_(x), x.p].filter(String).join(' · ')) + '</div>'
         + '<a href="' + H(x) + '" style="display:inline-block;margin-top:8px;font-size:13px;font-weight:800;color:' + s.color + ';text-decoration:none">공식 안내 →</a></td></tr></table>';
    });
    h += '</td></tr>';
  });
  h += '<tr><td align="center" style="background:#fff;padding:30px 26px 10px;' + VF + '"><a href="' + P.links.site + '" style="display:inline-block;background:#171717;color:#fff;text-decoration:none;font-size:16px;font-weight:900;padding:16px 28px">전체 ' + L.length + P.unit + ' 달력으로 보기 →</a></td></tr>';
  // 바깥: 위 띠는 브랜드색, 아래는 흰색 — 둘 다 메일 화면 전체 폭을 채운다
  var T = '<table cellpadding="0" cellspacing="0" width="100%" style="max-width:640px;margin:0 auto;border-collapse:collapse">';
  return '<table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse"><tr><td style="background:' + s.color + '">' + T + hdr + '</table></td></tr><tr><td style="background:#fff">' + T + h + vFoot_(P) + '</table></td></tr></table>';
}

/* ───────── 3안: 편지형 매거진 (목차 → 에디터 픽 → 상자 카드) ───────── */
function vC_(m, sub, wk, L) {
  var P = vPrep_(m, sub, wk, L), s = P.s, H = P.href;
  var withImg = P.see.filter(function (x) { return x.img; });
  var hero = withImg[0] || P.see[0], rest = P.see.filter(function (x) { return x !== hero; });
  rest.sort(function (a, b) { return (!!b.img) - (!!a.img) || a.rk - b.rk; });
  var grid = rest.slice(0, 6), last = P.see.filter(function (x) { return x.rk === 1; }), fresh = P.see.filter(function (x) { return x.rk === 0; });
  var tint = m === 'su' ? '#fff3ea' : '#eef1ff';
  var h = '';
  h += '<tr><td style="padding:22px 28px 0;' + VF + '"><span style="font-size:21px;font-weight:900;letter-spacing:-1px;color:#171717">' + s.name + '<span style="color:' + s.color + '">.</span></span><span style="float:right;font-size:12px;color:#888;padding-top:6px">' + wk.no + ' · 매주 목요일</span></td></tr>';
  // 제목: 뉴닉식 하이라이트 상자
  h += '<tr><td style="padding:26px 28px 6px;' + VF + '"><div style="font-size:13px;font-weight:800;color:' + s.color + '">' + mlEsc_(P.reg) + ' · ' + mlEsc_(P.il) + '</div>'
     + '<div style="font-size:30px;line-height:1.45;font-weight:900;letter-spacing:-1px;margin-top:8px;color:#171717">이번 주말 ' + mlEsc_(P.reg) + '에서<br><span style="background:' + s.color + ';color:#fff;padding:0 8px">' + (m === 'su' ? '아이와 갈 곳 ' : mlEsc_(P.il) + ' ') + L.length + P.unit + '</span></div></td></tr>';
  // 목차 (Morning Brew 'In today's newsletter')
  var toc = [];
  if (last.length) toc.push('⏰ 이번 주가 마지막인 ' + last.length + P.unit);
  if (fresh.length) toc.push('🆕 이번 주 새로 시작하는 ' + fresh.length + P.unit);
  toc.push('📍 ' + mlEsc_(P.reg) + '에서 지금 볼 수 있는 ' + P.see.length + P.unit + ' 전체');
  if (P.ap.length) toc.push('✍️ 지금 신청 받는 프로그램 ' + P.ap.length + '개');
  h += '<tr><td style="padding:14px 28px 6px;' + VF + '"><div style="background:' + tint + ';padding:16px 18px;font-size:15px;line-height:1.9;color:#171717"><b>이번 메일에서</b><br>' + toc.join('<br>') + '</div></td></tr>';
  // 에디터 픽
  if (hero) {
    h += '<tr><td style="padding:26px 28px 4px;' + VF + '"><div style="font-size:12px;font-weight:900;letter-spacing:2px;color:' + s.color + '">이번 주 첫 번째</div>'
       + '<a href="' + H(hero) + '" style="display:block;font-size:24px;line-height:1.3;font-weight:900;color:#171717;text-decoration:none;margin:6px 0 14px">' + mlEsc_(hero.n) + '</a>'
       + (hero.img ? '<a href="' + H(hero) + '">' + vImg_(hero.img, 544, 0, ';max-height:560px;object-fit:cover') + '</a>' : '')
       + '<table cellpadding="0" cellspacing="0" width="100%" style="margin-top:12px;border-collapse:collapse;font-size:14px">'
       + [['장소', [hero.c || hero.r, hero.v].filter(String).join(' · ')], ['일정', [vDate_(hero), hero.tm].filter(String).join(' | ')], ['가격', hero.p], ['관람', hero.age]].filter(function (r) { return r[1]; })
         .map(function (r) { return '<tr><td width="54" style="' + VF + 'padding:5px 0;color:#888;font-weight:700;border-bottom:1px solid #eee">' + r[0] + '</td><td style="' + VF + 'padding:5px 0;font-weight:700;border-bottom:1px solid #eee">' + mlEsc_(r[1]) + '</td></tr>'; }).join('')
       + '</table><a href="' + H(hero) + '" style="display:inline-block;margin-top:14px;background:' + s.color + ';color:#fff;font-size:14px;font-weight:800;text-decoration:none;padding:10px 16px">공식 안내·예매 보기 →</a></td></tr>';
  }
  // 상자 카드 2열
  if (grid.length) {
    h += '<tr><td style="padding:30px 28px 4px;' + VF + '"><div style="font-size:12px;font-weight:900;letter-spacing:2px;color:' + s.color + '">이번 주 더 볼 곳</div></td></tr><tr><td style="padding:6px 20px 0"><table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:separate;border-spacing:8px">';
    for (var i = 0; i < grid.length; i += 2) {
      h += '<tr>';
      [grid[i], grid[i + 1]].forEach(function (x) {
        if (!x) { h += '<td width="50%"></td>'; return; }
        var b = mlBadge_(x.rk);
        h += '<td width="50%" valign="top" style="border:1px solid #e4e2dc;border-radius:10px;overflow:hidden;' + VF + '"><a href="' + H(x) + '" style="text-decoration:none;color:#171717">'
           + (x.img ? '<img src="' + x.img + '" width="262" style="display:block;width:100%;height:220px;object-fit:cover;border:0;border-radius:10px 10px 0 0" alt="">' : '')
           + '<div style="padding:10px 12px 14px">' + (b ? '<div style="font-size:11px;font-weight:900;color:' + (x.rk === 1 ? '#e2412b' : s.color) + '">' + b + '</div>' : '')
           + '<div style="font-size:15px;line-height:1.35;font-weight:900;margin-top:2px">' + mlEsc_(x.n) + '</div>'
           + '<div style="font-size:12.5px;color:#666;margin-top:4px">' + mlEsc_(x.c || x.r) + ' · ' + mlEsc_(vWhen_(x)) + '</div></div></a></td>';
      });
      h += '</tr>';
    }
    h += '</table></td></tr>';
  }
  var arts = wk.feed.filter(function (a) { return a.img; }).slice(0, 2);
  if (arts.length) {
    h += '<tr><td style="padding:26px 28px 4px;' + VF + '"><div style="font-size:12px;font-weight:900;letter-spacing:2px;color:' + s.color + '">읽을거리</div>'
       + arts.map(function (a) { var u = s.site + '/news/' + a.id + '.html'; return '<table cellpadding="0" cellspacing="0" width="100%" style="margin-top:12px"><tr><td width="92" valign="top"><a href="' + u + '"><img src="' + s.site + '/' + a.img + '" width="80" style="display:block;width:80px;height:80px;object-fit:cover;border:0;border-radius:8px" alt=""></a></td><td valign="top" style="' + VF + '"><a href="' + u + '" style="font-size:15px;line-height:1.4;font-weight:800;color:#171717;text-decoration:none">' + mlEsc_(String(a.t).replace(/^\[임시\]\s*/, '')) + '</a></td></tr></table>'; }).join('') + '</td></tr>';
  }
  var more = L.length - 1 - grid.length - P.ap.length;
  h += '<tr><td style="padding:30px 28px 8px;' + VF + '"><a href="' + P.links.site + '" style="display:block;text-align:center;background:#171717;color:#fff;text-decoration:none;font-size:16px;font-weight:900;padding:17px 10px;border-radius:8px">' + (more > 0 ? '나머지 ' + more + P.unit + '까지 모두 보기 →' : s.name + '에서 자세히 보기 →') + '</a>'
     + '<div style="text-align:center;font-size:13px;color:#666;margin-top:12px">같이 갈 사람이 있다면 이 메일을 그대로 전달해 주세요.</div></td></tr>';
  return '<div style="background:#fff;border-top:6px solid ' + s.color + '"><table cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin:0 auto;background:#fff;border-collapse:collapse">' + h + '<tr><td style="border-top:1px solid #ddd"></td></tr>' + vFoot_(P) + '</table></div>';
}

/* 견본: 1·2·3안을 한 번에 보내기 (구독자 시트는 건드리지 않음) */
function testMail3() {
  var me = 'eboyou@naver.com', x = SITE === 'ci' ? ['ci', '경기:고양', '연극·뮤지컬,전시'] : ['su', '서울:강북', 'a1'];
  var wk = mlWeek_(x[0]), row = [me, x[0], x[1], x[2], '구독', 'TEST', '', '', '', 0];
  var reg = mlRegLabel_(x[1]), il = interestLabel_(x[0], x[2]);
  [['1안 카드뉴스형', vA_, function (L) { return '이번 주말 ' + reg + ', ' + il + ' ' + L.length + '편 한눈에'; }],
   ['2안 주말 달력형', vB_, function (L) { var n = L.filter(function (y) { return y.rk === 1; }).length; return (n ? '⏰ 이번 주가 마지막인 ' + n + '편 포함 · ' : '') + reg + ' 주말 달력 ' + L.length + '편'; }],
   ['3안 편지형', vC_, function (L) { return '구독자님, 이번 주말 ' + reg + '에서 볼 ' + L.length + '편 골랐어요'; }]].forEach(function (v) {
    var L = mlPickFor_(x[0], row, wk);
    MailApp.sendEmail({ to: me, subject: '[견본 ' + v[0] + '] ' + v[2](L), htmlBody: v[1](x[0], row, wk, L), name: ML[x[0]].name });
  });
  mlLog_('메일', '시안 1·2·3안 견본 보냄 → ' + me);
}

/* ───────── 2안 개정: 큐레이션 글 추가 (편집자 노트 · 고른 기준 · 한 편마다 '왜 골랐나') ─────────
   모든 문장은 데이터에 있는 사실(기간·회차 시간·가격·관람 연령)에서만 만든다. 없는 내용은 지어내지 않는다. */
function vD_(s) { var d = new Date(s + 'T00:00:00+09:00'); return Number(s.slice(5, 7)) + '월 ' + Number(s.slice(8)) + '일(' + '일월화수목금토'[d.getUTCDay() === undefined ? 0 : new Date(d.getTime() + 9 * 3600e3).getUTCDay()] + ')'; }
function vDays_(x) { return (x.sd && x.ed) ? Math.round((new Date(x.ed) - new Date(x.sd)) / 864e5) + 1 : 0; }
function vFree_(x) { return /무료/.test(x.p || ''); }
function vMinPrice_(x) { var m = String(x.p || '').replace(/,/g, '').match(/\d{4,6}/g); return m ? Math.min.apply(null, m.map(Number)) : 0; }
function vWhy_(x, m) {
  var w = [], n = vDays_(x), t = String(x.tm || '');
  if (x.rk === 1 && x.ed) w.push(vD_(x.ed) + '에 끝나요. 이번 주말이 마지막 기회예요.');
  else if (n === 1 && x.sd) w.push(vD_(x.sd) + ' 하루만 열려요.');
  else if (n >= 2 && n <= 4) w.push(n + '일만 열리는 짧은 일정이에요.');
  else if (x.rk === 0 && x.sd) w.push(vD_(x.sd) + '에 새로 시작했어요.');
  else if (x.rk === 3) w.push('오래 열리는 곳이라 이번 주가 바쁘면 다음에 가도 돼요.');
  else if (x.ed) w.push(vD_(x.ed) + '까지 열려 여유 있게 고를 수 있어요.');
  if (vFree_(x)) w.push('무료예요.');
  else { var mp = vMinPrice_(x); if (mp && mp <= 20000) w.push(mp.toLocaleString('ko-KR') + '원부터라 부담이 덜해요.'); }
  if (/(^|[^\d])(10|11):\d\d/.test(t)) w.push('오전 회차가 있어 오전 나들이로 맞아요.');
  else if (/(19|20):\d\d/.test(t) && m !== 'su') w.push('저녁 회차가 있어 퇴근 후에도 갈 수 있어요.');
  if (x.age && /개월|전체|누구나/.test(x.age)) w.push((x.age.indexOf('전체') >= 0 ? '전체 관람가' : x.age + '부터 볼 수 있어') + ' 아이와 함께 가기 좋아요.');
  return w.slice(0, 2).join(' ');
}
function vB2_(m, sub, wk, L) {
  var P = vPrep_(m, sub, wk, L), s = P.s, H = P.href;
  if (m === 'su') { P.see = P.see.slice(0, 20); }
  var days = [-2, -1, 0, 1].map(function (k) { var d = addDays_(P.sat, k); return { iso: fmt_(d), lab: ['목', '금', '토', '일'][k + 2], n: Number(fmt_(d).slice(8)) }; });
  function on(x, d) { return (!x.sd || x.sd <= d.iso) && (!x.ed || x.ed >= d.iso); }
  var see = P.see, last = see.filter(function (x) { return x.rk === 1; }), fresh = see.filter(function (x) { return x.rk === 0; });
  var short = see.filter(function (x) { var n = vDays_(x); return n >= 1 && n <= 4; }), free = see.filter(vFree_);
  var satN = see.filter(function (x) { return on(x, days[2]); }).length;
  // 이번 주 주제: 데이터에서 가장 두드러진 흐름 하나
  var theme;
  if (short.length >= 2) theme = ['짧게 열리고 닫히는 주말', '이번 주 ' + P.reg + '에는 2~4일만 열리는 무대가 ' + short.length + '편이에요. 다음 주엔 없을 것들부터 챙겼어요.'];
  else if (last.length >= 2) theme = ['끝나기 전에', '이번 주에 막을 내리는 것이 ' + last.length + '편이에요. 놓치기 아까운 것부터 앞에 뒀어요.'];
  else if (free.length >= 2) theme = ['돈 안 드는 주말', '무료로 볼 수 있는 곳이 ' + free.length + '곳이에요. 부담 없이 들르기 좋은 곳부터 골랐어요.'];
  else theme = ['새로 열리는 무대', '이번 주 새로 시작하는 것이 ' + fresh.length + '편이에요. 처음 열리는 주에 먼저 보는 것도 방법이에요.'];
  var h = '';
  h += '<tr><td style="padding:28px 26px 24px;' + VF + 'color:#fff">'
     + '<div style="font-size:14px;font-weight:800;opacity:.85">' + s.name + ' · ' + wk.no + ' · 이번 주 주제</div>'
     + '<div style="font-size:38px;line-height:1.15;font-weight:900;letter-spacing:-1.5px;margin-top:12px">' + theme[0] + '</div>'
     + '<div style="font-size:16px;font-weight:800;margin-top:12px">' + mlEsc_(P.reg) + ' · ' + mlEsc_(P.il) + ' · ' + days[0].n + '–' + days[3].n + '일 ' + see.length + P.unit + '</div></td></tr>';
  var hdr = h; h = '';
  // 편집자 노트
  var note = [theme[1]];
  if (last.length) note.push('이번 주가 마지막인 것도 있어요. ' + last.map(function (x) { return '‘' + String(x.n).replace(/\s*\[[^\]]*\]\s*$/, '') + '’'; }).slice(0, 2).join(', ') + '.');
  note.push('토요일 하루만 놓고 봐도 갈 수 있는 곳이 ' + satN + P.unit + '이라, 아래 달력에서 가능한 날을 먼저 보고 고르시면 돼요.');
  h += '<tr><td style="background:#fff;padding:26px 26px 6px;' + VF + '"><div style="font-size:12px;font-weight:900;letter-spacing:2px;color:' + s.color + '">편집자 노트</div>'
     + '<div style="font-size:16.5px;line-height:1.8;color:#222;margin-top:8px">' + note.map(mlEsc_).join(' ').replace(/‘/g, '‘') + '</div>'
     + '<div style="font-size:13px;color:#888;margin-top:8px">— ' + s.name + ' 편집팀</div></td></tr>';
  // 고른 기준
  h += '<tr><td style="background:#fff;padding:14px 26px 4px;' + VF + '"><div style="background:#f4f3ef;padding:14px 16px;font-size:13.5px;line-height:1.75;color:#444"><b style="color:#171717">이렇게 골랐어요</b><br>'
     + '· ' + mlEsc_(P.reg) + '에서 ' + days[0].n + '~' + days[3].n + '일에 볼 수 있는 ' + mlEsc_(P.il) + ' 중에서<br>'
     + '· 이번 주에 끝나는 것 → 새로 시작한 것 → 계속 열리는 것 순서로<br>'
     + '· 정보는 공공 공연·전시 자료(KOPIS 등)와 공식 안내를 기준으로, 일정·가격은 바뀔 수 있어요</div></td></tr>';
  // 달력표
  var pool = see.filter(function (x) { return x.rk !== 3; }).slice(0, 14);
  h += '<tr><td style="background:#fff;padding:24px 16px 6px"><div style="' + VF + 'font-size:12px;font-weight:900;letter-spacing:2px;color:' + s.color + ';padding:0 10px 10px">요일별로 보기</div><table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;table-layout:fixed">';
  h += '<tr>' + days.map(function (d) { var we = d.lab === '토' || d.lab === '일'; return '<td style="' + VF + 'padding:0 3px 8px;text-align:center"><div style="font-size:12px;font-weight:800;color:' + (we ? s.color : '#888') + '">' + d.lab + '</div><div style="font-size:22px;font-weight:900;color:' + (we ? s.color : '#171717') + '">' + d.n + '</div></td>'; }).join('') + '</tr><tr>';
  days.forEach(function (d) {
    var all = pool.filter(function (x) { return on(x, d); }), xs = all.slice(0, 4);
    h += '<td valign="top" style="padding:0 3px;' + VF + '">' + xs.map(function (x) {
      return '<a href="' + H(x) + '" style="display:block;text-decoration:none;color:#171717;margin-bottom:6px;background:' + (x.rk === 1 ? '#fff0ec' : '#f4f3ef') + ';border-top:3px solid ' + (x.rk === 1 ? '#e2412b' : s.color) + '">'
        + (x.img ? '<img src="' + x.img + '" width="130" style="display:block;width:100%;height:84px;object-fit:cover;border:0" alt="">' : '')
        + '<div style="padding:5px 6px 7px;font-size:11.5px;line-height:1.35;font-weight:800;word-break:keep-all">' + mlEsc_(String(x.n).replace(/\s*\[[^\]]*\]\s*$/, '').slice(0, 22)) + '</div></a>';
    }).join('') + (all.length > 4 ? '<div style="font-size:11px;color:#888;text-align:center">+' + (all.length - 4) + '</div>' : '') + '</td>';
  });
  h += '</tr></table><div style="' + VF + 'font-size:11.5px;color:#888;padding:4px 10px 0"><span style="color:#e2412b">■</span> 이번 주가 마지막 &nbsp; <span style="color:' + s.color + '">■</span> 진행 중</div></td></tr>';
  // 묶음별 목록 + 묶음 소개 + 한 편마다 '왜 골랐나'
  var groups = [[1, '⏰ 이번 주가 마지막', '#e2412b', '다음 주에는 볼 수 없어요. 갈 수 있다면 이것부터.'],
                [0, '🆕 이번 주 시작', s.color, '막 문을 연 것들이에요. 첫 주라 정보가 가장 정확할 때예요.'],
                [2, '진행 중', '#171717', '이번 주가 아니어도 되지만, 함께 묶어 가기 좋아요.'],
                [3, '언제 가도 되는 곳', '#777', '오래 열리는 곳이라 일정이 빌 때 꺼내 보세요.']];
  groups.forEach(function (g) {
    var xs = see.filter(function (x) { return x.rk === g[0]; }).slice(0, g[0] === 3 ? 3 : 5);
    if (!xs.length) return;
    h += '<tr><td style="background:#fff;padding:26px 26px 2px;' + VF + '"><div style="font-size:18px;font-weight:900;color:' + g[2] + ';border-bottom:2px solid ' + g[2] + ';padding-bottom:8px">' + g[1] + ' <span style="font-size:14px">' + xs.length + '</span></div>'
       + '<div style="font-size:13.5px;color:#666;padding-top:8px">' + g[3] + '</div>';
    xs.forEach(function (x) {
      var why = vWhy_(x, m);
      h += '<table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;border-bottom:1px solid #eee"><tr>'
         + '<td width="118" valign="top" style="padding:14px 14px 14px 0"><a href="' + H(x) + '">' + (x.img ? '<img src="' + x.img + '" width="104" style="display:block;width:104px;height:138px;object-fit:cover;border:0" alt="">' : '<div style="width:104px;height:138px;background:' + s.color + ';color:#fff;' + VF + 'font-size:13px;font-weight:900;line-height:1.3;padding:10px;box-sizing:border-box">' + mlEsc_(x.g || '') + '</div>') + '</a></td>'
         + '<td valign="top" style="padding:14px 0;' + VF + '"><a href="' + H(x) + '" style="font-size:17px;line-height:1.35;font-weight:900;color:#171717;text-decoration:none">' + mlEsc_(x.n) + '</a>'
         + (why ? '<div style="font-size:14px;line-height:1.6;color:#171717;margin-top:7px;padding-left:9px;border-left:3px solid ' + g[2] + '"><b>고른 이유</b> ' + mlEsc_(why) + '</div>' : '')
         + '<div style="font-size:13px;color:#555;margin-top:7px">📍 ' + mlEsc_([x.c || x.r, x.v].filter(String).join(' · ')) + '</div>'
         + '<div style="font-size:13px;color:#555;margin-top:2px">🗓 ' + mlEsc_([vDate_(x), x.tm].filter(String).join(' | ')) + (x.p ? ' · ' + mlEsc_(x.p) : '') + '</div>'
         + '<a href="' + H(x) + '" style="display:inline-block;margin-top:8px;font-size:13px;font-weight:800;color:' + s.color + ';text-decoration:none">공식 안내 →</a></td></tr></table>';
    });
    h += '</td></tr>';
  });
  var arts = wk.feed.filter(function (a) { return a.img; }).slice(0, 2);
  if (arts.length) h += '<tr><td style="background:#fff;padding:26px 26px 4px;' + VF + '"><div style="font-size:18px;font-weight:900;border-bottom:2px solid #171717;padding-bottom:8px">더 읽을거리</div>'
     + arts.map(function (a) { var u = s.site + '/news/' + a.id + '.html'; return '<table cellpadding="0" cellspacing="0" width="100%" style="margin-top:12px"><tr><td width="92" valign="top"><a href="' + u + '"><img src="' + s.site + '/' + a.img + '" width="80" style="display:block;width:80px;height:80px;object-fit:cover;border:0" alt=""></a></td><td valign="top" style="' + VF + '"><a href="' + u + '" style="font-size:15px;line-height:1.4;font-weight:800;color:#171717;text-decoration:none">' + mlEsc_(String(a.t).replace(/^\[임시\]\s*/, '')) + '</a></td></tr></table>'; }).join('') + '</td></tr>';
  h += '<tr><td align="center" style="background:#fff;padding:30px 26px 6px;' + VF + '"><a href="' + P.links.site + '" style="display:inline-block;background:#171717;color:#fff;text-decoration:none;font-size:16px;font-weight:900;padding:16px 28px">전체 ' + L.length + P.unit + ' 달력으로 보기 →</a>'
     + '<div style="font-size:13px;color:#666;margin-top:12px">같이 갈 사람이 있다면 이 메일을 그대로 전달해 주세요.</div></td></tr>';
  var T = '<table cellpadding="0" cellspacing="0" width="100%" style="max-width:640px;margin:0 auto;border-collapse:collapse">';
  return '<table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse"><tr><td style="background:' + s.color + '">' + T + hdr + '</table></td></tr><tr><td style="background:#fff">' + T + h + vFoot_(P) + '</table></td></tr></table>';
}
function testMail2() {
  var me = 'eboyou@naver.com', x = SITE === 'ci' ? ['ci', '경기:고양', '연극·뮤지컬,전시'] : ['su', '서울:강북', 'a1'];
  var wk = mlWeek_(x[0]), row = [me, x[0], x[1], x[2], '구독', 'TEST', '', '', '', 0], L = mlPickFor_(x[0], row, wk);
  MailApp.sendEmail({ to: me, subject: '[견본 2안 수정] 이번 주말 ' + mlRegLabel_(x[1]) + ', 무엇을 왜 골랐는지 적었어요', htmlBody: vB2_(x[0], row, wk, L), name: ML[x[0]].name });
}

/* ───────── 2안 3차: 진짜 달력(월~일 7칸, 기간 막대) · 큰 카피 · INDEX 탭 ───────── */
function vCopy_(P, see, last, fresh, short, free) {
  // [큰 카피, 작은 설명] — 문장은 카피, 숫자는 모두 데이터
  if (short.length >= 2) return ['이번 주말만<br>열리는 무대.', P.reg + '에서 4일 이하로 짧게 여는 ' + mlEsc_(P.il) + ' ' + short.length + '편. 다음 주엔 없어요.'];
  if (last.length >= 2) return ['이번 주,<br>막이 내린다.', P.reg + '에서 이번 주에 끝나는 ' + last.length + '편부터 골랐어요.'];
  if (free.length >= 2) return ['0원으로<br>꽉 찬 주말.', P.reg + '에서 무료로 볼 수 있는 ' + free.length + '곳.'];
  return ['막 열린<br>무대부터.', P.reg + '에서 이번 주 새로 시작한 ' + fresh.length + '편.'];
}
function vTab_(no, color) {
  return '<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:8px"><tr>'
    + '<td style="background:#171717;color:#fff;' + VF + 'font-size:10.5px;font-weight:900;letter-spacing:2px;padding:4px 8px 4px 9px;border-radius:0 10px 10px 0">INDEX</td>'
    + '<td style="background:' + color + ';color:#fff;' + VF + 'font-size:10.5px;font-weight:900;padding:4px 9px;border-radius:0 10px 10px 0">' + no + '</td></tr></table>';
}
function vB3_(m, sub, wk, L) {
  var P = vPrep_(m, sub, wk, L), s = P.s, H = P.href;
  if (m === 'su') P.see = P.see.slice(0, 20);
  var see = P.see, wkd = [], i;
  for (i = -5; i <= 1; i++) { var d = addDays_(P.sat, i); wkd.push({ iso: fmt_(d), lab: '월화수목금토일'[i + 5], n: Number(fmt_(d).slice(8)), we: i >= 0 }); }
  var last = see.filter(function (x) { return x.rk === 1; }), fresh = see.filter(function (x) { return x.rk === 0; });
  var short = see.filter(function (x) { var n = vDays_(x); return n >= 1 && n <= 4; }), free = see.filter(vFree_);
  var cp = vCopy_(P, see, last, fresh, short, free), tint = m === 'su' ? '#fff3ea' : '#eef1ff';
  function nm(x) { return String(x.n).replace(/\s*\[[^\]]*\]\s*$/, ''); }
  var h = '';
  // 머리: 큰 카피
  h += '<tr><td style="padding:30px 26px 30px;' + VF + 'color:#fff">'
     + '<table cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td style="background:#fff;color:' + s.color + ';' + VF + 'font-size:11px;font-weight:900;letter-spacing:2px;padding:4px 9px;border-radius:0 10px 10px 0">' + (m === 'su' ? 'SMALL UNIVERSE' : 'CULTURE INDEX') + '</td><td style="' + VF + 'font-size:12px;font-weight:800;color:#fff;padding-left:10px;opacity:.85">' + wk.no + ' · ' + wkd[3].n + '–' + wkd[6].n + '일</td></tr></table>'
     + '<div style="font-size:46px;line-height:1.08;font-weight:900;letter-spacing:-2px;margin-top:18px">' + cp[0] + '</div>'
     + '<div style="font-size:17px;line-height:1.5;font-weight:800;margin-top:14px">' + cp[1] + '</div></td></tr>';
  var hdr = h; h = '';
  // 편집자 노트(짧게)
  var note = [];
  if (last.length) note.push('이번 주가 마지막: ' + last.slice(0, 2).map(function (x) { return '‘' + nm(x) + '’'; }).join(', ') + '.');
  note.push('토요일에 갈 수 있는 곳은 ' + see.filter(function (x) { return (!x.sd || x.sd <= wkd[5].iso) && (!x.ed || x.ed >= wkd[5].iso); }).length + P.unit + '. 달력에서 되는 날부터 보세요.');
  h += '<tr><td style="background:#fff;padding:24px 26px 4px;' + VF + '"><div style="font-size:15.5px;line-height:1.75;color:#222">' + note.map(mlEsc_).join(' ') + ' <span style="color:#999">— 편집팀</span></div></td></tr>';
  // 달력: 월~일 7칸, 일정은 기간만큼 이어진 막대
  var bars = see.filter(function (x) { return x.rk !== 3; }).slice(0, 9);
  var C = 'border:1px solid #e3e1db;';
  h += '<tr><td style="background:#fff;padding:20px 18px 4px"><table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;table-layout:fixed;' + C + '">';
  h += '<tr>' + wkd.map(function (d) { return '<td style="' + C + 'background:' + (d.we ? tint : '#fafaf7') + ';padding:7px 6px 6px;' + VF + 'text-align:left;vertical-align:top"><div style="font-size:11px;font-weight:800;color:' + (d.we ? s.color : '#999') + '">' + d.lab + '</div><div style="font-size:20px;line-height:1.1;font-weight:900;color:' + (d.we ? s.color : '#171717') + '">' + d.n + '</div></td>'; }).join('') + '</tr>';
  bars.forEach(function (x) {
    var a = 0, b = 6;
    while (a < 7 && x.sd && x.sd > wkd[a].iso) a++;
    while (b >= 0 && x.ed && x.ed < wkd[b].iso) b--;
    if (a > b) return;
    var span = b - a + 1, col = x.rk === 1 ? '#e2412b' : s.color, cut = Math.max(5, span * 6);
    var label = (x.sd && x.sd < wkd[0].iso ? '◀ ' : '') + nm(x).slice(0, cut) + (nm(x).length > cut ? '…' : '') + (x.ed && x.ed > wkd[6].iso ? ' ▶' : '');
    h += '<tr>';
    for (var k = 0; k < 7; k++) {
      if (k === a) { h += '<td colspan="' + span + '" style="border-left:1px solid #e3e1db;border-right:1px solid #e3e1db;padding:3px 3px;background:' + (wkd[k].we && span === 1 ? tint : 'transparent') + '"><a href="' + H(x) + '" style="display:block;background:' + col + ';color:#fff;text-decoration:none;' + VF + 'font-size:11.5px;font-weight:800;line-height:1.3;padding:5px 7px;border-radius:4px;white-space:nowrap;overflow:hidden">' + mlEsc_(label) + '</a></td>'; k = b; }
      else if (k < a || k > b) h += '<td style="border-left:1px solid #e3e1db;border-right:1px solid #e3e1db;background:' + (wkd[k].we ? tint : '#fff') + ';padding:3px">&nbsp;</td>';
    }
    h += '</tr>';
  });
  h += '<tr>' + wkd.map(function (d) { return '<td style="border-left:1px solid #e3e1db;border-right:1px solid #e3e1db;border-bottom:1px solid #e3e1db;background:' + (d.we ? tint : '#fff') + ';height:8px"></td>'; }).join('') + '</tr></table>'
     + '<div style="' + VF + 'font-size:11.5px;color:#888;padding:6px 2px 0"><span style="color:#e2412b">■</span> 이번 주가 마지막 &nbsp; <span style="color:' + s.color + '">■</span> 열리는 기간 &nbsp; ◀▶ 이번 주 밖으로 이어짐</div></td></tr>';
  // 묶음
  var groups = [[1, '놓치면 끝.', '이번 주가 마지막', '#e2412b'], [0, '막 열렸다.', '이번 주 시작', s.color], [2, '같이 묶어 가기.', '진행 중', '#171717'], [3, '아무 때나, 언제든.', '오래 여는 곳', '#777']];
  var no = 0;
  groups.forEach(function (g) {
    var xs = see.filter(function (x) { return x.rk === g[0]; }).slice(0, g[0] === 3 ? 3 : 5);
    if (!xs.length) return;
    h += '<tr><td style="background:#fff;padding:34px 26px 4px;' + VF + '"><div style="font-size:12px;font-weight:900;letter-spacing:1px;color:' + g[3] + '">' + g[2] + ' · ' + xs.length + '</div>'
       + '<div style="font-size:30px;line-height:1.15;font-weight:900;letter-spacing:-1px;color:#171717;margin-top:4px;border-bottom:3px solid #171717;padding-bottom:12px">' + g[1] + '</div>';
    xs.forEach(function (x) {
      no++; var why = vWhy_(x, m);
      h += '<table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;border-bottom:1px solid #eee"><tr>'
         + '<td width="128" valign="top" style="padding:16px 14px 16px 0"><a href="' + H(x) + '">' + (x.img ? '<img src="' + x.img + '" width="114" style="display:block;width:114px;height:152px;object-fit:cover;border:0" alt="">' : '<div style="width:114px;height:152px;background:' + s.color + ';color:#fff;' + VF + 'font-size:13px;font-weight:900;padding:10px;box-sizing:border-box">' + mlEsc_(x.g || '') + '</div>') + '</a></td>'
         + '<td valign="top" style="padding:16px 0;' + VF + '">' + vTab_((no < 10 ? '0' : '') + no, g[3])
         + '<a href="' + H(x) + '" style="font-size:18px;line-height:1.3;font-weight:900;color:#171717;text-decoration:none">' + mlEsc_(x.n) + '</a>'
         + (why ? '<div style="font-size:14.5px;line-height:1.6;font-weight:700;color:' + g[3] + ';margin-top:7px">' + mlEsc_(why) + '</div>' : '')
         + '<div style="font-size:13px;color:#555;margin-top:7px">📍 ' + mlEsc_([x.c || x.r, x.v].filter(String).join(' · ')) + '</div>'
         + '<div style="font-size:13px;color:#555;margin-top:2px">🗓 ' + mlEsc_([vDate_(x), x.tm].filter(String).join(' | ')) + (x.p ? ' · ' + mlEsc_(x.p) : '') + '</div>'
         + '<a href="' + H(x) + '" style="display:inline-block;margin-top:9px;font-size:13px;font-weight:800;color:' + s.color + ';text-decoration:none">공식 안내 →</a></td></tr></table>';
    });
    h += '</td></tr>';
  });
  h += '<tr><td style="background:#fff;padding:26px 26px 4px;' + VF + '"><div style="background:#f4f3ef;padding:13px 15px;font-size:12.5px;line-height:1.7;color:#555"><b style="color:#171717">INDEX 기준</b> ' + mlEsc_(P.reg) + '·' + mlEsc_(P.il) + ' 조건으로 ' + wkd[0].n + '~' + wkd[6].n + '일에 볼 수 있는 것을 끝나는 것 → 새로 시작한 것 → 계속 열리는 것 순서로 골랐어요. 정보는 KOPIS 등 공공 자료와 공식 안내 기준이고, 일정·가격은 바뀔 수 있어요.</div></td></tr>';
  h += '<tr><td align="center" style="background:#fff;padding:28px 26px 6px;' + VF + '"><a href="' + P.links.site + '" style="display:inline-block;background:#171717;color:#fff;text-decoration:none;font-size:16px;font-weight:900;padding:16px 28px">전체 ' + L.length + P.unit + ' 달력으로 보기 →</a>'
     + '<div style="font-size:13px;color:#666;margin-top:12px">같이 갈 사람이 있다면 이 메일을 그대로 전달해 주세요.</div></td></tr>';
  var T = '<table cellpadding="0" cellspacing="0" width="100%" style="max-width:640px;margin:0 auto;border-collapse:collapse">';
  return '<table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse"><tr><td style="background:' + s.color + '">' + T + hdr + '</table></td></tr><tr><td style="background:#fff">' + T + h + vFoot_(P) + '</table></td></tr></table>';
}
function testMail2b() {
  var me = 'eboyou@naver.com', x = SITE === 'ci' ? ['ci', '경기:고양', '연극·뮤지컬,전시'] : ['su', '서울:강북', 'a1'];
  var wk = mlWeek_(x[0]), row = [me, x[0], x[1], x[2], '구독', 'TEST', '', '', '', 0], L = mlPickFor_(x[0], row, wk);
  MailApp.sendEmail({ to: me, subject: '[견본 2안 3차] 이번 주말만 열리는 무대 — ' + mlRegLabel_(x[1]), htmlBody: vB3_(x[0], row, wk, L), name: ML[x[0]].name });
}

/* ───────── 2안 확정(가 다이어리형) : 큰 카피 · EDITOR'S INDEX · 다이어리 달력 · INDEX 작품 소개 ─────────
   작품 소개글·편집자 글은 /data/mail_notes.json (매주 기사 작업이 공식 안내를 확인해 씀). 없으면 사실 문장으로 대신함. */
var V_NOTES = {};
function vNotes_(s) { if (V_NOTES[s.site]) return V_NOTES[s.site]; try { V_NOTES[s.site] = mlFetch_(s.site + '/data/mail_notes.json'); } catch (e) { V_NOTES[s.site] = { items: {}, regions: {} }; } return V_NOTES[s.site]; }
/* 지역별 글(제목·큰 카피·편집자 글·대표·미리보기)은 그 글이 언급한 작품(ids)이 이 구독자 목록에 모두 있을 때만 쓴다 */
function vReg_(N, reg, list) { var R = (N.regions || {})[reg]; if (!R) return {}; var have = {}; list.forEach(function (x) { have[x.id] = 1; }); return (R.ids || []).every(function (id) { return have[id]; }) ? R : {}; }
function vB4_(m, sub, wk, L) {
  var P = vPrep_(m, sub, wk, L), s = P.s, H = P.href, N = vNotes_(s);
  if (m === 'su') P.see = P.see.slice(0, 20);
  var see = P.see, wkd = [], i;
  for (i = -2; i <= 1; i++) { var d = addDays_(P.sat, i); wkd.push({ iso: fmt_(d), lab: '목금토일'[i + 2], n: Number(fmt_(d).slice(8)), mo: Number(fmt_(d).slice(5, 7)), we: i >= 0 }); }
  var last = see.filter(function (x) { return x.rk === 1; }), fresh = see.filter(function (x) { return x.rk === 0; });
  var short = see.filter(function (x) { var n = vDays_(x); return n >= 1 && n <= 4; }), free = see.filter(vFree_);
  var cp = vCopy_(P, see, last, fresh, short, free), tint = m === 'su' ? '#fff3ea' : '#eef1ff';
  function nm(x) { return String(x.n).replace(/\s*\[[^\]]*\]\s*$/, ''); }
  function on(x, d) { return (!x.sd || x.sd <= d.iso) && (!x.ed || x.ed >= d.iso); }
  function note(x) { return (N.items || {})[x.id] || null; }
  var h = '';
  h += '<tr><td style="padding:30px 26px 30px;' + VF + 'color:#fff">'
     + '<table cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td style="background:#fff;color:' + s.color + ';' + VF + 'font-size:11px;font-weight:900;letter-spacing:2px;padding:4px 9px;border-radius:0 10px 10px 0">' + (m === 'su' ? 'SMALL UNIVERSE' : 'CULTURE INDEX') + '</td><td style="' + VF + 'font-size:12px;font-weight:800;color:#fff;padding-left:10px;opacity:.85">' + wk.no + ' · ' + wkd[0].mo + '월 ' + wkd[0].n + '–' + wkd[3].n + '일</td></tr></table>'
     + '<div style="font-size:46px;line-height:1.08;font-weight:900;letter-spacing:-2px;margin-top:18px">' + cp[0] + '</div>'
     + '<div style="font-size:17px;line-height:1.5;font-weight:800;margin-top:14px">' + cp[1] + '</div></td></tr>';
  var hdr = h; h = '';
  // EDITOR'S INDEX
  var ed = (N.editor || {})[P.reg];
  if (!ed) { ed = []; if (last.length) ed.push('이번 주가 마지막인 것: ' + last.slice(0, 2).map(function (x) { return '‘' + nm(x) + '’'; }).join(', ') + '.'); ed.push('토요일에 갈 수 있는 곳은 ' + see.filter(function (x) { return on(x, wkd[2]); }).length + P.unit + '이에요. 날짜별로 먼저 보시고, 아래에서 한 편씩 읽어 보세요.'); }
  h += '<tr><td style="background:#fff;padding:28px 26px 8px;' + VF + '"><div style="font-size:12px;font-weight:900;letter-spacing:2px;color:' + s.color + '">EDITOR’S INDEX</div>'
     + ed.map(function (p) { return '<p style="font-size:16.5px;line-height:1.9;color:#222;margin:10px 0 0">' + mlEsc_(p).replace(/〈/g, '〈') + '</p>'; }).join('')
     + '<div style="font-size:13px;color:#888;margin-top:10px">— ' + s.name + ' 편집팀</div></td></tr>';
  // 다이어리 달력: 날짜 크게, 그날 볼 것을 시간과 함께
  h += '<tr><td style="background:#fff;padding:26px 26px 4px;' + VF + '"><div style="font-size:12px;font-weight:900;letter-spacing:2px;color:' + s.color + ';padding-bottom:6px">THIS WEEK</div>';
  wkd.forEach(function (d) {
    var xs = see.filter(function (x) { return x.rk !== 3 && on(x, d); }).slice(0, 6);
    if (!xs.length) return;
    var c = d.we ? s.color : '#171717';
    h += '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-top:1px solid #e6e4de"><tr><td width="84" valign="top" style="padding:16px 0;' + VF + '"><div style="font-size:44px;line-height:1;font-weight:900;color:' + c + ';letter-spacing:-2px">' + d.n + '</div><div style="font-size:13px;font-weight:900;color:' + (d.we ? s.color : '#999') + ';margin-top:4px">' + d.mo + '월 · ' + d.lab + '요일</div></td><td style="padding:12px 0">';
    xs.forEach(function (x) {
      var endHere = x.ed === d.iso && vDays_(x) > 1, col = endHere || x.rk === 1 ? '#e2412b' : s.color;
      var sub2 = endHere ? '오늘 끝나요' : (x.tm ? x.tm.replace(/, /g, ' · ') : (vDays_(x) === 1 ? '하루만' : (x.ed ? '~' + x.ed.slice(5).replace('-', '.') + '까지' : '상설')));
      if (vDays_(x) === 1 && x.tm) sub2 += ' · 단 하루';
      h += '<a href="' + H(x) + '" style="text-decoration:none;color:#171717"><table width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0"><tr><td width="54">' + (x.img ? '<img src="' + x.img + '" width="44" style="display:block;width:44px;height:58px;object-fit:cover;border:0" alt="">' : '<div style="width:44px;height:58px;background:#f4f3ef"></div>') + '</td><td style="' + VF + 'border-left:3px solid ' + col + ';padding-left:10px"><div style="font-size:15px;font-weight:900;line-height:1.35">' + mlEsc_(nm(x)) + '</div><div style="font-size:12.5px;color:' + col + ';font-weight:800">' + mlEsc_(sub2) + '</div></td></tr></table></a>';
    });
    h += '</td></tr></table>';
  });
  h += '</td></tr>';
  // INDEX 작품 소개
  var groups = [[1, '놓치면 끝.', '이번 주가 마지막', '#e2412b'], [0, '막 열렸다.', '이번 주 시작', s.color], [2, '같이 묶어 가기.', '진행 중', '#171717'], [3, '아무 때나, 언제든.', '오래 여는 곳', '#777']];
  var no = 0;
  groups.forEach(function (g) {
    var xs = see.filter(function (x) { return x.rk === g[0]; }).slice(0, g[0] === 3 ? 3 : 6);
    if (!xs.length) return;
    h += '<tr><td style="background:#fff;padding:38px 26px 4px;' + VF + '"><div style="font-size:12px;font-weight:900;letter-spacing:1px;color:' + g[3] + '">' + g[2] + ' · ' + xs.length + '</div>'
       + '<div style="font-size:30px;line-height:1.15;font-weight:900;letter-spacing:-1px;color:#171717;margin-top:4px;border-bottom:3px solid #171717;padding-bottom:12px">' + g[1] + '</div>';
    xs.forEach(function (x) {
      no++; var nt = note(x), hook = nt ? nt.hook : vWhy_(x, m), body = nt ? nt.body : [];
      h += '<div style="padding:22px 0 24px;border-bottom:1px solid #eee">' + vTab_((no < 10 ? '0' : '') + no, g[3])
         + '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>'
         + '<td width="134" valign="top" style="padding-right:16px"><a href="' + H(x) + '">' + (x.img ? '<img src="' + x.img + '" width="118" style="display:block;width:118px;height:158px;object-fit:cover;border:0" alt="">' : '<div style="width:118px;height:158px;background:' + s.color + '"></div>') + '</a></td>'
         + '<td valign="top" style="' + VF + '"><a href="' + H(x) + '" style="font-size:19px;line-height:1.3;font-weight:900;color:#171717;text-decoration:none">' + mlEsc_(nm(x)) + '</a>'
         + (hook ? '<div style="font-size:15.5px;line-height:1.5;font-weight:900;color:' + g[3] + ';margin-top:8px">' + mlEsc_(hook) + '</div>' : '') + '</td></tr></table>'
         + body.map(function (p) { return '<p style="' + VF + 'font-size:15.5px;line-height:1.85;color:#222;margin:12px 0 0">' + mlEsc_(p) + '</p>'; }).join('')
         + '<div style="' + VF + 'font-size:13px;line-height:1.7;color:#555;margin-top:12px;background:#f6f5f1;padding:10px 12px">📍 ' + mlEsc_([x.c || x.r, x.v].filter(String).join(' · ')) + '<br>🗓 ' + mlEsc_([vDate_(x), x.tm].filter(String).join(' | ')) + (x.p ? ' · ' + mlEsc_(x.p) : '') + (nt && nt.src ? '<br><span style="color:#999">출처: ' + mlEsc_(nt.src) + '</span>' : '') + '</div>'
         + '<a href="' + H(x) + '" style="display:inline-block;margin-top:10px;' + VF + 'font-size:13.5px;font-weight:800;color:' + s.color + ';text-decoration:none">공식 안내·예매 →</a></div>';
    });
    h += '</td></tr>';
  });
  var arts = wk.feed.filter(function (a) { return a.img; }).slice(0, 2);
  if (arts.length) h += '<tr><td style="background:#fff;padding:34px 26px 4px;' + VF + '"><div style="font-size:12px;font-weight:900;letter-spacing:2px;color:' + s.color + '">MORE TO READ</div>'
     + arts.map(function (a) { var u = s.site + '/news/' + a.id + '.html'; return '<table cellpadding="0" cellspacing="0" width="100%" style="margin-top:12px"><tr><td width="92" valign="top"><a href="' + u + '"><img src="' + s.site + '/' + a.img + '" width="80" style="display:block;width:80px;height:80px;object-fit:cover;border:0" alt=""></a></td><td valign="top" style="' + VF + '"><a href="' + u + '" style="font-size:15px;line-height:1.4;font-weight:800;color:#171717;text-decoration:none">' + mlEsc_(String(a.t).replace(/^\[임시\]\s*/, '')) + '</a></td></tr></table>'; }).join('') + '</td></tr>';
  h += '<tr><td style="background:#fff;padding:26px 26px 4px;' + VF + '"><div style="background:#f4f3ef;padding:13px 15px;font-size:12.5px;line-height:1.7;color:#555"><b style="color:#171717">INDEX 기준</b> ' + mlEsc_(P.reg) + '·' + mlEsc_(P.il) + ' 조건으로 ' + wkd[0].n + '~' + wkd[3].n + '일에 볼 수 있는 것을 끝나는 것 → 새로 시작한 것 → 계속 열리는 것 순서로 골랐어요. 소개글은 공식 안내를 확인해 썼고, 일정·가격은 바뀔 수 있어요.</div></td></tr>';
  h += '<tr><td align="center" style="background:#fff;padding:28px 26px 6px;' + VF + '"><a href="' + P.links.site + '" style="display:inline-block;background:#171717;color:#fff;text-decoration:none;font-size:16px;font-weight:900;padding:16px 28px">전체 ' + L.length + P.unit + ' 보기 →</a>'
     + '<div style="font-size:13px;color:#666;margin-top:12px">같이 갈 사람이 있다면 이 메일을 그대로 전달해 주세요.</div></td></tr>';
  var T = '<table cellpadding="0" cellspacing="0" width="100%" style="max-width:640px;margin:0 auto;border-collapse:collapse">';
  return '<table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse"><tr><td style="background:' + s.color + '">' + T + hdr + '</table></td></tr><tr><td style="background:#fff">' + T + h + vFoot_(P) + '</table></td></tr></table>';
}
function testMail4() {
  var me = 'eboyou@naver.com', x = SITE === 'ci' ? ['ci', '경기:고양', '연극·뮤지컬,전시'] : ['su', '서울:강북', 'a1'];
  var wk = mlWeek_(x[0]), row = [me, x[0], x[1], x[2], '구독', 'TEST', '', '', '', 0], L = mlPickFor_(x[0], row, wk);
  MailApp.sendEmail({ to: me, subject: '[견본 2안 가] 이번 주말만 열리는 무대 — ' + mlRegLabel_(x[1]) + ' ' + L.length + '편', htmlBody: vB4_(x[0], row, wk, L), name: ML[x[0]].name });
}

/* ───────── 2안 가 · 압축판: 대표 1편 크게, 2편 한 문단, 나머지 한 줄 / 달력은 공연만, 전시는 한 줄 / 미리보기 문장 ───────── */
/* 메일 앱 호환: object-fit 을 못 쓰는 앱(지메일·아웃룩)에서도 포스터가 찌그러지지 않게,
   이미지는 가로만 고정하고 높이는 비율대로 두며 바깥 상자에서 잘라 보인다.
   overflow 를 무시하는 앱(아웃룩 데스크톱)은 잘리지 않은 전체 포스터가 보인다(찌그러지지는 않음). */
function vCrop_(u, w, h, extra, maxOnly) {
  return '<div style="width:' + w + 'px;max-width:100%;' + (maxOnly ? 'max-' : '') + 'height:' + h + 'px;overflow:hidden;background:#f4f3ef' + (extra || '') + '">'
    + '<img src="' + u + '" width="' + w + '" style="display:block;width:' + w + 'px;max-width:100%;height:auto;border:0" alt=""></div>';
}
function vB5_(m, sub, wk, L) {
  var P = vPrep_(m, sub, wk, L), s = P.s, H = P.href, N = vNotes_(s);
  if (m === 'su') P.see = P.see.slice(0, 20);
  var see = P.see, wkd = [], i;
  for (i = -2; i <= 1; i++) { var d = addDays_(P.sat, i); wkd.push({ iso: fmt_(d), lab: '목금토일'[i + 2], n: Number(fmt_(d).slice(8)), mo: Number(fmt_(d).slice(5, 7)), we: i >= 0 }); }
  var last = see.filter(function (x) { return x.rk === 1; }), fresh = see.filter(function (x) { return x.rk === 0; });
  var short = see.filter(function (x) { var n = vDays_(x); return n >= 1 && n <= 4; }), free = see.filter(vFree_);
  var R = vReg_(N, P.reg, see); var cp = R.copy || vCopy_(P, see, last, fresh, short, free);
  function nm(x) { return String(x.n).replace(/&lsquo;|&rsquo;/g, '’').replace(/&ldquo;|&rdquo;/g, '”').replace(/&amp;/g, '&').replace(/&#39;/g, '’').replace(/\s*\[[^\]]*\]\s*$/, ''); }
  function on(x, d) { return (!x.sd || x.sd <= d.iso) && (!x.ed || x.ed >= d.iso); }
  function nt(x) { return (N.items || {})[x.id] || null; }
  function isEx(x) { return /전시/.test(x.g || '') || (!x.tm && vDays_(x) > 4); }
  function ymd(x) { return x.ed ? Number(x.ed.slice(5, 7)) + '.' + Number(x.ed.slice(8)) : ''; }
  // 순서: 지정 대표 → 글 있는 것(짧은 일정 먼저) → 나머지
  var heroId = R.hero;
  var ord = see.slice().sort(function (a, b) {
    var ah = a.id === heroId ? 0 : 1, bh = b.id === heroId ? 0 : 1; if (ah !== bh) return ah - bh;
    var an = nt(a) && nt(a).body && nt(a).body.length ? 0 : 1, bn = nt(b) && nt(b).body && nt(b).body.length ? 0 : 1; if (an !== bn) return an - bn;
    if (!!a.img !== !!b.img) return a.img ? -1 : 1;
    if ((a.rk === 3) !== (b.rk === 3)) return a.rk === 3 ? 1 : -1;
    return (vDays_(a) || 99) - (vDays_(b) || 99);
  });
  var hero = ord[0], two = ord.slice(1, 3), rest = ord.slice(3, 9);
  var pre = R.pre || (hero ? nm(hero) + (nt(hero) ? ' — ' + nt(hero).hook : '') : '');
  var h = '';
  h += '<tr><td style="padding:30px 26px 30px;' + VF + 'color:#fff">'
     + '<table cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td style="background:#fff;color:' + s.color + ';' + VF + 'font-size:11px;font-weight:900;letter-spacing:2px;padding:4px 9px;border-radius:0 10px 10px 0">' + (m === 'su' ? 'SMALL UNIVERSE' : 'CULTURE INDEX') + '</td><td style="' + VF + 'font-size:12px;font-weight:800;color:#fff;padding-left:10px;opacity:.85">' + wk.no + ' · ' + wkd[0].mo + '월 ' + wkd[0].n + '–' + wkd[3].n + '일</td></tr></table>'
     + '<div style="font-size:34px;line-height:1.18;font-weight:900;letter-spacing:-1.5px;margin-top:18px;word-break:keep-all">' + cp[0] + '</div>'
     + '<div style="font-size:17px;line-height:1.5;font-weight:800;margin-top:14px">' + cp[1] + '</div></td></tr>';
  var hdr = h; h = '';
  // EDITOR'S INDEX: 공통 한 문단 + 지역 한 줄(데이터)
  var exAll = see.filter(isEx), exEnd = exAll.filter(function (x) { return x.ed && x.ed <= wkd[3].iso; });
  var nS = short.filter(function (x) { return !isEx(x); }).length, locP = []; if (nS) locP.push('4일 이하로 짧게 여는 공연이 ' + nS + '편'); if (exEnd.length) locP.push('이번 주에 끝나는 전시가 ' + exEnd.length + '곳'); var loc = locP.length ? P.reg + '에서는 ' + locP.join(', ') + '이에요.' : P.reg + '에서 볼 수 있는 곳을 날짜별로 정리했어요.';
  var edp = R.editor || [N.common, loc].filter(Boolean);
  h += '<tr><td style="background:#fff;padding:28px 26px 6px;' + VF + '"><div style="font-size:12px;font-weight:900;letter-spacing:2px;color:' + s.color + '">EDITOR’S INDEX</div>'
     + edp.map(function (p) { return '<p style="font-size:16.5px;line-height:1.9;color:#222;margin:10px 0 0">' + mlEsc_(p) + '</p>'; }).join('')
     + '<div style="font-size:13px;color:#888;margin-top:8px">— ' + s.name + ' 편집팀</div></td></tr>';
  // INDEX 01 대표: 큰 포스터 + 두 문단
  if (hero) {
    var n0 = nt(hero);
    h += '<tr><td style="background:#fff;padding:30px 26px 6px;' + VF + '">' + vTab_('01', s.color)
       + '<a href="' + H(hero) + '">' + (hero.img ? vCrop_(hero.img, 588, 460, ';width:100%', true) : '') + '</a>'
       + '<div style="font-size:26px;line-height:1.3;font-weight:900;letter-spacing:-.5px;margin-top:16px"><a href="' + H(hero) + '" style="color:#171717;text-decoration:none">' + mlEsc_(nm(hero)) + '</a></div>'
       + '<div style="font-size:17px;font-weight:900;color:' + s.color + ';margin-top:6px">' + mlEsc_(n0 ? n0.hook : vWhy_(hero, m)) + '</div>'
       + (n0 ? n0.body.map(function (p) { return '<p style="font-size:16px;line-height:1.85;color:#222;margin:12px 0 0">' + mlEsc_(p) + '</p>'; }).join('') : '')
       + '<div style="font-size:13px;line-height:1.7;color:#555;margin-top:12px;background:#f6f5f1;padding:10px 12px">📍 ' + mlEsc_([hero.c || hero.r, hero.v].filter(String).join(' · ')) + ' &nbsp;🗓 ' + mlEsc_([vDate_(hero), hero.tm].filter(String).join(' | ')) + (hero.p ? ' · ' + mlEsc_(hero.p) : '') + (n0 && n0.src ? '<br><span style="color:#999">출처: ' + mlEsc_(n0.src) + '</span>' : '') + '</div>'
       + '<a href="' + H(hero) + '" style="display:inline-block;margin-top:12px;background:' + s.color + ';color:#fff;font-size:14px;font-weight:800;text-decoration:none;padding:10px 16px">공식 안내·예매 →</a></td></tr>';
  }
  // INDEX 02–03: 포스터 + 한 문단
  two.forEach(function (x, k) {
    var n1 = nt(x);
    h += '<tr><td style="background:#fff;padding:30px 26px 6px;' + VF + '"><div style="border-top:1px solid #e6e4de;padding-top:24px">' + vTab_('0' + (k + 2), x.rk === 1 ? '#e2412b' : s.color)
       + '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td width="134" valign="top" style="padding-right:16px"><a href="' + H(x) + '">' + (x.img ? vCrop_(x.img, 118, 158) : '') + '</a></td>'
       + '<td valign="top" style="' + VF + '"><a href="' + H(x) + '" style="font-size:19px;line-height:1.3;font-weight:900;color:#171717;text-decoration:none">' + mlEsc_(nm(x)) + '</a>'
       + '<div style="font-size:15px;font-weight:900;color:' + (x.rk === 1 ? '#e2412b' : s.color) + ';margin-top:6px">' + mlEsc_(n1 ? n1.hook : vWhy_(x, m)) + '</div>'
       + '<div style="font-size:12.5px;color:#777;margin-top:8px">📍 ' + mlEsc_(x.v || x.c) + '<br>🗓 ' + mlEsc_(vWhen_(x)) + (x.p ? ' · ' + mlEsc_(x.p) : '') + '</div></td></tr></table>'
       + (n1 && n1.body && n1.body[0] ? '<p style="font-size:15px;line-height:1.8;color:#333;margin:12px 0 0">' + mlEsc_(n1.body[0]) + '</p>' : '') + '</div></td></tr>';
  });
  // THIS WEEK: 공연만 날짜별, 전시는 한 줄
  var perf = see.filter(function (x) { return !isEx(x) && x.rk !== 3; });
  h += '<tr><td style="background:#fff;padding:34px 26px 4px;' + VF + '"><div style="font-size:12px;font-weight:900;letter-spacing:2px;color:' + s.color + ';padding-bottom:6px">THIS WEEK · 공연 날짜</div>';
  wkd.forEach(function (d) {
    var xsAll = perf.filter(function (x) { return on(x, d); }); if (!xsAll.length) return; var xs = xsAll.slice(0, 5);
    var c = d.we ? s.color : '#171717';
    h += '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-top:1px solid #e6e4de"><tr><td width="84" valign="top" style="padding:14px 0;' + VF + '"><div style="font-size:40px;line-height:1;font-weight:900;color:' + c + ';letter-spacing:-2px">' + d.n + '</div><div style="font-size:12.5px;font-weight:900;color:' + (d.we ? s.color : '#999') + ';margin-top:4px">' + d.lab + '요일</div></td><td style="padding:12px 0">';
    xs.forEach(function (x) {
      var endHere = x.ed === d.iso && vDays_(x) > 1, col = endHere ? '#e2412b' : s.color;
      var dn = nt(x) && nt(x).days ? nt(x).days[d.iso] : ''; var t = dn || (x.tm || '').replace(/, /g, ' · ') || (vDays_(x) === 1 ? '하루만' : '');
      h += '<div style="border-left:3px solid ' + col + ';padding:3px 0 3px 10px;margin:5px 0"><a href="' + H(x) + '" style="font-size:15px;font-weight:900;color:#171717;text-decoration:none">' + mlEsc_(nm(x)) + '</a><div style="font-size:12.5px;font-weight:800;color:' + col + '">' + mlEsc_([t, endHere ? '오늘 끝나요' : ''].filter(String).join(' · ')) + '</div></div>';
    });
    if (xsAll.length > 5) h += '<div style="font-size:12.5px;color:#888;padding:2px 0 0 13px">외 ' + (xsAll.length - 5) + '편은 누리집에서</div>';
    h += '</td></tr></table>';
  });
  h += '</td></tr>';
  // 나머지: 한 줄
  var more = rest.filter(function (x) { return x; });
  if (more.length) {
    h += '<tr><td style="background:#fff;padding:30px 26px 4px;' + VF + '"><div style="font-size:12px;font-weight:900;letter-spacing:2px;color:' + s.color + '">MORE INDEX</div>';
    more.forEach(function (x, k) {
      var n2 = nt(x);
      h += '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-bottom:1px solid #eee"><tr>' + (x.img ? '<td width="66" valign="top" style="padding:12px 12px 12px 0"><a href="' + H(x) + '">' + vCrop_(x.img, 54, 72) + '</a></td>' : '') + '<td valign="top" style="padding:12px 0;' + VF + '">'
         + '<div style="font-size:11px;font-weight:900;color:#999;letter-spacing:1px">INDEX ' + (k < 6 ? '0' : '') + (k + 4) + '</div>'
         + '<a href="' + H(x) + '" style="font-size:15.5px;font-weight:900;color:#171717;text-decoration:none">' + mlEsc_(nm(x)) + '</a>'
         + '<div style="font-size:13.5px;color:#444;margin-top:2px">' + mlEsc_(n2 ? n2.hook : vWhy_(x, m)) + (x.ed ? ' <span style="font-size:12px;font-weight:800;color:' + (x.ed <= wkd[3].iso ? '#e2412b' : '#999') + '">~' + ymd(x) + '</span>' : '') + '</div></td></tr></table>';
    });
    h += '</td></tr>';
  }
  h += '<tr><td style="background:#fff;padding:24px 26px 4px;' + VF + '"><div style="background:#f4f3ef;padding:12px 14px;font-size:12.5px;line-height:1.7;color:#555"><b style="color:#171717">INDEX 기준</b> ' + mlEsc_(P.reg) + '·' + mlEsc_(P.il) + ' 조건으로 ' + wkd[0].n + '~' + wkd[3].n + '일에 볼 수 있는 것을 골랐어요. 소개글은 공식 안내를 확인해 썼고, 일정·가격은 바뀔 수 있어요.</div></td></tr>';
  h += '<tr><td align="center" style="background:#fff;padding:26px 26px 6px;' + VF + '"><a href="' + P.links.site + '" style="display:inline-block;background:#171717;color:#fff;text-decoration:none;font-size:16px;font-weight:900;padding:16px 28px">전체 ' + L.length + P.unit + ' 보기 →</a>'
     + '<div style="font-size:13px;color:#666;margin-top:12px">같이 갈 사람이 있다면 이 메일을 그대로 전달해 주세요.</div></td></tr>';
  var T = '<table cellpadding="0" cellspacing="0" width="100%" style="max-width:640px;margin:0 auto;border-collapse:collapse">';
  var preH = '<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#fff">' + mlEsc_(pre) + '&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;</div>';
  return preH + '<table cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse"><tr><td style="background:' + s.color + '">' + T + hdr + '</table></td></tr><tr><td style="background:#fff">' + T + h + vFoot_(P) + '</table></td></tr></table>';
}
function vSubject_(m, sub, wk, L) {
  var s = ML[m], reg = mlRegLabel_(sub[2]), see = L.filter(function (x) { return x.kind !== '참여·모집'; });
  var short = see.filter(function (x) { var n = vDays_(x); return n >= 1 && n <= 4 && !/전시/.test(x.g || ''); }).length;
  return short >= 2 ? '이번 주말만 열리는 무대 — ' + reg + ' ' + short + '편' : '이번 주말 ' + reg + '에서 볼 ' + see.length + (m === 'su' ? '곳' : '편');
}
function testMail5() {
  var me = 'eboyou@naver.com', x = SITE === 'ci' ? ['ci', '경기:고양', '연극·뮤지컬,전시'] : ['su', '서울:강북', 'a1'];
  var wk = mlWeek_(x[0]), row = [me, x[0], x[1], x[2], '구독', 'TEST', '', '', '', 0], L = mlPickFor_(x[0], row, wk);
  MailApp.sendEmail({ to: me, subject: '[견본 압축판] ' + vSubj_(x[0], row, wk, L), htmlBody: vB5_(x[0], row, wk, L), name: ML[x[0]].name });
}

function vSubj_(m, sub, wk, L) {
  var N = vNotes_(ML[m]), see = L.filter(function (x) { return x.kind !== '참여·모집'; });
  if (m === 'su') see = see.slice(0, 20);
  var R = vReg_(N, mlRegLabel_(sub[2]), see);
  return R.subject || vSubject_(m, sub, wk, L);
}
