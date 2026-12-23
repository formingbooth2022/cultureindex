/* 컬처 인덱스·작은 우주 카카오톡 챗봇 스킬 서버 (Cloudflare Workers)
 * 카카오 챗봇 관리자센터의 스킬이 이 주소로 POST를 보내면, 누리집의 이번 주 목록에서
 * 말한 동네·날짜·분야·나이에 맞는 곳을 골라 카드로 돌려준다.
 * - 주소 하나로 두 채널을 맡는다: 컬처 인덱스는 /ci, 작은 우주는 /su
 * - 키와 토큰이 없다. 누리집 공개 파일만 읽고, 대화 내용과 이용자 정보를 저장하지 않는다.
 * - 시험: 저장소 맨 위에서 node tools/kakao/test.mjs
 */
const CONF = {
  ci: { site: 'https://cultureindex.co.kr', name: '컬처 인덱스', unit: '편',
    ask: '동네 이름을 보내 주시면 이번 주에 볼 공연과 전시를 골라 드립니다.\n\n이렇게 보내 보세요.\n· 창신동\n· 서울 강북 전시\n· 고양 이번 주말 연극\n· 부산 무료\n· 소식',
    quick: ['서울 강북', '서울 강남', '경기 고양', '부산', '오늘 전시', '주말 공연', '무료', '소식'] },
  su: { site: 'https://smalluniverse.co.kr', name: '작은 우주', unit: '곳',
    ask: '동네와 아이 나이를 보내 주시면 이번 주에 갈 만한 곳을 골라 드립니다.\n\n이렇게 보내 보세요.\n· 창신동 5세\n· 화성 주말\n· 서울 신청 받는 곳\n· 경기 눈썰매장\n· 소식',
    quick: ['서울 강북', '경기 화성', '경기 용인', '5세 주말', '신청 받는 곳', '눈썰매장', '무료', '소식'] },
};

