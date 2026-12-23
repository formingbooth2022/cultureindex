/* worker.js에 dash.html을 넣어 Cloudflare에 붙여 넣을 deploy.js를 만든다: node tools/count/build.mjs */
import { readFileSync, writeFileSync } from 'node:fs';
const d = new URL('.', import.meta.url), r = f => readFileSync(new URL(f, d), 'utf8');
writeFileSync(new URL('deploy.js', d), r('worker.js').replace("'__DASH__'", () => JSON.stringify(r('dash.html'))));
