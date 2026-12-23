/* 글 화면(기사, 정책, 소개)의 나가는 길: 화면 위에 늘 붙어 있는 '← 목록'과 '닫기' 줄. 두 사이트가 같은 파일을 쓴다.
   닫기는 읽기 시작한 화면으로 돌아간다. 기사에서 기사로 여러 번 넘어갔어도 한 번에 나간다. */
(()=>{const head=document.querySelector('header.top')||document.querySelector('header');if(!head||document.querySelector('.exb'))return;
const art=/\/news\/No\./.test(location.pathname),ref=(()=>{try{const u=new URL(document.referrer);return u.host===location.host?u.pathname:''}catch(_){return ''}})();
/* d: 닫을 때 몇 걸음 돌아갈지. 밖에서 바로 들어왔으면 0 */
let d=history.state&&history.state.d;if(d==null){let p=0;try{p=+sessionStorage.getItem('exd')||0}catch(_){}d=!ref?0:art&&/\/news\/No\./.test(ref)?(p?p+1:0):1;try{history.replaceState({...history.state,d},'')}catch(_){}}
const keep=()=>{try{sessionStorage.setItem('exd',d)}catch(_){}};keep();addEventListener('pageshow',keep);
const up=art?'/news/index.html':'/index.html',bar=document.createElement('div'),h=document.querySelector('h1');bar.className='exb';
bar.innerHTML=`<a class="exl" href="${up}">← ${art?'기사 목록':'메인으로'}</a><b></b><a class="exc" href="${up}">닫기 <span aria-hidden="true">✕</span></a>`;bar.children[1].textContent=h?h.textContent:'';
const css=document.createElement('style');css.textContent='header.top{position:static!important}.exb{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:14px;padding:8px clamp(16px,3vw,44px);background:var(--bg,#fff);border-bottom:1px solid #0003;font-size:16px;line-height:1.2}.exb a{flex:none;display:inline-flex;align-items:center;gap:6px;min-height:46px;text-decoration:none;font-weight:800;color:#141414;white-space:nowrap}.exb b{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:15px;text-align:center;opacity:0;transition:opacity .2s}.exb.on b{opacity:1}.exb .exc{background:#141414;color:#fff;padding:0 20px;border-radius:var(--exr,0)}.exb .exc:hover{background:var(--exh,#1d3df2)}@media(max-width:600px){.exb b{display:none}.exb{justify-content:space-between}}@media print{.exb{display:none}}';
document.head.append(css);head.after(bar);
bar.querySelector('.exc').onclick=ev=>{if(d>0&&history.length>d){ev.preventDefault();history.go(-d)}};
addEventListener('keydown',ev=>{if(ev.key==='Escape')bar.querySelector('.exc').click()});
if(h&&'IntersectionObserver'in window)new IntersectionObserver(([x])=>bar.classList.toggle('on',!x.isIntersecting&&x.boundingClientRect.top<0)).observe(h)})();