/* ── 아래 규칙은 누리집 index.html에서 그대로 옮긴 것이다. 누리집을 고치면 함께 고친다. ── */
const MEGU=['동대문','서대문','영등포','강남','강동','강북','강서','관악','광진','구로','금천','노원','도봉','동작','마포','서초','성동','성북','송파','양천','용산','은평','종로','중랑','중구'];
const MEVGU=[[/예술의전당/,'서초'],[/세종문화회관|성균소극장|북촌창우극장|경복궁아트홀|대학로|혜화|아르코|마로니에/,'종로'],[/국립극장|남산국악당|명동|정동|서울시청|덕수궁/,'중구'],[/꿈의숲아트센터/,'강북'],[/어린이대공원|능동|나루아트센터|유니버설아트센터/,'광진'],[/롯데월드|샤롯데|올림픽공원|잠실/,'송파'],[/국립중앙박물관|블루스퀘어|한남/,'용산'],[/홍대|합정|상암|망원/,'마포'],[/광림아트센터|건설회관|코엑스|삼성동|선릉/,'강남'],[/서울라이티움|서울숲|성수/,'성동'],[/영산아트홀|여의도|문래/,'영등포'],[/마곡|LG아트센터 서울/,'강서'],[/천호/,'강동'],[/신림/,'관악'],[/노원|상계/,'노원'],
[/링크아트센터|링크더스페이스|나인진홀|봄날아트홀|스케치홀|서연아트홀|유니플렉스|여행자극장|설렘아트홀|서울연극창작센터|레드루즈|라온씨어터|씨어터조이|도토리씨어터|아트포레스트|시윤아트홀|지즐소극장|예스24 ?스테이지|티오엠|예술가의 집|인사아트|아라아트|노화랑|국립현대미술관 서울|국립고궁박물관|서울공예박물관|구름아래소극장|브이씨어터|업스테이지|제이원 씨어터|더 씨어터|한바탕 소극장|동숭|R&J씨어터|씨어터 쿰|소극장 창덕궁|JCC 아트센터|드림아트센터|자유극장|아트원씨어터|대학로|두산아트센터|플러스씨어터|자유소극장|학전|굿씨어터|해오름|열린극장|소극장 혜화당/,'종로'],
[/금호아트홀 연세|연세대학교|이화여자대학교|모두예술극장|신촌/,'서대문'],[/서강대|무신사 개러지/,'마포'],[/롯데콘서트홀/,'송파'],[/국립국악원|반포심산|국립중앙도서관|서초/,'서초'],
[/명보아트홀|충무아트센터|서울시립미술관|CKL스테이지|정동극장/,'중구'],[/일신홀|후암스테이지|용산아트홀/,'용산'],[/KBS스포츠월드|KBS아레나/,'강서'],[/entry55|사당/,'동작'],
[/석관동|국민대학교|미아리|NOL 서경스퀘어|서경대/,'성북'],[/서울대학교/,'관악'],[/뚝섬/,'광진'],[/김근태기념도서관|서울시립 사진미술관|창동/,'도봉'],[/서서울미술관/,'금천'],[/경운박물관|세우아트센터|압구정|청담|도산/,'강남'],
[/안똔체홉|피카소소극장|연우소극장|선돌극장|미마지아트센터|민송아트홀|블라인드아트홀|정극장|보라 ?아트홀|초록씨어터|나온씨어터|파랑씨어터|극장 봄|코델아트홀|플랫폼74|JS아트홀|틴틴홀|하마씨어터|상명아트홀|루미나아트홀|올웨이즈 ?씨어터|제나아트홀|한성아트홀|콘텐츠박스|아스가르드|댕로홀|에이치씨어터|라온아트홀|컬쳐씨어터|뜻밖의 극장|et theatre|큐씨어터|SH아트홀|소극장 공유|명륜아트홀|아루또소극장|예그린씨어터|해피씨어터|비유아트홀|지인시어터|다케이씨어터|서울돈화문국악당|통의동|서울아트센터|옵신 스페이스|부암아트홀/,'종로'],
[/삼일로창고극장|장충체육관|남산골한옥마을/,'중구'],[/산울림소극장|롤링홀|웨스트브릿지|성미산마을극장|상상마당 B4|연남스페이스|CJ아지트 광흥창|맥거핀 서교|채널 1969|클럽 프리버드/,'마포'],
[/한전아트센터/,'서초'],[/GS아트센터|백암아트홀|한국문화의집|KOUS|상상마당 대치/,'강남'],[/현대카드 언더스테이지/,'용산'],[/예스24 라이브홀|세종대학교/,'광진'],
[/삼청각|고려대학교/,'성북'],[/경희대학교|휘경/,'동대문'],[/KBS \[본관\]|KBS홀/,'영등포'],[/연희예술극장/,'서대문']];
const MEZONE={'강북':'종로 중구 용산 성동 광진 동대문 중랑 성북 강북 도봉 노원','강서':'은평 서대문 마포 양천 강서 구로 금천 영등포','강남':'동작 관악 서초 강남','강동':'송파 강동'};
const meGu=(c,v)=>{const t=((c||'')+' '+(v||'')).replace(/^서울\s*/,'');const g=MEGU.find(x=>t.includes(x))||(MEVGU.find(([r])=>r.test(t))||[])[1];return g||''};
const meZone=(c,v)=>{const g=meGu(c,v);if(!g)return '';for(const z in MEZONE)if(MEZONE[z].split(' ').includes(g))return z;return ''};
const MEGG='수원 고양 용인 성남 부천 화성 안산 남양주 안양 평택 시흥 파주 의정부 김포 광명 군포 하남 오산 이천 양주 안성 구리 포천 의왕 양평 여주 동두천 과천 가평 연천 광주'.split(' ');
const meGg=(c,v)=>{const t=(c||'')+' '+(v||'');return MEGG.find(k=>t.includes(k))||''};
const meRegOk=(key,r,c,v)=>{if(!key)return true;const[a,b]=key.split(':');if(r!==a)return false;if(!b)return true;if(a==='서울')return meZone(c,v)===b;if(a==='경기')return meGg(c,v)===b;return true};
const meRegLabel=key=>{if(!key)return '전국';const[a,b]=key.split(':');return b?a+' '+b+(a==='서울'?'권':''):a};
const meFix=r=>/전남광주|광주·전남|^광주$|^전남$/.test(r||'')?'광주·전남':(r||'');
const NOT_EX=/전시 ?해설|도슨트|해설 ?(운영|예약|사전|프로그램)|\(단체\)|단체 ?관람|온라인|견학|체험 ?예약|예약 ?안내|개인 ?예약|체험관\]/,
NOT_EV=/교육|교실|강좌|강의|강연|수강|아카데미|스쿨|세미나|포럼|컨퍼런스|학술|간담|설명회|박람회|북큐레이션|인사이트|라이브러리|견학|답사|탐방|탐험대|숲길|치유|산림|생태|새들|걷기|할인|세일|접수|신청|모집|공모|클래스|클리닉|프로그램|체험|단체|온라인|ZOOM|팟캐스트|독서|토론|도슨트|해설|투어|Tours|스마트팜|퓨처랩|과학관|연구소|정원지원|가드닝|만들기|종이접기|3D펜|팔찌|보드게임|블럭|활쏘기|드로잉|공예|메이킹|활동지|캠프|워크숍|돌봄|기부|입장예약|오픈스튜디오|프리프로덕션|소공인|푸드|방문의 해|제작 원데이|포춘쿠키|바닥분수/,
EV_OK=/마켓|빛초롱|빛축제|빛예술제|불꽃|해맞이|해넘이|제야|타종|카운트다운|스케이트|눈썰매/;
const same=o=>o.n.replace(/&[a-z]+;/g,'').replace(/^\s*[[(][^\])]*[\])]|\s*[[(][^\])]*[\])]\s*$/g,'').replace(/20\d\d(-20\d\d)?년?|제\s*\d+회|뮤지컬|연극|서울|축제|[^0-9A-Za-z가-힣]/g,'')+'|'+(o.r||'')+'|'+(o.ed||'');
/* ── 옮긴 규칙 끝 ── */

