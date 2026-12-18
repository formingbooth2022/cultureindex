/* 주간 맞춤 메일 — 매체 계정에서 따로 돌리는 독립 스크립트
 * 이 계정의 매체: 아래 SITE 한 줄만 'ci'(컬처 인덱스) 또는 'su'(작은 우주)로 둔다.
 * 처음 한 번: setupMail() 실행 → 구독자 시트를 만들고 목요일 8시 발송을 건다. 그다음 '배포 > 새 배포 > 웹 앱'(실행: 나, 액세스: 모든 사용자).
 */
var SITE = 'ci';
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
  if (!sh) { sh = ss.insertSheet('구독자'); sh.getRange(1, 1, 1, SUB_HEAD.length).setValues([SUB_HEAD]); sh.setFrozenRows(1); }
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
  if (p.a === 'confirm') return mlPage_(confirm_(p.t));
  if (p.a === 'unsub') return mlPage_(unsub_(p.t));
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
  return { unsub: u + '?a=unsub&t=' + tok, confirm: u + '?a=confirm&t=' + tok, setting: s.site + '/' + q + '#mail', site: s.site + '/' + q };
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
    (j.ev || []).forEach(function (e) { items.push({ id: e.id, n: e.n, g: e.g, r: mlFix_(e.r), c: e.c, v: e.v, tm: (e.t || []).join(', '), p: e.free ? '무료' : (e.p || ''), pm: e.pm, age: e.a || (e.agel || []).join('·'), ages: e.ages || [], kind: e.kind, apply: e.apply, u: e.u, sd: e.sd, ed: e.ed, img: e.img ? s.site + '/' + e.img : '' }); });
  }
  var feed = []; try { feed = (mlFetch_(s.site + '/data/feed.json').items || []).filter(function (x) { return !x.at || x.at <= mlNow_(); }); } catch (e) {}
  return { no: pick.no, date: pick.date, items: items, feed: feed };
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
