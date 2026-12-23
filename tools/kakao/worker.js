/* 컬처 인덱스·작은 우주 카카오톡 챗봇 스킬 서버 (Cloudflare Workers)
 * 카카오 챗봇 관리자센터의 스킬이 이 주소로 POST를 보내면, 누리집의 이번 주 목록에서
 * 말한 동네·날짜·분야·나이에 맞는 곳을 골라 카드로 돌려준다.
 * - 주소 하나로 두 채널을 맡는다: 컬처 인덱스는 /ci, 작은 우주는 /su
 * - 키와 토큰이 없다. 누리집 공개 파일만 읽고, 대화 내용과 이용자 정보를 저장하지 않는다.
 * - 시험: 저장소 맨 위에서 node tools/kakao/test.mjs
 */
const CONF = {
  ci: { site: 'https://cultureindex.co.kr', name: '컬처 인덱스', unit: '편',
    hello: '안녕하세요, 컬처 인덱스예요 😊\n이번 주에 볼 만한 공연과 전시를 찾아 드릴게요.\n\n아래에서 골라 누르거나, 동네 이름을 적어 보내 주세요.',
    menu: [['🔥 요즘 화제작', '지금 화제인 공연과 전시', '요즘 화제작'], ['📍 우리 동네 찾기', '지역을 고르면 가까운 곳부터', '지역 고르기'], ['🎁 무료로 보기', '이번 주말, 돈 안 드는 나들이', '이번 주말 무료'], ['🧒 아이와 함께', '다섯 살도 볼 수 있는 것만', '이번 주말 아이와'], ['📰 새 소식', '새로 올라온 기사', '새 소식']],
    quick: ['오늘', '이번 주말', '전시', '공연', '축제·행사'],
    faq: [
      ['컬처 인덱스는 뭔가요?', /인덱스.*(뭐|뭔|무슨|어떤)|(뭐|뭔|무슨|어떤).*(사이트|채널|인덱스)|너 ?(누구|뭐)|소개해/, '전국의 공연과 전시를 소개하는 주간 문화예술 매거진이에요.\n\n지역, 날짜, 장르로 볼 것을 찾고, 왜 볼 만한지 기사로 읽을 수 있어요 🎨', '소개 보기', '/about.html'],
      ['무료는 뭐가 있나요?'],
      ['예매는 어떻게 하나요?', /예매|예약|티켓|표 ?(는|를|어디)/, '카드에 있는 \'예매·안내 보기\'를 누르면 공식 예매처나 공연장, 미술관 안내로 바로 이어져요.\n\n컬처 인덱스가 표를 직접 팔지는 않아요 🎫', '공연·전시 찾기', '/#all'],
      ['이용료가 있나요?', /이용료|사용료|유료|회원 ?가입|가입해/, '없어요. 챗봇도 누리집도 메일도 모두 무료이고, 회원 가입도 필요 없어요 🙆\n\n공연과 전시의 관람료는 작품마다 달라요.', '누리집 열기', '/'],
      ['정보는 믿을 수 있나요?', /믿을|출처|어디서 (가져|온)|정확/, '공연예술통합전산망(KOPIS) 같은 공공데이터와 주최 측, 공식 예매처 안내를 바탕으로 해요.\n\n날짜와 가격은 바뀔 수 있으니 가기 전에 공식 안내를 한 번 더 확인해 주세요 🙏', '만드는 방법', '/about.html'],
      ['메일로도 받을 수 있나요?', /메일|뉴스레터|구독/, '네. 지역과 관심 분야를 고르면 이번 주말 공연과 전시를 골라 목요일 아침에 보내 드려요 💌\n물론 무료예요.', '메일 신청하기', '/#mail'],
      ['우리 공연도 실리나요?', /실리|실어|홍보|제보|등록하|소개하고 싶/, '그럼요, 소식을 보내 주세요 🙌\n\n예술가·단체 화면에 어떤 내용을 보내면 되는지 정리해 두었어요.', '소식 보내기', '/#submit'],
      ['직접 문의하고 싶어요', /문의|상담|상담원|사람이랑|연락처|전화/, '이 대화방에서는 챗봇이 답하고 있어요 🤖\n\n직접 문의하실 내용은 메일로 보내 주세요.\ncultureindex.kr@gmail.com', '문의 안내 보기', '/about.html#contact'],
    ] },
  su: { site: 'https://smalluniverse.co.kr', name: '작은 우주', unit: '곳',
    hello: '안녕하세요, 작은 우주예요 ⭐\n이번 주에 아이와 갈 만한 곳을 찾아 드릴게요.\n\n아래에서 골라 누르거나, 동네와 아이 나이를 적어 보내 주세요.',
    menu: [['🧒 아이 나이로 찾기', '나이에 맞는 곳만 골라서', '아이 나이로 찾기'], ['📍 우리 동네 찾기', '지역을 고르면 가까운 곳부터', '지역 고르기'], ['🎪 이번 주말 갈 곳', '공연, 전시, 체험을 한 번에', '이번 주말'], ['⛄ 겨울 놀이터', '눈썰매장과 스케이트장', '겨울 놀이터'], ['✏️ 지금 신청 받는 곳', '수업과 체험 프로그램', '신청 받는 곳']],
    quick: ['무료', '어린이 문화센터', '쇼핑몰·백화점', '과학관·박물관', '도서관', '새 소식'],
    faq: [
      ['작은 우주는 뭔가요?', /우주.*(뭐|뭔|무슨|어떤)|(뭐|뭔|무슨|어떤).*(사이트|채널|우주)|너 ?(누구|뭐)|소개해/, '아이와 함께 갈 공연, 전시, 체험을 매주 모아 전하는 어린이 문화 신문이에요.\n\n영유아부터 중학생까지, 나이에 맞는 곳을 찾을 수 있어요 🪐', '소개 보기', '/about.html'],
      ['무료는 뭐가 있나요?'],
      ['몇 살부터 갈 수 있나요?', /몇 ?살|나이 ?제한|관람 ?(나이|연령)/, '영유아부터 중학생까지 찾을 수 있어요 👶🧒\n\n"화성 5세"처럼 동네와 나이를 보내면 그 나이에 맞는 곳만 골라 드려요.', '아이 나이로 찾기'],
      ['신청은 어떻게 하나요?', /(신청|예매|예약|접수).*(어떻게|어디|방법|하나요)|티켓/, '카드에 있는 \'예매·안내 보기\'를 누르면 공식 안내로 바로 이어져요.\n\n작은 우주가 신청을 대신 받지는 않아요 🙏', '갈 곳 찾기', '/#all'],
      ['이용료가 있나요?', /이용료|사용료|유료|회원 ?가입|가입해/, '없어요. 챗봇도 누리집도 메일도 모두 무료이고, 회원 가입도 필요 없어요 🙆\n\n공연과 체험의 가격은 곳마다 달라요.', '누리집 열기', '/'],
      ['정보는 믿을 수 있나요?', /믿을|출처|어디서 (가져|온)|정확/, '공연예술통합전산망(KOPIS)과 시·구청, 도서관, 문화재단의 공식 안내를 바탕으로 해요.\n\n시간과 가격은 바뀔 수 있으니 가기 전에 공식 안내를 한 번 더 확인해 주세요 🙏', '만드는 방법', '/about.html'],
      ['메일로도 받을 수 있나요?', /메일|뉴스레터|구독/, '네. 지역과 아이 나이를 고르면 이번 주말 갈 만한 곳을 골라 목요일 아침에 보내 드려요 💌\n물론 무료예요.', '메일 신청하기', '/#mail'],
      ['직접 문의하고 싶어요', /문의|상담|상담원|사람이랑|연락처|전화|제보|홍보/, '이 대화방에서는 챗봇이 답하고 있어요 🤖\n\n직접 문의하거나 행사를 알리고 싶으시면 메일로 보내 주세요.\nsmalluniverse.kr@gmail.com', '문의 안내 보기', '/about.html#contact'],
    ] },
};
const PER = 5; /* 한 번에 보여 주는 카드 수 */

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
  if (z) return { key: '서울:' + z, label: `서울 ${z}권`, say: '서울 ' + z };
  if (/전남|광주전남/.test(t) || (/광주/.test(t) && !/경기 ?광주/.test(t))) return { key: '광주·전남', label: '광주·전남', say: '광주·전남' };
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
    const { r, g, w, sgg } = best, say = `${meFix(r)} ${w}`;
    if (r === '서울') { const u = g[0].length > 2 ? g[0].replace(/구$/, '') : g[0], q = zoneOf(u); return { key: '서울:' + q, near: u, label: sgg ? `서울 ${g[0]}` : `${w}(서울 ${g[0]})`, wide: `서울 ${q}권`, only: sgg, say }; }
    if (r === '경기') { const c = g[0].replace(/[시군]$/, ''); return { key: '경기:' + c, label: sgg ? '경기 ' + c : `${w}(경기 ${g[0]})`, say }; }
    const R = meFix(r), c = (g[0] || '').length > 2 ? g[0].replace(/[시군구]$/, '') : g[0] || '';
    return { key: R, near: c, label: sgg ? `${R} ${g[0]}` : `${w}(${[R, g[0]].filter(Boolean).join(' ')})`, wide: R, only: sgg, say };
  }
  return sd ? { key: sd, label: sd, say: sd } : null;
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
  if (y != null) return [y < 5 ? 'a0' : y < 8 ? 'a1' : y < 14 ? 'a2' : 'a3', m[0]];
  if (/아기|영아|영유아|돌쟁이/.test(t)) return ['a0', '영유아'];
  if (/유치원|유아|어린이집/.test(t)) return ['a1', '유치원생'];
  if (/초등/.test(t)) return ['a2', '초등학생'];
  if (/중학|중등/.test(t)) return ['a3', '중학생'];
  return null;
}
const kidOk = a => { if (/전체/.test(a || '')) return true; let m = (a || '').match(/(\d+)\s*개월/); if (m) return +m[1] <= 60; m = (a || '').match(/(\d+)\s*세/); return m ? +m[1] <= 5 : false; };

