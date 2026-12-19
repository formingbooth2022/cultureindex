/* 컬처 인덱스 카카오톡 챗봇 스킬 서버 (Cloudflare Workers, 무료)
 * 카카오 i 오픈빌더의 스킬이 이 주소로 POST를 보내면, 누리집의 이번 주 목록(all_No.xx.json)에서
 * 사용자가 말한 지역·분야에 맞는 공연·전시를 골라 카드(캐러셀)로 돌려준다.
 * - 키·토큰 없음. 누리집 공개 데이터만 읽는다. 개인정보를 저장하지 않는다.
 * - 작은 우주용은 SITE 만 바꾸면 된다(아래 CONF).
 */
const CONF = {
  ci: { site: 'https://cultureindex.co.kr', name: '컬처 인덱스' },
  su: { site: 'https://smalluniverse.co.kr', name: '작은 우주' },
};
const WHO = 'ci';   // 작은 우주 채널용 워커는 'su'

const ZONE = { '강남': '강남 서초 송파', '강북': '종로 중구 용산 성동 광진 동대문 중랑 성북 강북 도봉 노원 은평 서대문 마포', '강서': '강서 양천 구로 금천 영등포 동작 관악', '강동': '강동' };
const GU = '동대문 서대문 영등포 강남 강동 강북 강서 관악 광진 구로 금천 노원 도봉 동작 마포 서초 성동 성북 송파 양천 용산 은평 종로 중랑 중구'.split(' ');
const GG = '고양 수원 성남 용인 부천 안산 안양 화성 남양주 의정부 파주 김포 평택 시흥 하남 광명 군포 오산 이천 구리 과천 안성 양주 포천 여주 의왕 동두천 가평 양평 연천'.split(' ');
const SIDO = '서울 경기 인천 부산 대구 광주 대전 울산 세종 강원 충북 충남 전북 전남 경북 경남 제주'.split(' ');
const GENRE = { '음악': '음악', '클래식': '음악', '콘서트': '음악', '연극': '연극·뮤지컬', '뮤지컬': '연극·뮤지컬', '무용': '무용', '발레': '무용', '전시': '전시', '축제': '축제', '행사': '행사' };

let CACHE = { at: 0, no: '', rows: null, cols: null };

/* 오늘 기준 이번 호(토·일까지는 그 주, 월요일부터 다음 주) */
async function load(site) {
  if (CACHE.rows && Date.now() - CACHE.at < 30 * 60e3) return CACHE;
  const iss = await (await fetch(site + '/data/issues.json')).json();
  const now = new Date(Date.now() + 9 * 3600e3); const d = now.getUTCDay();
  const sat = new Date(now); sat.setUTCDate(now.getUTCDate() + (d === 0 ? -1 : 6 - d));
  const key = sat.toISOString().slice(0, 10);
  const it = (iss.issues || []).find(x => x.date === key) || (iss.issues || []).find(x => x.no === iss.current);
  const j = await (await fetch(site + '/data/all_' + it.no + '.json')).json();
  CACHE = { at: Date.now(), no: it.no, date: it.date, rows: j.rows, cols: j.cols };
  return CACHE;
}

function parse(text) {
  const t = (text || '').replace(/\s+/g, ' ');
  let sido = '', city = '', zone = '', genre = '';
  for (const z in ZONE) if (t.includes('서울 ' + z) || t.includes(z + '권')) { sido = '서울'; zone = z; }
  for (const g of GU) if (!zone && t.includes(g + '구')) { sido = '서울'; city = g; }
  for (const g of GG) if (t.includes(g)) { sido = '경기'; city = g; }
  if (!sido) for (const s of SIDO) if (t.includes(s)) sido = s;
  for (const k in GENRE) if (t.includes(k)) genre = GENRE[k];
  const kid = /아이|어린이|가족|키즈/.test(t);
  return { sido, city, zone, genre, kid };
}

