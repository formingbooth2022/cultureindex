// 메일 미리 보기: node tools/mail_preview.js ci "경기:고양" "전시" 2026-12-24 > /tmp/mail.html
// 저장소의 자료로 메일 한 통을 만들어 본다. 보내지 않는다. 작은 우주는 su(저장소가 ../smalluniverse 또는 SU_ROOT에 있어야 함)
const fs = require('fs'), path = require('path');
const [, , M = 'ci', REG = '', INT = '', DAY] = process.argv;
if (DAY) { const fix = new Date(DAY + 'T08:00:00+09:00').getTime(), RD = Date; global.Date = class extends RD { constructor(...x) { x.length ? super(...x) : super(fix); } static now() { return fix; } }; }
const root = M === 'su' ? (process.env.SU_ROOT || path.join(__dirname, '..', '..', 'smalluniverse')) : path.join(__dirname, '..', 'site');
const HOST = M === 'su' ? 'https://smalluniverse.co.kr' : 'https://cultureindex.co.kr';
global.Utilities = { formatDate: (d, tz, f) => { const k = new Date(d.getTime() + 9 * 3600e3), p = n => String(n).padStart(2, '0'); return f === 'u' ? String(k.getUTCDay() || 7) : f.replace('yyyy', k.getUTCFullYear()).replace('MM', p(k.getUTCMonth() + 1)).replace('dd', p(k.getUTCDate())).replace('HH', p(k.getUTCHours())).replace('mm', p(k.getUTCMinutes())); }, base64EncodeWebSafe: String, computeDigest: (a, u) => u, DigestAlgorithm: { MD5: 1 } };
global.UrlFetchApp = { fetch: u => { const f = root + u.slice(HOST.length); const ok = u.startsWith(HOST) && fs.existsSync(f); return { getResponseCode: () => ok ? 200 : 404, getContentText: () => fs.readFileSync(f, 'utf8'), getHeaders: () => ({ 'Content-Type': /\.(jpg|png|gif)$/.test(f) ? 'image/x' : '' }) }; } };
global.CacheService = { getScriptCache: () => ({ get: k => k.includes(HOST) ? null : '1', put: () => {} }) };
eval(fs.readFileSync(path.join(__dirname, `mail_${M}_full.gs`), 'utf8') + ';global.A={mlWeek_,mlMake_}');
const wk = A.mlWeek_(M), r = A.mlMake_(['', M, REG, INT, '구독', 'PREVIEW', '', '', '', 0], wk);
console.error(wk.no, wk.date, '|', r.subject, '|', Math.round(Buffer.byteLength(r.html) / 1024) + 'KB');
console.log('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="margin:0">' + r.html);
