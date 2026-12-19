// 메일 글 작성용 후보 목록: 지역마다 이번 호 메일에 들어갈 작품(관심 분야 없이 전부) 상위 9편
// 사용: node tools/mail_candidates.js [YYYY-MM-DD] > /tmp/cand.json   (site/ 폴더의 데이터를 읽음)
const fs = require('fs'), path = require('path');
// 날짜를 줘서 미리 뽑기: node tools/mail_candidates.js 2026-12-23
// 작은 우주: node tools/mail_candidates.js [날짜] --su  (작은 우주 저장소가 ../smalluniverse 또는 SU_ROOT 에 있어야 함)
const SU = process.argv.includes('--su'); process.argv = process.argv.filter(a => a !== '--su');
const M = SU ? 'su' : 'ci', HOST = SU ? 'https://smalluniverse.co.kr' : 'https://cultureindex.co.kr';
if (process.argv[2]) { const fix = new Date(process.argv[2] + 'T09:00:00+09:00').getTime(), RD = Date; global.Date = class extends RD { constructor(...x) { x.length ? super(...x) : super(fix); } static now() { return fix; } }; }
const root = SU ? (process.env.SU_ROOT || path.join(__dirname, '..', '..', 'smalluniverse')) : path.join(__dirname, '..', 'site');
const code = fs.readFileSync(path.join(__dirname, SU ? 'mail_su_full.gs' : 'mail_ci_full.gs'), 'utf8');
global.Utilities = { formatDate: (d, tz, f) => { const k = new Date(d.getTime() + 9 * 3600e3); const p = n => String(n).padStart(2, '0'); return f.replace('yyyy', k.getUTCFullYear()).replace('MM', p(k.getUTCMonth() + 1)).replace('dd', p(k.getUTCDate())).replace('HH', p(k.getUTCHours())).replace('mm', p(k.getUTCMinutes())); }, getUuid: () => 'x', base64EncodeWebSafe: x => String(x), computeDigest: (a, u) => u, DigestAlgorithm: { MD5: 1 } };
global.UrlFetchApp = { fetch: (u) => { const k = HOST; if (u.startsWith(k)) { const f = root + u.slice(k.length).split('?')[0]; if (fs.existsSync(f)) return { getResponseCode: () => 200, getContentText: () => fs.readFileSync(f, 'utf8') }; } return { getResponseCode: () => 404 }; } };
global.CacheService = { getScriptCache: () => ({ get: () => '1', put: () => {} }) };
global.Session = { getEffectiveUser: () => ({ getEmail: () => '' }) };
global.ScriptApp = { getService: () => ({ getUrl: () => '' }) };
eval(code + ';global.__a={mlWeek_,mlPickFor_,mlRegLabel_,MEZONE,MEGG}');
const A = global.__a, wk = A.mlWeek_(M);
const regs = ['서울:강남', '서울:강북', '서울:강서', '서울:강동'].concat(A.MEGG.map(c => '경기:' + c)).concat(['서울', '경기', '인천', '부산', '대구', '광주·전남', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '경북', '경남', '제주']);
const out = { site: M, no: wk.no, date: wk.date, regions: {} };
regs.forEach(k => {
  const row = ['', M, k, '', '구독', 'T', '', '', '', 0];
  const L = A.mlPickFor_(M, row, wk).filter(x => x.kind !== '참여·모집');
  if (!L.length) return;
  L.sort((a, b) => { const d = x => (x.sd && x.ed) ? (new Date(x.ed) - new Date(x.sd)) / 864e5 + 1 : 99; return (a.rk === 3) - (b.rk === 3) || d(a) - d(b); });
  out.regions[A.mlRegLabel_(k)] = { total: L.length, top: L.slice(0, 9).map(x => ({ id: x.id, n: x.n, g: x.g, v: x.v, c: x.c, sd: x.sd, ed: x.ed, tm: x.tm, p: x.p, age: x.age, u: x.u })) };
});
console.log(JSON.stringify(out, null, 1));