const SIDO = ['서울', '경기', '인천', '부산', '대구', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '경북', '경남', '제주'];
const LONG = { '충청북도': '충북', '충청남도': '충남', '전라북도': '전북', '전라남도': '전남', '경상북도': '경북', '경상남도': '경남' };
const GENRE = {
  ci: [[/연극|뮤지컬/, ['연극·뮤지컬']], [/음악|클래식|콘서트|연주회/, ['음악']], [/무용|발레/, ['무용']], [/전시|미술관/, ['전시']], [/축제|행사/, ['축제', '행사']], [/공연/, ['음악', '연극·뮤지컬', '무용']]],
  su: [[/공연|연극|뮤지컬|인형극/, ['공연']], [/전시/, ['전시']], [/책/, ['그림책', '책·그림책']], [/클래스|강좌|수업|배움/, ['배움·클래스']], [/체험|놀이/, ['놀이·체험', '몸놀이·스포츠']], [/축제|행사/, ['축제·행사']]],
};
const KIND = [[/눈썰매|썰매|스케이트|물놀이|겨울/, '겨울 놀이터'], [/백화점|쇼핑몰|스타필드|몰$/, '쇼핑몰·백화점'], [/문화센터/, '어린이 문화센터'], [/과학관|박물관/, '과학관·박물관'], [/도서관/, '도서관'], [/리조트|호텔/, '리조트'], [/놀이공원|테마파크/, '놀이공원'], [/예술교육/, '예술교육']];
const addD = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const md = s => s ? `${+s.slice(5, 7)}월 ${+s.slice(8)}일` : '';
const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const plain = s => String(s || '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&middot;/g, '·').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

/* 파일은 10분 동안 기억한다. 새로 받지 못하면 전에 받은 것을 쓴다. */
const MEM = new Map();
async function get(url, make = x => x) {
  const m = MEM.get(url);
  if (m && Date.now() - m.at < 6e5) return m.v;
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(r.status);
    const v = make(await r.json());
    MEM.set(url, { at: Date.now(), v });
    return v;
  } catch (e) { if (m) return m.v; throw e; }
}

