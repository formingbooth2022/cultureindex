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
function check(j) {
  const { outputs, quickReplies } = j.template;
  assert(outputs.length >= 1 && outputs.length <= 3); assert(quickReplies.length <= 10);
  for (const o of outputs) {
    if (o.simpleText) assert(o.simpleText.text.length <= 500);
    if (o.carousel) assert(o.carousel.items.length >= 2 && o.carousel.items.length <= 10);
    for (const c of o.carousel ? o.carousel.items : [o.basicCard, o.textCard].filter(Boolean)) {
      assert(c.title && c.title.length <= 50); assert(c.description.length <= 230);
      if (!o.textCard) assert.match(c.thumbnail.imageUrl, /^https:/);
      assert(c.buttons.length <= 2); c.buttons.forEach(b => { assert(b.label.length <= 8, b.label); assert.match(b.webLinkUrl, /^https?:/); });
    }
  }
}
const Q = {
  ci: ['안녕하세요', '서울 강북', '창신동', '종로구 전시', '고양 이번 주말 연극', '부산 무료', '광주 공연', '해운대', '오늘 전시', '아이와 함께 서울 강동', '제주 무용 오늘', '이번 주 마지막', '소식'],
  su: ['안녕하세요', '창신동 5세', '화성 주말', '용인', '서울 신청 받는 곳', '경기 눈썰매장', '백화점', '30개월 공연', '부산 초등', '세종 도서관', '소식'],
};
for (const who of ['ci', 'su']) if (has[who]) for (const t of Q[who]) {
  const j = await ask(who, t); check(j);
  const o = j.template.outputs, I = o[1] ? (o[1].carousel ? o[1].carousel.items : [o[1].basicCard]) : [];
  console.log(`[${who}] ${t} → ${o[0].simpleText.text.replace(/\n/g, ' ').slice(0, 110)}`);
  I.slice(0, 3).forEach(c => console.log('     ', c.title, '/', c.description));
  if (o[2]) console.log('     ', decodeURIComponent(o[2].textCard.buttons[0].webLinkUrl));
}
console.log('규격 확인을 모두 통과했습니다.');
