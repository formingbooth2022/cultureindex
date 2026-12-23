/* 동네 이름 찾기: '창신동'을 치면 그 동네가 든 권역(서울 강북권)을 돌려준다.
   두 사이트가 같은 파일을 쓴다. 이름표는 data/dong.json(tools/gen_dong.py로 만든다). */
const Dong=(()=>{let T=null,wait=null;
const load=()=>wait||(wait=fetch('data/dong.json').then(r=>r.ok?r.json():{}).catch(()=>({})).then(j=>{T=Object.entries(j).map(([k,v])=>[k,new Set(v.split(' '))])}));
/* 시군구 이름을 사이트의 지역 조건으로 바꾼다 */
const area=k=>{const [r,...g]=k.split(' ');if(r==='서울'){const z=meZone(g[0],'');return z?'서울:'+z:'서울'}if(r==='경기'&&g[0]){const c=g[0].replace(/[시군]$/,'');return '경기:'+c}return r};
const areaName=a=>meRegLabel(a);
/* 같은 시군구면 2, 같은 권역이면 1, 아니면 0. 서울과 경기 말고는 시도 전체를 권역으로 본다 */
const near=(k,e)=>{const [r,...g]=k.split(' '),er=meFix(e.r);if(er!==r)return 0;const t=(e.c||'')+' '+(e.v||'');
 if(r==='서울'){const u=g[0].length>2?g[0].replace(/구$/,''):g[0];return meGu(e.c,e.v)===u?2:meRegOk(area(k),er,e.c,e.v)?1:0}
 const s=g[0]?(g[0].length>2?g[0].replace(/[시군구]$/,''):g[0]):'';if(s&&t.includes(s))return 2;return r==='경기'?0:1};
/* 말을 나눠 동네 이름을 찾는다. exact: '동'까지 제대로 적었을 때만 */
function find(q,reg,loose){if(!T)return null;const W=q.trim().split(/\s+/).filter(Boolean);if(!W.length)return null;
 for(let i=W.length-1;i>=0;i--){const w=W[i],b=w.replace(/제?\d+(동)$/,'$1').replace(/본동$/,'동');
  const names=[w,b];if(loose&&b.length>1)names.push(b+'동',b+'읍',b+'면');
  if(!loose&&!/(동|읍|면|로)$/.test(b)&&!/[가-힣]{1,}[시군구]$/.test(w)&&!T.some(([,s])=>s.has(w)))continue;
  let H=T.filter(([,s])=>names.some(n=>s.has(n))).map(x=>x[0]),name=names.find(n=>T.some(([,s])=>s.has(n))),sgg=false;
  /* '종로구', '수원', '해운대'처럼 시군구를 적은 경우 */
  if(!H.length){H=T.map(x=>x[0]).filter(k=>k.split(' ').slice(1).some(p=>p===w||(w.length>1&&p.length>2&&p.replace(/[시군구]$/,'')===w)));name=w;sgg=H.length>0}
  if(!H.length)continue;
  const rest=W.filter((_,j)=>j!==i),isP=x=>H.some(k=>k.includes(x)),pre=rest.filter(isP),free=rest.filter(x=>!isP(x));
  if(pre.length)H=H.filter(k=>pre.every(x=>k.includes(x)));if(!H.length)continue;
  /* 같은 이름이 여러 곳이면 고른 지역, 서울, 경기 차례로 하나를 앞세우고 나머지는 단추로 보인다 */
  const pr=k=>reg&&reg.split(':')[0]===k.split(' ')[0]?(area(k)===reg?0:1):k.startsWith('서울')?2:k.startsWith('경기')?3:4;
  H=H.map((k,j)=>[pr(k),j,k]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);
  return {name,sgg,key:H[0],area:area(H[0]),label:areaName(area(H[0])),free,others:H.slice(1).filter(k=>area(k)!==area(H[0])).slice(0,4),near:e=>near(H[0],e),up:H[0].split(' ')[0]}}
 return null}
const josa=w=>{const c=w.charCodeAt(w.length-1)-0xAC00;return w+(c>=0&&c%28?'은':'는')};
/* base: 검색어와 지역을 뺀 나머지 조건을 통과한 목록. txt(e): 소문자 글감, inReg(e): 고른 지역인지
   돌려주는 값: L 결과, rank(e) 클수록 앞, label 제목에 쓸 지역, note 안내 문장, others 이름이 같은 다른 동네 */
function search(base,q,reg,txt,inReg){const W=q.toLowerCase().split(/\s+/).filter(Boolean),has=(e,ws)=>{const t=txt(e);return ws.every(w=>t.includes(w))};
 let p=find(q,reg,false);
 if(!p){const A=base.filter(e=>has(e,W)),L=A.filter(inReg);if(L.length){const x=L.length<10&&find(q,reg,true);return {L,wide:A.length>L.length?A.length:0,hint:x&&!x.sgg?x.key+' '+x.name:''}}if(A.length&&reg)return {L:A,label:'전국',note:`${meRegLabel(reg)}에는 ‘${q}’ 검색 결과가 없어 전국에서 찾았습니다.`};p=find(q,reg,true);if(!p)return {L:[]}}
 const F=p.free.length?base.filter(e=>has(e,p.free.map(x=>x.toLowerCase()))):base,rank=e=>{const n=p.near(e);return n&&txt(e).includes(p.name.toLowerCase())?3:n};
 let L=F.filter(rank),label=p.label,far=false;
 /* '종로구'처럼 시군구까지만 적으면 그 안의 것만 보이고, 없을 때만 권역으로 넓힌다 */
 if(p.sgg){const M=L.filter(e=>rank(e)>1);if(M.length)return {L:M,rank,label:p.key.split(' ').slice(0,2).join(' '),others:p.others}}if(!L.length&&p.area!==p.up){L=F.filter(e=>meFix(e.r)===p.up);label=p.up;far=L.length>0}
 const g=p.key.split(' ').slice(1).join(' '),own=g.split(' ').some(x=>x.startsWith(p.name)),n2=L.some(e=>rank(e)>1);
 const note=(own?'':`${josa(p.name)} ${p.key}에 있습니다. `)+(far?`${p.label}에는 맞는 곳이 없어 ${p.up} 전체를 보여 드립니다.`:L.length?`${n2&&g?`${g.split(' ').pop()}부터 `:''}${label}에서 갈 수 있는 곳을 보여 드립니다.`:`지금 ${label}에는 조건에 맞는 곳이 없습니다.`);
 return {L,rank,label,note,others:p.others.map(k=>p.sgg?k:k+' '+p.name)}}
return {load,find,search,get ready(){return !!T}}})();