/* 두 누리집의 행사를 한 모양으로 맞춘다 */
function shape(j) {
  const L = j.rows ? j.rows.map(r => {
    const x = Object.fromEntries(j.cols.map((c, i) => [c, r[i]]));
    return { id: x.id, n: x.t, g: x.g, sd: x.sd, ed: x.ed, r: x.r, c: x.c, v: x.v, p: x.p, pm: x.pm, a: x.age, u: x.u, img: x.pi, dy: x.dy, tm: x.tm };
  }) : j.ev.map(x => ({ id: x.id, n: x.n, g: x.g, sd: x.sd, ed: x.ed, r: x.r, c: x.c, v: x.v, p: x.p, pm: x.pm, a: x.a, u: x.u, img: x.pi, ages: x.ages, kind: x.kind, apply: x.apply, tm: (x.t || []).join(', ') }));
  const seen = new Set();
  return L.map(o => ({ ...o, n: plain(o.n), v: plain(o.v), c: o.c || '', r: meFix(o.r), free: o.pm === 0 || (/무료/.test(o.p || '') && !(o.pm > 0)) }))
    .filter(o => { if (!j.rows || /^(KOPIS|NOL)-/.test(o.id)) return true; if (o.g === '전시') return !NOT_EX.test(o.n); return /^(행사|축제|기타)$/.test(o.g) ? EV_OK.test(o.n) && !/교육/.test(o.n) : !NOT_EV.test(o.n + ' ' + o.v); })
    .filter(o => { const k = same(o); if (k[0] === '|') return true; if (seen.has(k)) return false; seen.add(k); return true; });
}

/* 월요일이 되면 다음 토요일 호로 넘어간다. 그 호가 아직 없으면 가장 가까운 앞 호를 쓴다. */
async function week(site) {
  const T = today(), dow = new Date(T + 'T00:00:00Z').getUTCDay() || 7, sat = addD(T, 6 - dow);
  const I = (await get(site + '/data/issues.json')).issues.slice().sort((a, b) => a.date < b.date ? 1 : -1);
  const it = I.find(x => x.date <= sat) || I[I.length - 1];
  return { T, sat, mon: addD(sat, -5), sun: addD(sat, 1), same: it.date === sat, L: await get(`${site}/data/all_${it.no}.json`, shape) };
}

/* 보낸 말에서 동네를 찾는다: 시도, 서울 권역과 구, 경기 시군, 읍면동 */
async function area(t, site) {
  for (const k in LONG) t = t.replace(k, LONG[k]);
  const W = t.split(/[\s,·]+/).filter(Boolean).map(w => w.replace(/(에서|에|으로|로|근처|쪽)$/, '') || w);
  const z = Object.keys(MEZONE).find(k => t.includes(k + '권') || new RegExp(`서울 ?${k}(?!구)`).test(t) || W.includes(k));
  if (z) return { key: '서울:' + z, label: `서울 ${z}권` };
  if (/전남|광주전남/.test(t) || (/광주/.test(t) && !/경기 ?광주/.test(t))) return { key: '광주·전남', label: '광주·전남' };
  let D = {};
  try { D = await get(site + '/data/dong.json'); } catch (_) {}
  const sd = SIDO.find(s => W.some(w => w.startsWith(s) && !/[동읍면]$/.test(w)));
  let best = null;
  for (const w of W) {
    if (w.length < 2 || SIDO.includes(w) || /^(공연|전시|무료|오늘|내일|주말|아이|행사|축제|소식)$/.test(w)) continue;
    const names = new Set([w, w.replace(/제?\d+동$/, '동')]);
    for (const k in D) {
      const [r, ...g] = k.split(' ');
      if (sd && meFix(r) !== sd) continue;
      const sgg = g.some(x => x === w || (x.length > 2 && x.replace(/[시군구]$/, '') === w));
      if (!sgg && !D[k].split(' ').some(x => names.has(x))) continue;
      const s = (sgg ? 10 : 0) + (r === '서울' ? 2 : r === '경기' ? 1 : 0);
      if (!best || s > best.s) best = { s, k, r, g, w, sgg };
    }
  }
  if (best) {
    const { r, g, w, sgg } = best;
    if (r === '서울') { const u = g[0].length > 2 ? g[0].replace(/구$/, '') : g[0], q = zoneOf(u); return { key: '서울:' + q, near: u, label: sgg ? `서울 ${g[0]}` : `${w}(서울 ${g[0]})`, wide: `서울 ${q}권`, only: sgg }; }
    if (r === '경기') { const c = g[0].replace(/[시군]$/, ''); return { key: '경기:' + c, label: sgg ? '경기 ' + c : `${w}(경기 ${g[0]})` }; }
    const R = meFix(r), c = (g[0] || '').length > 2 ? g[0].replace(/[시군구]$/, '') : g[0] || '';
    return { key: R, near: c, label: sgg ? `${R} ${g[0]}` : `${w}(${[R, g[0]].filter(Boolean).join(' ')})`, wide: R, only: sgg };
  }
  return sd ? { key: sd, label: sd } : null;
}
const zoneOf = u => Object.keys(MEZONE).find(z => MEZONE[z].split(' ').includes(u)) || '';
const isNear = (o, a) => a.key.startsWith('서울') ? meGu(o.c, o.v) === a.near : (o.c + ' ' + (o.v || '')).includes(a.near);

