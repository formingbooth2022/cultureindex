/* 저장소 맨 위에서 node tools/kakao/test.mjs [작은 우주 저장소 폴더]
   누리집 대신 저장소 파일을 읽어 답을 만들고, 카카오 응답 규격(글자 수, 개수)을 확인한다. */
import fs from 'fs';
import path from 'path';
import assert from 'assert/strict';
const root = process.cwd(), su = process.argv[2] || path.join(root, '../smalluniverse');
const has = { ci: true, su: fs.existsSync(path.join(su, 'data/issues.json')) };
globalThis.fetch = async u => {
  const x = new URL(u), p = path.join(x.host.startsWith('smalluniverse') ? su : path.join(root, 'site'), x.pathname);
  return fs.existsSync(p) ? new Response(fs.readFileSync(p)) : new Response('', { status: 404 });
};
const W = (await import('./worker.js')).default;
const ask = async (who, t) => (await W.fetch(new Request(`https://x.workers.dev/${who}`, { method: 'POST', body: JSON.stringify({ userRequest: { utterance: t } }) }))).json();
const web = u => assert.match(u, /^https?:/);
function button(b, max) { assert(b.label.length <= max, b.label); if (b.action === 'webLink') web(b.webLinkUrl); else assert(b.action === 'message' && b.messageText); }
function check(j) {
  const { outputs, quickReplies } = j.template;
  assert(outputs.length >= 1 && outputs.length <= 3); assert(quickReplies.length >= 1 && quickReplies.length <= 10);
  quickReplies.forEach(b => { button(b, 16); assert(!/undefined|  /.test(b.messageText), b.messageText); });
  for (const o of outputs) {
    if (o.simpleText) assert(o.simpleText.text.length <= 400 && !/undefined|NaN/.test(o.simpleText.text), o.simpleText.text);
    if (o.listCard) { assert(o.listCard.header.title); assert(o.listCard.items.length <= 5); o.listCard.items.forEach(x => assert(x.title.length <= 20 && x.messageText)); (o.listCard.buttons || []).forEach(b => button(b, 8)); assert((o.listCard.buttons || []).length <= 2); }
    if (o.textCard) { assert((o.textCard.title || '').length <= 50 && ((o.textCard.title || '') + o.textCard.description).length <= 400); o.textCard.buttons.forEach(b => button(b, 14)); }
    if (o.carousel) assert(o.carousel.items.length >= 2 && o.carousel.items.length <= 10);
    for (const c of o.carousel ? o.carousel.items : [o.basicCard].filter(Boolean)) {
      assert(c.title && c.title.length <= 50); assert(c.description.length <= 76 && c.description.split('\n').length <= 2, c.description);
      assert.match(c.thumbnail.imageUrl, /^https:/); assert.equal(c.buttons.length, 1); button(c.buttons[0], 14);
    }
  }
}
const Q = {
  ci: ['안녕하세요', '요즘 화제작', '지역 고르기', '서울 지역 고르기', '서울 강북', '창신동', '종로구 전시', '고양 이번 주말 연극', '부산 무료', '광주 공연', '해운대', '오늘 전시', '아이와 함께 서울 강동', '제주 무용 오늘 무료', '이번 주 마지막', '서도호', '예술의전당', 'ㅁㄴㅇㄹ', '새 소식', '자주 묻는 질문', '컬처 인덱스는 뭔가요?', '무료는 뭐가 있나요?', '예매는 어떻게 하나요?', '상담원'],
  su: ['안녕하세요', '아이 나이로 찾기', '창신동 5세', '화성 주말', '용인', '서울 신청 받는 곳', '겨울 놀이터', '경기 눈썰매장', '백화점', '30개월 공연', '부산 초등', '세종 도서관', '새 소식', '작은 우주는 뭔가요?', '몇 살부터 갈 수 있나요?', '추천해 주세요'],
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
    for (const t of step) { if (n++ >= 600) break; const j = await ask(who, t); check(j); const x = JSON.stringify(j.template.outputs); if (/딱 맞는 곳은 없어요|아직 찾지 못했어요/.test(x)) empty.push(t); if (/못 알아들었어요|불러오지 못했어요/.test(x)) lost.push(t); for (const m of moves(j)) if (!seen.has(m)) { seen.add(m); next.push(m); } }
    step = next;
  }
  console.log(`\n[${who}] 단추 ${Math.min(n, 600)}개를 따라가 봄. 결과 없음 ${empty.length}개, 못 알아들음 ${lost.length}개`, empty.slice(0, 12), lost.slice(0, 12));
  assert.equal(lost.length, 0);
}
console.log('규격 확인을 모두 통과했습니다.');
