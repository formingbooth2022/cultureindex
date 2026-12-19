import fs from 'fs';
globalThis.fetch = async (u) => { const p = process.cwd() + '/site' + new URL(u).pathname; return { json: async () => JSON.parse(fs.readFileSync(p, 'utf8')) }; };
const W = (await import(process.cwd() + '/tools/kakao/worker.js')).default;
for (const t of ['안녕', '서울 강북', '경기 고양 연극', '부산 전시', '아이와 함께 서울 강동', '마포구 음악']) {
  const r = await W.fetch({ method: 'POST', json: async () => ({ userRequest: { utterance: t } }) });
  const j = JSON.parse(await r.text()); const o = j.template.outputs;
  console.log('##', t, '→', o[0].simpleText ? o[0].simpleText.text.slice(0, 70) : '', o[1] && o[1].carousel ? o[1].carousel.items.slice(0,2).map(c => c.title + ' / ' + c.description + (c.thumbnail?' [img]':'')).join(' | ') : '');
}