function when(t, K) {
  if (/오늘|지금/.test(t)) return { d: [K.T], label: '오늘' };
  if (/내일/.test(t)) return { d: [addD(K.T, 1)], label: '내일' };
  if (/토요일/.test(t)) return { d: [K.sat], label: '토요일' };
  if (/일요일/.test(t)) return { d: [K.sun], label: '일요일' };
  if (/주말/.test(t)) return { d: [K.sat, K.sun].filter(d => d >= K.T), label: '이번 주말' };
  return null;
}
function openOn(o, d, K) {
  if ((o.sd && o.sd > d) || (o.ed && o.ed < d)) return false;
  if (!o.dy || !K.same || d < K.mon || d > K.sun) return true;
  const v = o.dy[Math.round((Date.parse(d) - Date.parse(K.mon)) / 864e5)];
  return !!v && !/^휴/.test(v);
}
/* '5세', '만 4살', '30개월'을 작은 우주의 나이 묶음으로 바꾼다 */
function ageOf(t) {
  let m = t.match(/(\d+)\s*개월/), y = m ? +m[1] / 12 : null;
  if (y == null && (m = t.match(/(\d+)\s*(세|살)/))) y = +m[1];
  if (y != null) return y < 4 ? ['a0', m[0]] : y < 8 ? ['a1', m[0]] : ['a2', m[0]];
  if (/아기|영아|영유아|돌쟁이/.test(t)) return ['a0', '영유아'];
  if (/유치원|유아|어린이집/.test(t)) return ['a1', '유치'];
  if (/초등/.test(t)) return ['a2', '초등'];
  return null;
}
const kidOk = a => { if (/전체/.test(a || '')) return true; let m = (a || '').match(/(\d+)\s*개월/); if (m) return +m[1] <= 60; m = (a || '').match(/(\d+)\s*세/); return m ? +m[1] <= 5 : false; };

