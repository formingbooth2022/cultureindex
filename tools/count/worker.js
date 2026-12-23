/* 컬처 인덱스·작은 우주 방문 숫자 서버와 관리자 화면 (Cloudflare Workers + D1)
 * - POST /c      누리집의 count.js가 보내는 숫자를 더한다.
 * - GET /ci, /su 관리자 화면(dash.html). 비밀번호를 넣어야 숫자가 보인다.
 * - IP 주소, 브라우저 이름, 이용자 번호를 저장하지 않는다.
 * 고친 뒤 node tools/count/build.mjs 로 deploy.js를 만들어 Cloudflare 편집기에 붙여 넣는다.
 */
const DASH = '__DASH__';
const ORIGIN = { ci: ['https://cultureindex.co.kr', 'https://www.cultureindex.co.kr'], su: ['https://smalluniverse.co.kr', 'https://www.smalluniverse.co.kr'] };
/* 받아들이는 숫자의 종류와 이름표 모양 */
const PAGE = /^(home|all|iss|grants|submit|news|about|p:[\w-]{1,30}|a:No\.\d{2,4}-[\w-]{1,40}|e:[\w.:-]{1,60})$/;
const KEYS = {
  p: PAGE, x: PAGE, r: /^a:No\.\d{2,4}-[\w-]{1,40}$/, b: PAGE,
  s: /^(dk|cov|near|plc|pho|pick|fea|end|exh|app|news|mail|foot)$/,
  v: /^[a-z0-9_.-]{1,60}$/, u: /^(new|back)$/, dev: /^(phone|pc)$/, o: /^[a-z0-9.-]{1,60}$/, g: /^mail$/,
};
const DAY = 864e5, KEEP = 60 * DAY;
const kst = (t = Date.now()) => new Date(t + 324e5).toISOString();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });

export function parse(text) {
  if (text.length > 6000) return null;
  let j; try { j = JSON.parse(text); } catch (_) { return null; }
  if (!j || !Object.hasOwn(ORIGIN, j.s) || !Array.isArray(j.e)) return null;
  const rows = [];
  for (const x of j.e.slice(0, 40)) {
    if (!Array.isArray(x)) continue;
    const [k, key, n, s] = x;
    if (!Object.hasOwn(KEYS, k) || typeof key !== 'string' || !KEYS[k].test(key)) continue;
    const lim = k === 'o' || k === 'b' ? 5 : 1;
    if (!Number.isInteger(n) || n > lim || n < (k === 'x' ? -1 : 0)) continue;
    const sec = k === 'p' || k === 's' ? Math.min(Math.max(Number.isInteger(s) ? s : 0, 0), 3600) : 0;
    if (n || sec) rows.push([k, key, n, sec]);
  }
  return { site: j.s, rows };
}

async function collect(req, env) {
  const p = parse(await req.text());
  if (!p || !ORIGIN[p.site].includes(req.headers.get('origin'))) return new Response(null, { status: 400 });
  const t = kst(), day = t.slice(0, 10);
  if (p.rows.some(r => r[0] === 'v')) p.rows.push(['h', t.slice(11, 13), 1, 0]);
  if (p.rows.length) {
    const q = env.DB.prepare('INSERT INTO t (site,day,k,key,n,s) VALUES (?1,?2,?3,?4,?5,?6) ON CONFLICT DO UPDATE SET n=n+excluded.n, s=s+excluded.s');
    await env.DB.batch(p.rows.map(r => q.bind(p.site, day, ...r)));
  }
  return new Response(null, { status: 204, headers: { 'access-control-allow-origin': req.headers.get('origin') } });
}

const meta = async (env, k) => (await env.DB.prepare('SELECT v FROM meta WHERE k=?').bind(k).first('v'));
const token = req => (/(?:^|;\s*)__Host-s=([0-9a-f]{64})/.exec(req.headers.get('cookie') || '') || [])[1];
async function signed(req, env) {
  const t = token(req); if (!t) return false;
  return !!(await env.DB.prepare('SELECT 1 a FROM sess WHERE h=? AND exp>?').bind(await sha(t), Date.now()).first());
}
async function open(env) {
  const t = hex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.batch([env.DB.prepare('DELETE FROM sess WHERE exp<?').bind(Date.now()), env.DB.prepare('INSERT INTO sess VALUES (?,?)').bind(await sha(t), Date.now() + KEEP)]);
  return json({ ok: 1 }, 200, { 'set-cookie': `__Host-s=${t}; Path=/; Max-Age=${KEEP / 1000}; HttpOnly; Secure; SameSite=Strict` });
}
/* 비밀번호를 한 시간에 30번 넘게 틀리면 잠시 막는다 */
async function tries(env) {
  const h = 'try' + kst().slice(0, 13);
  const n = await env.DB.prepare("INSERT INTO meta VALUES (?,'1') ON CONFLICT DO UPDATE SET v=CAST(v AS INTEGER)+1 RETURNING v").bind(h).first('v');
  if (+n === 1) await env.DB.prepare("DELETE FROM meta WHERE k LIKE 'try%' AND k<>?").bind(h).run();
  return +n <= 30;
}