function pick(D, q) {
  const C = D.cols;
  const R = D.rows.map(r => Object.fromEntries(C.map((c, i) => [c, r[i]])));
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  return R.filter(o => {
    if (String(o.ed || '9') < today) return false;   // 이미 끝난 것 빼기
    if (q.sido && o.r && !String(o.r).startsWith(q.sido.slice(0, 2))) return false;
    const c = String(o.c || '');
    if (q.zone && !ZONE[q.zone].split(' ').some(g => c.includes(g))) return false;
    if (q.city && !c.includes(q.city)) return false;
    if (q.genre && o.g !== q.genre) return false;
    if (q.kid && !/전체|개월|유아|어린이|초등|[3-7]세/.test(String(o.age || ''))) return false;
    return true;
  }).sort((a, b) => ((b.pi ? 2 : 0) + (b.ed <= D.date ? 1 : 0)) - ((a.pi ? 2 : 0) + (a.ed <= D.date ? 1 : 0)));   // 사진 있고 이번 주에 끝나는 것 먼저
}

function card(o, site) {
  const img = o.pi || '';
  const when = o.sd === o.ed ? o.sd.slice(5).replace('-', '.') : o.sd.slice(5).replace('-', '.') + '~' + o.ed.slice(5).replace('-', '.');
  const c = { title: String(o.t).slice(0, 40), description: [when, o.v, o.p].filter(Boolean).join(' · ').slice(0, 76),
    buttons: [{ action: 'webLink', label: '공식 안내·예매', webLinkUrl: o.u || site }] };
  if (img) c.thumbnail = { imageUrl: img, fixedRatio: false };
  return c;
}

function reply(outputs, quick) {
  return new Response(JSON.stringify({ version: '2.0', template: { outputs, quickReplies: quick } }), { headers: { 'content-type': 'application/json; charset=utf-8' } });
}

const QUICK = ['서울 강북', '서울 강남', '경기 고양', '경기 수원', '부산', '아이와 함께', '전시만'].map(l => ({ label: l, action: 'message', messageText: l }));

export default {
  async fetch(req) {
    const S = CONF[WHO];
    if (req.method !== 'POST') return new Response(S.name + ' 챗봇 스킬 서버예요.', { status: 200 });
    let body = {}; try { body = await req.json(); } catch (_) {}
    const text = (body.userRequest && body.userRequest.utterance) || '';
    const q = parse(text);
    if (!q.sido && !q.genre && !q.kid) return reply([{ simpleText: { text: '어느 동네 주말이 궁금하세요? 예: ‘서울 강북’, ‘경기 고양 연극’, ‘부산 전시’.' } }], QUICK);
    const D = await load(S.site);
    const L = pick(D, q);
    const label = [q.zone ? '서울 ' + q.zone : q.city ? (q.sido === '서울' ? '서울 ' + q.city + '구' : q.city) : q.sido, q.genre, q.kid ? '아이와' : ''].filter(Boolean).join(' · ') || '전국';
    if (!L.length) return reply([{ simpleText: { text: label + ' 조건에 맞는 이번 주 공연·전시를 찾지 못했어요. 지역을 넓혀 보세요.' } }], QUICK);
    const more = S.site + '/?reg=' + encodeURIComponent(q.sido + (q.zone ? ':' + q.zone : q.city ? ':' + q.city : '')) + (q.genre ? '&g=' + encodeURIComponent(q.genre) : '');
    return reply([
      { simpleText: { text: `${D.date.slice(5).replace('-', '.')} 주말 · ${label} — ${L.length}편 중 ${Math.min(L.length, 8)}편이에요. 일정·가격은 바뀔 수 있으니 공식 안내를 꼭 확인해 주세요.` } },
      { carousel: { type: 'basicCard', items: L.slice(0, 8).map(o => card(o, S.site)) } },
      { basicCard: { title: '전체 목록과 주간 메일', description: '누리집에서 같은 조건으로 전체를 보거나, 매주 목요일 메일로 받을 수 있어요.', buttons: [{ action: 'webLink', label: '전체 보기', webLinkUrl: more }, { action: 'webLink', label: '메일로 받기', webLinkUrl: S.site + '/mail/' }] } },
    ], QUICK);
  },
};