const QR = (who, L) => (L || CONF[who].quick).slice(0, 10).map(l => ({ label: l, action: 'message', messageText: l }));
const say = (text, q) => ({ version: '2.0', template: { outputs: [{ simpleText: { text } }], quickReplies: q } });
const link = (label, webLinkUrl) => ({ label, action: 'webLink', webLinkUrl });
const abs = (site, u) => /^https?:/.test(u) ? u : site + '/' + String(u).replace(/^\//, '').split('/').map(encodeURIComponent).join('/');
/* 카드 묶음 안의 그림은 비율이 모두 같아야 한다. 정사각 틀에 포스터 전체가 보이게 둔다. */
const thumb = (site, u) => ({ imageUrl: u ? abs(site, u) : site + '/og.png', fixedRatio: true });
const cards = items => items.length === 1 ? { basicCard: items[0] } : { carousel: { type: 'basicCard', items } };

async function news(who) {
  const S = CONF[who], F = (await get(S.site + '/data/feed.json')).items.slice(0, 8);
  if (!F.length) return say('아직 올라온 소식이 없습니다. 동네 이름을 보내 주시면 이번 주 행사를 골라 드립니다.', QR(who));
  return { version: '2.0', template: { outputs: [
    { simpleText: { text: `${S.name}의 새 소식입니다.` } },
    cards(F.map(a => { const u = `${S.site}/news/${encodeURIComponent(a.no + '-' + a.aid)}.html`; return { title: cut(plain(a.t).replace(/^\s*\[임시\]\s*/, ''), 50), description: cut(plain(a.d), 76), thumbnail: thumb(S.site, a.img), buttons: [link('기사 읽기', u)] }; })),
  ], quickReplies: QR(who) } };
}

async function places(t, a, kind) {
  const S = CONF.su, T = today(), all = (await get(S.site + '/data/places.json')).items.filter(p => p.k === kind && !(p.ed && p.ed < T));
  const inA = p => { const r = meFix(p.r); return !a || meRegOk(a.key, r, p.c, p.n); };
  let L = all.filter(inA), note = '';
  if (!L.length && a) { L = all.filter(p => meFix(p.r) === a.key.split(':')[0]); if (L.length) note = `${a.label}에는 아직 없어 ${a.key.split(':')[0]} 전체에서 찾았습니다. `; }
  if (!L.length) return say(`${a ? a.label + '에서 ' : ''}맞는 곳(${kind})을 찾지 못했습니다. 다른 지역 이름을 보내 주세요.`, QR('su'));
  if (a && a.near) L.sort((x, y) => isNear({ c: y.c, v: y.n }, a) - isNear({ c: x.c, v: x.n }, a));
  return { version: '2.0', template: { outputs: [
    { simpleText: { text: `${note}${a && !note ? a.label + ' · ' : ''}${kind} ${L.length}곳${L.length > 8 ? ' 가운데 8곳' : ''}입니다. 쉬는 날은 공식 안내에서 확인해 주세요.` } },
    cards(L.slice(0, 8).map(p => ({ title: cut(p.n, 50), description: cut(`${p.c || p.r} · ${p.d}`, 76), thumbnail: thumb(S.site, p.f), buttons: [link('공식 안내', p.u)] }))),
  ], quickReplies: QR('su') } };
}

async function answer(who, text) {
  const S = CONF[who], t = text.replace(/\s+/g, ' ').trim().slice(0, 100);
  if (/소식|기사|뉴스/.test(t)) return news(who);
  const a = await area(t, S.site), K = await week(S.site), w = when(t, K);
  const kind = who === 'su' && (KIND.find(([re]) => re.test(t)) || [])[1];
  if (kind) return places(t, a, kind);
  const g = (GENRE[who].find(([re]) => re.test(t)) || [])[1], gl = g && (/공연/.test(t) && who === 'ci' && g.length > 1 ? '공연' : g[g.length - 1] === '행사' ? '축제·행사' : g[0]);
  const free = /무료|공짜/.test(t), last = /마지막|끝나는/.test(t), apply = who === 'su' && /신청|접수|모집/.test(t), age = who === 'su' ? ageOf(t) : null, kid = who === 'ci' && /아이|어린이|가족|키즈|아기/.test(t);
  if (!a && !w && !g && !free && !last && !apply && !age && !kid) return say(S.ask, QR(who));

  const ok = o => (!o.ed || o.ed >= K.T) && (!o.sd || o.sd <= K.sun) && (w ? w.d.some(d => openOn(o, d, K)) : true)
    && (!g || g.includes(o.g)) && (!free || o.free) && (!last || (o.ed >= K.T && o.ed <= K.sun && o.sd < K.mon)) && (!apply || o.kind === '참여·모집') && (!age || (o.ages || []).includes(age[0])) && (!kid || kidOk(o.a));
  const base = K.L.filter(ok);
  let L = a ? base.filter(o => meRegOk(a.key, o.r, o.c, o.v)) : base, place = a ? a.label : '전국', note = '';
  if (a && a.near) { const N = L.filter(o => isNear(o, a)); if (a.only && N.length >= 3) L = N; else if (L.length) { place = a.wide; if (a.wide !== a.label) note = `${a.label}${N.length ? '부터' : '에는 없어'} ${a.wide}까지 찾았습니다.\n`; } }
  const cond = [w && w.label, age && age[1], kid && '아이와', gl, free && '무료', last && '이번 주가 마지막', apply && '신청 받는 곳'].filter(Boolean).join(' · ');
  if (!L.length) return say(`${[a ? a.label : '', cond].filter(Boolean).join(' · ')} 조건에 맞는 곳을 찾지 못했습니다. 조건을 하나 빼거나 다른 동네 이름을 보내 주세요.`, QR(who, a ? [a.key.replace(':', ' '), ...S.quick] : null));

  let P = {}, H = new Map();
  try { P = await get(S.site + '/data/photos.json'); } catch (_) {}
  if (who === 'ci') try { (await get(S.site + '/data/hot.json')).items.forEach((x, i) => H.set(x.id, i)); } catch (_) {}
  const ph = o => (P[o.id] || [])[0], score = o => (a && a.near && isNear(o, a) ? 40 : 0) + (H.has(o.id) ? 20 - H.get(o.id) / 9 : 0) + (ph(o) ? 6 : o.img ? 5 : -30) + (o.u ? 1 : 0) + (o.ed && o.ed <= K.sun ? 1 : 0);
  /* 같은 곳의 행사만 줄지어 나오지 않게 한 장소에 두 개까지 앞에 둔다 */
  const cnt = {}, sorted = L.map(o => [score(o), o]).sort((x, y) => y[0] - x[0]).map(x => x[1]);
  const first = sorted.filter(o => (cnt[o.v] = (cnt[o.v] || 0) + 1) <= 2), top = [...first, ...sorted.filter(o => !first.includes(o))].slice(0, 8);

  const q = new URLSearchParams(), c = [];
  if (a) q.set(who === 'ci' ? 'r' : 'reg', a.key);
  if (free) c.push('free'); if (last) c.push('last'); if (kid) c.push('kid'); if (apply) c.push('apply');
  if (c.length) q.set('c', c.join(','));
  if (g && (g.length === 1 || gl === '축제·행사')) q.set('g', gl);
  if (who === 'ci' && w) q.set('d', w.label === '오늘' ? 'today' : w.label === '이번 주말' ? 'we' : String((new Date(w.d[0] + 'T00:00:00Z').getUTCDay() + 6) % 7));
  if (age) q.set('age', age[0]);
  const all = S.site + '/#all' + (String(q) ? '?' + q : '');
  const date = o => o.sd === o.ed ? md(o.sd) : o.sd && o.sd > K.T ? `${md(o.sd)}~${md(o.ed)}` : o.ed ? md(o.ed) + '까지' : '';
  return { version: '2.0', template: { outputs: [
    { simpleText: { text: `${note}${[place, cond || '이번 주'].join(' · ')} ${L.length}${S.unit}${L.length > top.length ? ` 가운데 ${top.length}${S.unit}` : ''}입니다. 일정과 가격은 바뀔 수 있으니 공식 안내를 확인해 주세요.` } },
    cards(top.map(o => ({ title: cut(o.n, 50), description: cut([date(o), o.v || o.c, o.free ? '무료' : o.pm > 0 ? o.pm.toLocaleString('ko-KR') + '원부터' : o.p].filter(Boolean).join(' · '), 76),
      thumbnail: thumb(S.site, ph(o) ? ph(o).f : o.img), buttons: [link(/^https?:/.test(o.u || '') ? '공식 안내' : '자세히 보기', /^https?:/.test(o.u || '') ? o.u : all)] }))),
    { textCard: { title: `전체 ${L.length}${S.unit} 보기`, description: '누리집에서 같은 조건으로 모두 볼 수 있습니다.', buttons: [link('전체 보기', all), link('메일로 받기', S.site + '/#mail')] } },
  ], quickReplies: QR(who) } };
}

export default {
  async fetch(req) {
    const who = new URL(req.url).pathname.split('/')[1];
    if (!CONF[who]) return new Response('주소 끝에 /ci 또는 /su를 붙여 주세요.', { status: 404 });
    if (req.method !== 'POST') return new Response(CONF[who].name + ' 챗봇 서버가 켜져 있습니다.');
    let out;
    try {
      const b = await req.json().catch(() => ({}));
      out = await answer(who, String((b.userRequest && b.userRequest.utterance) || ''));
    } catch (e) {
      console.error(e);
      out = say(`지금 목록을 불러오지 못했습니다. 잠시 뒤에 다시 보내 주시거나 누리집에서 찾아 주세요.\n${CONF[who].site}`, QR(who));
    }
    return Response.json(out);
  },
};