/* 바로가기 단추. [보이는 말, 보낼 말]이거나 둘이 같으면 글자 하나 */
const msg = (label, messageText = label) => ({ label, action: 'message', messageText });
const qr = L => L.filter(Boolean).slice(0, 10).map(x => Array.isArray(x) ? msg(...x) : msg(x));
const HOME = ['🏠 처음으로', '처음으로'], FAQ = ['❓ 자주 묻는 질문', '자주 묻는 질문'];
const reply = (outputs, q) => ({ version: '2.0', template: { outputs, quickReplies: qr(q) } });
const say = (text, q) => reply([{ simpleText: { text } }], q);
const link = (label, webLinkUrl) => ({ label, action: 'webLink', webLinkUrl });
const abs = (site, u) => /^https?:/.test(u) ? u : site + '/' + String(u).replace(/^\//, '').split('/').map(encodeURIComponent).join('/');
/* 카드 묶음 안의 그림은 비율이 모두 같아야 한다. 정사각 틀에 포스터 전체가 보이게 둔다. */
const thumb = (site, u) => ({ imageUrl: u ? abs(site, u) : site + '/og.png', fixedRatio: true });
const cards = items => items.length === 1 ? { basicCard: items[0] } : { carousel: { type: 'basicCard', items } };

/* 첫 화면. 못 알아들었을 때도 같은 메뉴를 보여 준다. */
function menu(who, text) {
  const S = CONF[who];
  return reply([
    { simpleText: { text: text || S.hello } },
    { listCard: { header: { title: '무엇을 찾아 드릴까요?' }, items: S.menu.map(([title, description, messageText]) => ({ title, description, action: 'message', messageText })), buttons: [msg('자주 묻는 질문'), link('누리집 열기', S.site)] } },
  ], S.quick);
}
function faq(who) {
  const F = CONF[who].faq;
  return reply([{ listCard: { header: { title: '자주 묻는 질문' }, items: F.slice(0, 5).map(([title]) => ({ title, action: 'message', messageText: title })) } }], [...F.slice(5).map(x => x[0]), HOME]);
}
function faqAnswer(who, t) {
  const S = CONF[who], f = S.faq.find(([q, re]) => re && (q === t || re.test(t)));
  if (!f) return null;
  return reply([{ textCard: { title: f[0], description: f[2], buttons: [f[4] ? link(f[3], S.site + f[4]) : msg(f[3])] } }], [...S.faq.filter(x => x !== f).slice(0, 5).map(x => x[0]), HOME]);
}

async function news(who) {
  const S = CONF[who], F = (await get(S.site + '/data/feed.json')).items.slice(0, PER);
  if (!F.length) return menu(who, '아직 새로 올라온 기사가 없어요. 대신 이번 주 갈 곳을 찾아 드릴게요.');
  return reply([
    { simpleText: { text: '따끈따끈한 새 기사예요 📰\n옆으로 넘겨 보세요 👉' } },
    cards(F.map(a => { const u = `${S.site}/news/${encodeURIComponent(a.no + '-' + a.aid)}.html`; return { title: cut(plain(a.t).replace(/^\s*\[임시\]\s*/, ''), 50), description: cut(plain(a.d), 60), thumbnail: thumb(S.site, a.img), buttons: [link('기사 읽기', u)] }; })),
  ], [S.menu.find(m => m[2] !== '새 소식').slice(0, 1).concat(S.menu[0][2]), ['📍 우리 동네 찾기', '지역 고르기'], '이번 주말', FAQ, HOME]);
}

/* 지역 고르기. 앞에서 고른 조건(rest)은 단추에 그대로 이어 붙인다. */
function pick(t, rest, pool) {
  /* 누르면 빈 답이 나올 지역은 단추에서 뺀다 */
  const B = (l, v = l) => pool.some(o => meRegOk(v.replace(' ', ':'), o.r, o.c, o.v)) && [l, [v, rest].filter(Boolean).join(' ')], more = v => [v, rest, '지역 고르기'].filter(Boolean).join(' ');
  if (/서울/.test(t)) return say('서울 어느 쪽이 편하세요? 🏙\n\n· 강북권: 종로, 중구, 용산, 성북 등\n· 강서권: 마포, 서대문, 영등포, 강서 등\n· 강남권: 강남, 서초, 동작, 관악\n· 강동권: 송파, 강동\n\n"창신동"처럼 동네 이름을 적어 보내도 돼요.',
    [...['강북', '강서', '강남', '강동'].map(z => B(z + '권', '서울 ' + z)), B('서울 전체', '서울'), ['다른 지역', more('')], HOME]);
  if (/경기/.test(t)) return say('경기 어느 도시세요? 🚌\n\n여기에 없으면 도시나 동네 이름을 적어 보내 주세요.', [...['수원', '고양', '용인', '성남', '화성', '부천', '안산'].map(c => B(c, '경기 ' + c)), B('경기 전체', '경기'), HOME]);
  if (/그 밖/.test(t)) return say('어느 지역이세요? 🚄', [...['울산', '세종', '강원', '충북', '충남', '전북', '경북', '경남'].map(r => B(r)), ['앞으로', more('')], HOME]);
  return say('어느 지역에서 찾아 드릴까요? 🗺\n\n아래에서 고르거나, "창신동"처럼 동네 이름을 적어 보내 주세요.', [B('서울') && ['서울', more('서울')], B('경기') && ['경기', more('경기')], ...['인천', '부산', '대구', '대전', '광주·전남', '제주'].map(r => B(r)), ['그 밖의 지역', more('그 밖의')], HOME]);
}

async function places(t, a, kind) {
  const S = CONF.su, T = today(), all = (await get(S.site + '/data/places.json')).items.filter(p => p.k === kind && !(p.ed && p.ed < T));
  const go = [[a ? '📍 다른 지역' : '📍 지역 고르기', kind + ' 지역 고르기']], other = KIND.map(k => k[1]).filter(k => k !== kind && ['겨울 놀이터', '쇼핑몰·백화점', '어린이 문화센터', '과학관·박물관', '도서관'].includes(k));
  let L = all.filter(p => !a || meRegOk(a.key, meFix(p.r), p.c, p.n)), head = `${a ? a.label + ' ' : ''}${kind}`;
  if (!L.length && a) { const R = a.key.split(':')[0]; L = all.filter(p => meFix(p.r) === R); if (L.length) head = `${a.label}에는 아직 없어서 ${R} 전체에서 찾았어요.\n${R} ${kind}`; }
  if (!L.length) return say(`${a ? a.label + '에서는 ' : ''}${eul(kind)} 아직 찾지 못했어요 🥲\n다른 지역에서 찾아볼까요?`, [...go, ...other, HOME]);
  if (a && a.near) L.sort((x, y) => isNear({ c: y.c, v: y.n }, a) - isNear({ c: x.c, v: x.n }, a));
  const n = page(t, L), top = L.slice(n * PER, n * PER + PER);
  return reply([
    { simpleText: { text: `${head} ${L.length}곳을 찾았어요 🎉${L.length > PER ? '\n옆으로 넘겨 보세요 👉' : ''}` } },
    cards(top.map(p => ({ title: cut(p.n, 50), description: `📍 ${cut(p.c || p.r, 24)}\n${cut(p.d, 40)}`, thumbnail: thumb(S.site, p.f), buttons: [link('안내 보기', p.u)] }))),
  ], [L.length > (n + 1) * PER && ['➕ 더 보기', `${a ? a.say + ' ' : ''}${kind} 더 보기 ${n + 2}`], ...go, ...other, HOME]);
}
const eul = w => w + ((w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? '을' : '를');
/* '더 보기 2'라고 보내면 두 번째 묶음을 보여 준다. 넘치면 처음으로 돌아간다. */
const page = (t, L) => { const n = +((t.match(/더 ?보기 ?(\d+)/) || [])[1] || 1) - 1; return n > 0 && n * PER < L.length ? n : 0; };

/* 보낸 말에서 조건을 뽑는다. s는 단추에 다시 실어 보낼 말이다. */
function conds(who, t, K) {
  const C = [], add = (k, s, f, extra) => C.push({ k, s, f, ...extra });
  const w = when(t, K), g = (GENRE[who].find(([re]) => re.test(t)) || [])[1], age = who === 'su' ? ageOf(t) : null;
  if (age) add('age', age[1], o => (o.ages || []).includes(age[0]), { v: age[0] });
  if (w) add('w', w.label, o => w.d.some(d => openOn(o, d, K)), { d: w.d[0] });
  if (who === 'ci' && /아이|어린이|가족|키즈|아기/.test(t)) add('kid', '아이와', o => kidOk(o.a));
  if (/무료|공짜|돈 안/.test(t)) add('free', '무료', o => o.free);
  if (/마지막|끝나는/.test(t)) add('last', '이번 주가 마지막', o => o.ed >= K.T && o.ed <= K.sun && o.sd < K.mon);
  if (who === 'su' && /신청|접수|모집/.test(t)) add('apply', '신청 받는 곳', o => o.kind === '참여·모집');
  if (g) add('g', who === 'ci' && g.length === 3 ? '공연' : g.includes('행사') || g.includes('축제·행사') ? '축제·행사' : g[0], o => g.includes(o.g), { g });
  return C;
}

async function answer(who, text, start) {
  const S = CONF[who], t = text.replace(/\s+/g, ' ').trim().slice(0, 100);
  if (start || !t || /^(🏠 ?)?(처음|메뉴|시작|안녕|하이|헬로|도움말|홈$|웰컴)/.test(t)) return menu(who);
  if (/자주 ?묻는|FAQ|질문/i.test(t)) return faq(who);
  const f = faqAnswer(who, t);
  if (f) return f;
  if (/소식|기사|뉴스/.test(t)) return news(who);
  if (who === 'su' && /나이로 ?찾기|나이 ?고르기/.test(t)) return say('아이가 몇 살이에요? 🎂\n\n"5세"나 "30개월"처럼 적어 보내도 돼요.', [['0~4세', '영유아 이번 주말'], ['5~7세', '유치원생 이번 주말'], ['초등학생', '초등학생 이번 주말'], ['중학생', '중학생 이번 주말'], HOME]);
  const K = await week(S.site), kind = who === 'su' && (KIND.find(([re]) => re.test(t)) || [])[1];
  let C = conds(who, t, K);
  const words = (X, but) => X.filter(c => c !== but).map(c => c.s).join(' ');
  let P = {}, H = new Map();
  try { P = await get(S.site + '/data/photos.json'); } catch (_) {}
  if (who === 'ci') try { (await get(S.site + '/data/hot.json')).items.forEach((x, i) => H.set(x.id, i)); } catch (_) {}
  const now = K.L.filter(o => (!o.ed || o.ed >= K.T) && (!o.sd || o.sd <= K.sun));
  if (/화제|추천|인기|유명|핫한/.test(t)) {
    if (H.size) C.push({ k: 'hot', s: '화제작', f: o => H.has(o.id) });
    else if (!C.length) C = conds(who, '이번 주말', K);
  }
  if (/지역 ?고르기|동네 ?찾기/.test(t)) return pick(t, kind || words(C), kind ? (await get(S.site + '/data/places.json')).items.filter(p => p.k === kind && !(p.ed && p.ed < K.T)).map(p => ({ r: meFix(p.r), c: p.c, v: p.n })) : now.filter(o => C.every(c => c.f(o))));
  const a = await area(t.replace(/더 ?보기 ?\d*/, ''), S.site);
  if (kind) return places(t, a, kind);
  /* 조건이 없으면 작품이나 공연장 이름으로 찾아본다 */
  let name = '';
  if (!a && !C.length) {
    const q = t.replace(/더 ?보기 ?\d*/, '').trim(), W = q.toLowerCase().split(' ').filter(w => w.length > 1), hit = o => { const x = (o.n + ' ' + (o.v || '')).toLowerCase(); return W.every(w => x.includes(w)); };
    if (W.length && now.some(hit)) { name = q; C = [{ k: 'name', s: q, f: hit }]; }
    else return menu(who, '제가 잘 못 알아들었어요 😅\n아래에서 골라 누르거나, "창신동"처럼 동네 이름을 적어 보내 주세요.');
  }

  const inA = o => !a || meRegOk(a.key, o.r, o.c, o.v), run = X => now.filter(o => X.every(c => c.f(o)) && inA(o)), A = a ? a.say + ' ' : '';
  let L = run(C), place = a ? a.label : '', note = '';
  if (!L.length) {
    let drop = C.map(c => [c, run(C.filter(x => x !== c)).length]).filter(x => x[1]).map(([c]) => [`'${c.s}' 빼고 보기`, (A + words(C, c)).trim() || '이번 주말']);
    if (!drop.length && C.length > 1) drop = C.filter(c => run([c]).length).map(c => [`${c.s}만 보기`, A + c.s]);
    if (!drop.length && a && run([]).length) drop = [[`${a.label} 전체`, a.say]];
    return say(`${[place, ...C.map(c => c.s)].filter(Boolean).join(', ')}에 딱 맞는 곳은 없어요 🥲\n${drop.length ? '조건을 줄여서 찾아볼까요?' : '다른 지역에서 찾아볼까요?'}`, [...drop, a && ['📍 다른 지역', `${words(C)} 지역 고르기`.trim()], HOME]);
  }
  if (a && a.near) { const N = L.filter(o => isNear(o, a)); if (a.only && N.length >= 3) L = N; else { place = a.wide; if (a.wide !== a.label) note = N.length ? `${a.label}에서 가까운 곳부터 보여 드릴게요 🙌` : `${a.label}에는 없어서 ${a.wide}에서 찾았어요.`; } }

  const ph = o => (P[o.id] || [])[0], score = o => (a && a.near && isNear(o, a) ? 40 : 0) + (H.has(o.id) ? 20 - H.get(o.id) / 9 : 0) + (ph(o) ? 6 : o.img ? 5 : -30) + (o.u ? 1 : 0) + (o.ed && o.ed <= K.sun ? 1 : 0);
  /* 같은 곳의 행사만 줄지어 나오지 않게 한 장소에 두 개까지 앞에 둔다 */
  const cnt = {}, sorted = L.map(o => [score(o), o]).sort((x, y) => y[0] - x[0]).map(x => x[1]), front = [], back = [];
  for (const o of sorted) ((cnt[o.v] = (cnt[o.v] || 0) + 1) <= 2 ? front : back).push(o);
  const n = page(t, L), top = [...front, ...back].slice(n * PER, n * PER + PER), left = L.length > (n + 1) * PER;

  const q = new URLSearchParams(), by = k => C.find(c => c.k === k), c = ['free', 'last', 'kid', 'apply'].filter(by);
  if (a) q.set(who === 'ci' ? 'r' : 'reg', a.key);
  if (c.length) q.set('c', c.join(','));
  if (by('g') && by('g').s !== '공연' || who === 'su' && by('g')) q.set('g', by('g').s);
  if (who === 'ci' && by('w')) q.set('d', by('w').s === '오늘' ? 'today' : by('w').s === '이번 주말' ? 'we' : String((new Date(by('w').d + 'T00:00:00Z').getUTCDay() + 6) % 7));
  if (by('age')) q.set('age', by('age').v);
  const all = S.site + '/#all' + (String(q) ? '?' + q : '');
  const date = o => o.sd === o.ed ? md(o.sd) : o.sd && o.sd > K.T ? `${md(o.sd)}~${md(o.ed)}` : o.ed ? md(o.ed) + '까지' : '';
  const price = o => o.free ? '무료' : o.pm > 0 ? o.pm.toLocaleString('ko-KR') + '원부터' : /확인/.test(o.p || '') ? '' : cut(o.p, 14);

  /* 눌러도 빈 답이 나오지 않게, 결과가 있는 조건만 단추로 권한다 */
  const base = `${A}${words(C)}`.trim(), can = (label, s = label) => { const [x] = conds(who, s, K); return x && !by(x.k) && !name && L.some(x.f) && !L.every(x.f) ? [label, `${base} ${s}`] : null; };
  const narrow = who === 'ci' ? [can('이번 주말만', '이번 주말'), can('오늘 볼 것', '오늘'), can('무료만', '무료'), can('전시만', '전시'), can('공연만', '공연'), can('아이와')]
    : [can('이번 주말만', '이번 주말'), can('무료만', '무료'), can('0~4세', '영유아'), can('5~7세', '유치원생'), can('초등학생'), can('신청 받는 곳')];
  const zoom = a && (a.key === '서울' || a.key === '경기') ? [`📍 ${a.key} 어디?`, [a.key, words(C), '지역 고르기'].filter(Boolean).join(' ')] : [a ? '📍 다른 지역' : '📍 우리 동네만', `${name ? '' : words(C)} 지역 고르기`.trim()];
  const title = name ? `🔎 '${cut(name, 20)}'` : '🔎 ' + [place, ...C.map(c => c.s)].filter(Boolean).join(' · ');
  const count = n ? `${n * PER + 1}번째부터 보여 드릴게요 👉` : L.length > PER ? `짠! ${L.length}${S.unit}을 찾았어요 🎉\n먼저 ${PER}${S.unit}부터 볼까요? 옆으로 넘겨 보세요 👉` : `짠! ${L.length}${S.unit}을 찾았어요 🎉`;
  return reply([
    { simpleText: { text: [title, note, count].filter(Boolean).join('\n') } },
    cards(top.map(o => { const web = /^https?:/.test(o.u || ''); return { title: cut(o.n, 50), description: [`🗓 ${[date(o), price(o)].filter(Boolean).join(' · ')}`, `📍 ${cut((o.v || o.c).replace(/\s*\(.*/, '') || o.v, 24)}`].join('\n'), thumbnail: thumb(S.site, ph(o) ? ph(o).f : o.img), buttons: [link(web ? '예매·안내 보기' : '자세히 보기', web ? o.u : all)] }; })),
    ...(left && !name && !by('hot') ? [{ textCard: { description: `누리집에서 ${L.length}${S.unit}을 한눈에 볼 수도 있어요 👀`, buttons: [link('모두 보기', all)] } }] : []),
  ], [left && ['➕ 더 보기', `${base} 더 보기 ${n + 2}`], ...narrow, zoom, HOME]);
}

export default {
  async fetch(req) {
    const who = new URL(req.url).pathname.split('/')[1];
    if (!CONF[who]) return new Response('주소 끝에 /ci 또는 /su를 붙여 주세요.', { status: 404 });
    if (req.method !== 'POST') return new Response(CONF[who].name + ' 챗봇 서버가 켜져 있습니다.');
    let out;
    try {
      const b = await req.json().catch(() => ({}));
      const u = b.userRequest || {};
      out = await answer(who, String(u.utterance || ''), /웰컴/.test((u.block && u.block.name) || (b.intent && b.intent.name) || ''));
    } catch (e) {
      console.error(e);
      out = say(`앗, 지금은 목록을 불러오지 못했어요 😢 잠시 뒤에 다시 보내 주세요.\n누리집에서도 찾을 수 있어요.\n${CONF[who].site}`, [HOME]);
    }
    return Response.json(out);
  },
};
