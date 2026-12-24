/* 저장소 맨 위에서 node tools/kakao/test.mjs [작은 우주 저장소 폴더]
   누리집 대신 저장소 파일을 읽어 답을 만들고, 카카오 응답 규격(글자 수, 개수)을 확인한다. */
import fs from 'fs';
import path from 'path';
import assert from 'assert/strict';
import { DatabaseSync } from 'node:sqlite';
const root = process.cwd(), su = process.argv[2] || path.join(root, '../smalluniverse');
const has = { ci: true, su: fs.existsSync(path.join(su, 'data/issues.json')) };
globalThis.fetch = async u => {
  const x = new URL(u), p = path.join(x.host.startsWith('smalluniverse') ? su : path.join(root, 'site'), x.pathname);
  return fs.existsSync(p) ? new Response(fs.readFileSync(p)) : new Response('', { status: 404 });
};
const W = (await import('./worker.js')).default;
/* D1 흉내: 같은 SQL을 메모리 안 SQLite에서 돌린다 */
const sql = new DatabaseSync(':memory:');
const stmt = (q, v = []) => ({ bind: (...a) => stmt(q, a), run: async () => { sql.prepare(q).run(...v); }, first: async () => sql.prepare(q).get(...v) || null });
const env = { DB: { prepare: q => stmt(q) } };
/* id를 주면 그 사람으로, 안 주면 DB 없이 묻는다 */
const ask = async (who, t, id, block) => (await W.fetch(new Request(`https://x.workers.dev/${who}`, { method: 'POST', body: JSON.stringify({ userRequest: { utterance: t, user: { id }, block: { name: block } } }) }), id ? env : undefined)).json();
const local = u => { const x = new URL(u); assert(fs.existsSync(path.join(x.host.startsWith('smalluniverse') ? su : path.join(root, 'site'), decodeURIComponent(x.pathname))), '그림 없음: ' + u); };
const web = u => assert.match(u, /^https?:/);
function button(b, max) { assert(b.label.length <= max, b.label); if (b.action === 'webLink') web(b.webLinkUrl); else assert(b.action === 'message' && b.messageText); }
function check(j) {
  const { outputs, quickReplies } = j.template;
  assert(outputs.length >= 1 && outputs.length <= 3); assert(quickReplies.length >= 1 && quickReplies.length <= 10);
  quickReplies.forEach(b => { button(b, 16); assert(!/undefined|  /.test(b.messageText), b.messageText); });
  for (const o of outputs) {
    if (o.simpleText) assert(o.simpleText.text.length <= 500 && !/undefined|NaN/.test(o.simpleText.text), o.simpleText.text);
    if (o.listCard) { assert(o.listCard.header.title); assert(o.listCard.items.length <= 5); o.listCard.items.forEach(x => { assert(x.title.length <= 20 && x.messageText); if (x.imageUrl) local(x.imageUrl); }); (o.listCard.buttons || []).forEach(b => button(b, 8)); assert((o.listCard.buttons || []).length <= 2); }
    if (o.textCard) { assert((o.textCard.title || '').length <= 50 && ((o.textCard.title || '') + o.textCard.description).length <= 400); o.textCard.buttons.forEach(b => button(b, 14)); }
    if (o.carousel) assert(o.carousel.items.length >= 2 && o.carousel.items.length <= 10);
    /* 카드 하나는 설명 230자와 단추 3개, 옆으로 넘기는 묶음은 두 줄과 단추 1개까지 쓴다. 그림 비율은 묶음 안에서 같아야 한다. */
    const list = o.carousel ? o.carousel.items : [o.basicCard].filter(Boolean);
    assert(new Set(list.map(c => !!c.thumbnail.fixedRatio)).size <= 1);
    for (const c of list) {
      const one = !o.carousel && !c.thumbnail.fixedRatio;
      assert(c.title && c.title.length <= 50); assert(one ? c.description.length <= 230 : c.description.length <= 76 && c.description.split('\n').length <= 2, c.description);
      assert.match(c.thumbnail.imageUrl, /^https:/); assert(c.buttons.length >= 1 && c.buttons.length <= (one ? 3 : 1)); c.buttons.forEach(b => button(b, 14));
      if (/\/(chat|photos)\//.test(c.thumbnail.imageUrl)) local(c.thumbnail.imageUrl);
      for (const b of c.buttons) if (b.webLinkUrl) { const h = new URL(b.webLinkUrl).hostname; assert(/\.(go|or)\.kr$/.test(h) || !/news|ilbo|sedaily|heraldcorp|viva100/.test(h), '기사 링크: ' + h); }
    }
  }
}
const Q = {
  ci: ['안녕하세요', '요즘 화제작', '지역 고르기', '서울 지역 고르기', '서울 강북', '홍대', '창신동', '종로구 전시', '고양 이번 주말 연극', '부산 무료', '광주 공연', '해운대', '오늘 전시', '아이와 함께 서울 강동', '제주 무용 오늘 무료', '이번 주 마지막', '서도호', '예술의전당', 'ㅁㄴㅇㄹ', '새 소식', '자주 묻는 질문', '컬처 인덱스는 뭔가요?', '무료는 뭐가 있나요?', '예매는 어떻게 하나요?', '상담원'],
  su: ['안녕하세요', '아이 나이로 찾기', '잠실 5세', '화성 주말', '용인', '서울 신청 받는 곳', '겨울 놀이터', '경기 눈썰매장', '백화점', '30개월 공연', '부산 초등', '세종 도서관', '새 소식', '작은 우주는 뭔가요?', '몇 살부터 갈 수 있나요?', '추천해 주세요'],
};
for (const who of ['ci', 'su']) if (has[who]) for (const t of Q[who]) {
  const j = await ask(who, t); check(j);
  const o = j.template.outputs, I = (o[1] && (o[1].carousel ? o[1].carousel.items : o[1].basicCard && [o[1].basicCard])) || [];
  console.log(`\n[${who}] ${t}\n  ${(o[0].simpleText ? o[0].simpleText.text : JSON.stringify(o[0]).slice(0, 160)).replace(/\n/g, '\n  ')}`);
  I.slice(0, 3).forEach(c => console.log('   -', c.title, '|', c.description.replace('\n', ' | ')));
  console.log('   >', j.template.quickReplies.map(b => b.label).join(' / '));
}
/* 단추를 따라가며 막다른 답이 없는지 본다: 첫 화면에서 네 번 누를 때까지 닿는 말 가운데 서로 다른 것 600개 */
const moves = j => [...j.template.quickReplies, ...j.template.outputs.flatMap(o => o.listCard ? [...o.listCard.items, ...(o.listCard.buttons || [])] : [])].map(b => b.messageText).filter(Boolean);
for (const who of ['ci', 'su']) if (has[who]) {
  const seen = new Set(['처음으로']); let step = ['처음으로'], n = 0; const empty = [], lost = [];
  for (let d = 0; d < 5 && n < 600; d++) {
    const next = [];
    for (const t of step) { if (n++ >= 600) break; const j = await ask(who, t); check(j); const x = JSON.stringify(j.template.outputs); if (/아직 못 찾았어요/.test(x)) empty.push(t); if (/이해하지 못해요|불러오지 못했어요/.test(x)) lost.push(t); for (const m of moves(j)) if (!seen.has(m)) { seen.add(m); next.push(m); } }
    step = next;
  }
  console.log(`\n[${who}] 단추 ${Math.min(n, 600)}개를 따라가 봄. 결과 없음 ${empty.length}개, 못 알아들음 ${lost.length}개`, empty.slice(0, 12), lost.slice(0, 12));
  assert.equal(lost.length, 0);
}
/* 맞춤 대화: 차례대로 답하면 이름을 부르며 추천까지 이어지는지 본다 */
const T = j => j.template.outputs.map(o => (o.simpleText && o.simpleText.text) || (o.textCard && [o.textCard.title, o.textCard.description].filter(Boolean).join('\n')) || (o.listCard && '[메뉴 목록]') || (o.basicCard && !o.basicCard.thumbnail.fixedRatio && `[그림] ${o.basicCard.title}\n${o.basicCard.description}`) || `[카드] ${(o.carousel ? o.carousel.items : [o.basicCard]).map(c => c.title).join(' / ')}`).join('\n');
const talk = async (who, id, L) => { let j; for (const [t, re] of L) { j = await ask(who, t, id); check(j); const x = T(j); console.log(`\n[${who} ${id}] 나: ${t}\n  ${x.replace(/\n/g, '\n  ')}\n   > ${j.template.quickReplies.map(b => b.label).join(' / ')}`); assert.match(x, re, t); } return j; };
await talk('ci', 'a', [['안녕', /어떻게 불러/], ['내 이름은 민지야', /민지님, 반가워요[^]*어디에 사세요/], ['홍대', /홍대 근처로[^]*좋아하세요/], ['전시랑 뮤지컬', /다 됐어요, 민지님[^]*(홍대 근처|서울)에서 볼 수 있는 전시와 연극·뮤지컬/], ['맞춤 추천 더 보기 2', /번째예요/], ['안녕하세요', /민지님/], ['이번 주말 무료', /홍대/], ['전국 이번 주말 무료', /무료/], ['요즘 화제작', /화제작/], ['서도호', /서도호/], ['부산 전시', /민지님[^]*|부산/], ['메뉴', /민지님/], ['내 정보', /민지님 정보예요[^]*홍대/], ['사는 곳 바꾸기', /어디에 사세요/], ['잠실', /잠실 근처로[^]*(잠실 근처|서울)/], ['닉네임 바꾸기', /새 닉네임/], ['별님', /별님이라고/], ['내 정보 지우기', /지웠어요/], ['안녕', /어떻게 불러/]]);
await talk('ci', 'b', [['강남 전시', /강남/], ['ㅁㄴㅇㄹ', /어떻게 불러/], ['요즘 화제작', /화제작/], ['맞춤 설정', /어떻게 불러/], ['별명 지어 주세요', /님, 반가워요/], ['지역 고르기', /어디로/], ['경기 지역 고르기', /경기 어디로/], ['경기 수원', /수원 근처로/], ['다 좋아요', /다 됐어요/], ['처음으로', /수원/]]);
await talk('ci', 'c', [['안녕', /어떻게 불러/], ['그냥 둘러볼게요', /둘러보세요/], ['안녕', /안녕하세요/], ['예매는 어떻게 하나요?', /예매처/]]);
await talk('ci', 'd', [['안녕', /어떻게 불러/], ['이거 누가 만든 거예요?', /12자 안으로/], ['건너뛰기', /바로 시작/], ['건너뛰기', /전국에서/], ['다 좋아요', /다 됐어요/], ['이번 주말', /주말/]]);
await talk('su', 'a', [['안녕', /어떻게 불러/], ['서준맘', /서준맘님, 반가워요/], ['잠실', /몇 살/], ['5세', /5세에 맞춰[^]*좋아하세요/], ['체험이랑 공연', /서준맘님[^]*(잠실 근처|서울)에서 5세 아이와 갈 수 있는/], ['이번 주말', /5세/], ['모든 나이 이번 주말', /이번 주말/], ['겨울 놀이터', /겨울 놀이터/], ['아이 나이 바꾸기', /몇 살/], ['초등학생', /초등학생/], ['내 정보', /초등학생/]]);
assert.equal(sql.prepare('SELECT count(*) n FROM friend').get().n, 5);
for (const x of ['홍대', '용산', '강남', '잠실', '성수', '대학로', '여의도', '광화문', '이태원', '압구정', '신촌', '건대', '명동', '합정', '강남역', '홍대입구']) { const j = await ask('ci', x + ' 전시'); check(j); assert.match(T(j), new RegExp(x.replace(/(입구|역)$/, '')), x + T(j)); }
/* 정보를 알려 준 사람도 단추만 눌러 막히지 않는지 본다 */
for (const [who, id] of [['ci', 'b'], ['su', 'a']]) {
  const seen = new Set(['맞춤 추천', '메뉴']); let step = [...seen], n = 0; const bad = [];
  for (let d = 0; d < 4 && n < 300; d++) { const next = []; for (const t of step) { if (n++ >= 300) break; const j = await ask(who, t, id); check(j); if (/아직 못 찾았어요|이해하지 못해요|불러오지 못했어요/.test(T(j))) bad.push(t); for (const m of moves(j)) if (!seen.has(m) && !/바꾸기|지우기|맞춤 설정/.test(m)) { seen.add(m); next.push(m); } } step = next; }
  console.log(`[${who}] 맞춤 대화 단추 ${n}개, 막힌 답 ${bad.length}개`, bad.slice(0, 8)); assert.equal(bad.filter(t => !/처음으로/.test(t)).length, 0);
}
console.log('규격 확인을 모두 통과했습니다.');