async function api(path, url, req, env) {
  if (req.method === 'POST') {
    if (req.headers.get('origin') !== url.origin) return json({ e: 'origin' }, 403);
    if (path === 'logout') {
      const t = token(req); if (t) await env.DB.prepare('DELETE FROM sess WHERE h=?').bind(await sha(t)).run();
      return json({ ok: 1 }, 200, { 'set-cookie': '__Host-s=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict' });
    }
    const j = await req.json().catch(() => ({})), K = /^[0-9a-f]{64}$/;
    if (path !== 'setup' && path !== 'login') return json({ e: 'none' }, 404);
    if (!K.test(j.key || '')) return json({ e: 'bad' }, 400);
    if (!(await tries(env))) return json({ e: 'wait' }, 429);
    const pw = await meta(env, 'pw');
    if (path === 'setup') {
      const code = await meta(env, 'code');
      if (pw || !code || !/^[0-9a-f]{32}$/.test(j.salt || '') || !same(await sha(String(j.code || '')), await sha(code))) return json({ e: 'code' }, 403);
      await env.DB.batch([env.DB.prepare("INSERT INTO meta VALUES ('pw',?)").bind(await sha(j.key)), env.DB.prepare("INSERT OR REPLACE INTO meta VALUES ('salt',?)").bind(j.salt), env.DB.prepare("DELETE FROM meta WHERE k='code'"), env.DB.prepare('DELETE FROM sess')]);
      return open(env);
    }
    return pw && same(await sha(j.key), pw) ? open(env) : json({ e: 'no' }, 403);
  }
  if (path === 'me') {
    if (await signed(req, env)) return json({ st: 'in' });
    return (await meta(env, 'pw')) ? json({ st: 'login', salt: await meta(env, 'salt') }) : json({ st: 'setup' });
  }
  const m = /^data\/(ci|su)$/.exec(path), D = /^\d{4}-\d{2}-\d{2}$/;
  if (!m) return json({ e: 'none' }, 404);
  if (!(await signed(req, env))) return json({ e: 'login' }, 401);
  const a = url.searchParams.get('a') || '', b = url.searchParams.get('b') || '', z = url.searchParams.get('z') || '';
  if (!D.test(a) || !D.test(b) || !D.test(z)) return json({ e: 'date' }, 400);
  const q = (s, ...v) => env.DB.prepare(s).bind(m[1], ...v);
  const [sum, daily, prev, first] = await env.DB.batch([
    q("SELECT k,key,SUM(n) n,SUM(s) s FROM t WHERE site=? AND day BETWEEN ? AND ? GROUP BY k,key ORDER BY n DESC,s DESC LIMIT 5000", a, b),
    q("SELECT day,k,SUM(n) n FROM t WHERE site=? AND day BETWEEN ? AND ? AND k IN ('u','v') GROUP BY day,k", a, b),
    q("SELECT k,SUM(n) n,SUM(s) s FROM t WHERE site=? AND day>=? AND day<? AND k IN ('u','v','p') GROUP BY k", z, a),
    q('SELECT MIN(day) d FROM t WHERE site=?'),
  ]);
  return json({ now: kst().slice(0, 16), since: first.results[0]?.d || null, sum: sum.results.map(r => [r.k, r.key, r.n, r.s]), daily: daily.results.map(r => [r.day, r.k, r.n]), prev: prev.results.map(r => [r.k, r.n, r.s]) });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    try {
      if (p === '/c') return req.method === 'POST' ? await collect(req, env) : new Response(null, { status: 405 });
      if (p.startsWith('/api/')) return await api(p.slice(5), url, req, env);
      if (p === '/ci' || p === '/su') return new Response(DASH, { headers: {
        'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self' https://cultureindex.co.kr https://smalluniverse.co.kr; base-uri 'none'; form-action 'self'; frame-ancestors 'none'" } });
      if (p === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n');
      return new Response('없는 주소입니다.', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    } catch (e) { console.error(e); return json({ e: 'server' }, 500); }
  },
};
