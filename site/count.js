/* 방문 숫자 세기. 두 사이트가 같은 파일을 쓴다. 서버와 관리자 화면은 cultureindex 저장소 tools/count/.
   누구인지 알 수 있는 값(번호, IP, 이메일, 검색어)은 보내지 않는다. '이 화면이 한 번 열렸다' 같은 숫자만 보낸다.
   브라우저에는 마지막으로 온 날짜(ct_d)만 남고, 탭을 닫으면 사라지는 메모(ct)에 이번 방문에서 이미 센 화면을 적는다.
   주소 끝에 ?nocount=1을 붙여 열면 그 기기는 세지 않는다. ?nocount=0이면 다시 센다. */
(()=>{
const HOST={'cultureindex.co.kr':'ci','www.cultureindex.co.kr':'ci','smalluniverse.co.kr':'su','www.smalluniverse.co.kr':'su'},site=HOST[location.hostname];
if(!site)return;
const API='https://culture-count.formingbooth.workers.dev/c',$=s=>document.querySelector(s);
const box=(s,k,v)=>{try{if(v===undefined)return s.getItem(k);v===null?s.removeItem(k):s.setItem(k,v)}catch(_){return null}};
const nc=new URLSearchParams(location.search).get('nocount');
if(nc==='1'||nc==='0'){box(localStorage,'ct_no',nc==='1'?'1':null);const p=document.createElement('p');p.setAttribute('role','status');p.textContent=nc==='1'?'이제 이 기기의 방문은 세지 않습니다.':'이 기기의 방문을 다시 셉니다.';p.style.cssText='position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;margin:0;padding:16px 20px;background:#141414;color:#fff;font:700 16px/1.5 sans-serif;text-align:center';document.body?document.body.append(p):addEventListener('DOMContentLoaded',()=>document.body.append(p));setTimeout(()=>p.remove(),6000)}
if(box(localStorage,'ct_no')||navigator.webdriver)return;

/* 지금 보고 있는 화면의 이름표 */
const path=location.pathname.replace(/index\.html$/,'').replace(/\.html$/,''),main=path==='/';
if(/^\/(guide|mail)\//.test(path))return;
function screen(){
 if(!main){const m=/^\/news\/(No\..+)$/.exec(path);return m?'a:'+decodeURIComponent(m[1]):path==='/news/'?'news':path==='/about'?'about':'p:'+path.replace(/^\/pages\//,'').replace(/^\//,'')}
 const c=document.body.classList,q=new URLSearchParams(location.search),h=location.hash.slice(1).split('?')[0],pn=$('#pn');
 if(site==='ci'&&c.contains('pn')&&pn)return pn.classList.contains('art')?(q.get('a')?'a:'+(q.get('no')||'')+'-'+q.get('a'):null):pn.dataset.e?'e:'+pn.dataset.e:null;
 if(site==='su'&&c.contains('open')&&h.startsWith('e='))return 'e:'+decodeURIComponent(h.slice(2)).split('@')[0];
 return h==='find'?'all':['all','iss','grants','submit'].includes(h)&&$('#pg-'+h)?h:'home'}
const PARTS={ci:[['dk','#dk'],['cov','.cov'],['near','.fnd'],['pho','#pho'],['pick','#idx'],['fea','#fea'],['end','#endh'],['news','#news'],['mail','#mail'],['foot','footer']],
 su:[['dk','#dk'],['near','#top'],['plc','#plcs'],['pho','#phs'],['news','#news'],['pick','#picks'],['exh','#exs'],['app','#apply'],['mail','#mail'],['foot','footer']]}[site];

/* 이번 방문의 메모: s 이미 센 것, l 마지막 화면 */
let M;try{M=JSON.parse(box(sessionStorage,'ct'))}catch(_){}
const now=()=>Date.now();if(!M||!M.s||now()-M.t>18e5)M=null;
let Q=[];const add=(k,key,n,s)=>{const o=Q.find(x=>x[0]===k&&x[1]===key);if(o){o[2]+=n;o[3]+=s}else Q.push([k,key,n,s])};
const save=()=>{M.t=now();box(sessionStorage,'ct',JSON.stringify(M))};
const send=()=>{if(!Q.length)return;const b=JSON.stringify({s:site,e:Q.splice(0)});try{if(!(navigator.sendBeacon&&navigator.sendBeacon(API,b)))fetch(API,{method:'POST',body:b,keepalive:true}).catch(()=>{})}catch(_){}};
const once=(k,key)=>{const i=k+' '+key;if(M.s.includes(i))return 0;M.s.push(i);if(M.s.length>400)M.s.splice(0,100);return 1};

function start(){
 M={t:now(),s:[],l:''};
 let from='direct';const u=(new URLSearchParams(location.search).get('utm_source')||'').toLowerCase();
 if(/^[a-z0-9_.-]{1,30}$/.test(u))from=u;else try{const h=new URL(document.referrer).hostname.replace(/^(www|m|l|lm)\./,'');if(h)from=!HOST[h]?h:HOST[h]===site?'self':'sister'}catch(_){}
 /* 앱 안의 브라우저는 들어온 곳을 알려 주지 않는 일이 많아 어느 앱인지로 채운다. 앱 이름만 세고 브라우저 정보는 보내지 않는다 */
 if(from==='ig')from='instagram';
 if(from==='direct'){const a=[[/KAKAOTALK/i,'kakaotalk'],[/Instagram/,'instagram'],[/\bNAVER\(/,'naver'],[/FBA[NV]\//,'facebook']].find(x=>x[0].test(navigator.userAgent));if(a)from=a[1]}
 add('v',from,1,0);add('dev',matchMedia('(max-width:760px)').matches?'phone':'pc',1,0);
 const d=new Date(now()+324e5).toISOString().slice(0,10),was=box(localStorage,'ct_d');
 if(was!==d){add('u',was?'back':'new',1,0);box(localStorage,'ct_d',d)}
}

/* 화면을 보고 있는 동안만 시간을 잰다. 2분 넘게 아무 움직임이 없으면 멈춘다 */
let cur=null,act=now(),sec=0,psec={},vis=()=>document.visibilityState==='visible';
for(const e of['scroll','pointerdown','pointermove','keydown','touchstart'])addEventListener(e,()=>{act=now()},{passive:true,capture:true});
function flush(){if(cur&&sec){add('p',cur,0,sec);sec=0}for(const k in psec)add('s',k,0,psec[k]);psec={}}
function look(){
 if(!vis())return;const k=screen();if(!k||k===cur)return;
 if(!M||now()-M.t>18e5){flush();start()}
 flush();cur=k;act=now();
 add('p',k,once('p',k),0);
 if(M.l!==k){if(M.l)add('x',M.l,-1,0);add('x',k,1,0);M.l=k}
 save();clearTimeout(look.t);look.t=setTimeout(send,400)}
setInterval(()=>{
 if(!vis()||!cur)return;if(now()-act>12e4)return;sec++;
 if(cur==='home'){let on=null;for(const [k,s] of PARTS){const el=$(s);if(!el||!el.getClientRects().length)continue;if(el.getBoundingClientRect().top<innerHeight*.6){on=k;if(once('s',k))add('s',k,1,0)}else break}if(on)psec[on]=(psec[on]||0)+1}
 else if(cur.startsWith('a:')&&!M.s.includes('r '+cur)){const el=main?$('#pn .srcl')||$('#pn .shr')||$('#pn .aend'):$('article .box')||$('.box')||$('.next')||$('footer');if(el&&el.getClientRects().length&&el.getBoundingClientRect().top<innerHeight&&once('r',cur))add('r',cur,1,0)}
 if(sec%15===0)save()},1000);

addEventListener('visibilitychange',()=>{if(vis()){act=now();if(!M||now()-M.t>18e5)cur=null;look()}else if(M){flush();save();send()}});
addEventListener('pagehide',()=>{if(M){flush();save();send()}});
addEventListener('pageshow',e=>{if(e.persisted){try{M=JSON.parse(box(sessionStorage,'ct'))||M}catch(_){}cur=null;look()}});
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href]');if(!a||!M||!/^https?:$/.test(a.protocol)||a.hostname===location.hostname)return;
 add('o',a.hostname.replace(/^(www|m)\./,''),1,0);if(cur&&/^[ae]:/.test(cur))add('b',cur,1,0);send()},true);
document.addEventListener('submit',e=>{if(M&&e.target.closest&&e.target.closest('#mail')&&e.target.checkValidity()&&once('g','mail')){add('g','mail',1,0);save();send()}},true);

const go=()=>{const later=()=>setTimeout(look,80);addEventListener('hashchange',later);addEventListener('popstate',later);
 if(main){const ob=new MutationObserver(later);ob.observe(document.body,{attributes:true,attributeFilter:['class']});const pn=$('#pn');if(pn)ob.observe(pn,{attributes:true,attributeFilter:['class','data-e','aria-label']})}
 look()};
document.readyState==='loading'?addEventListener('DOMContentLoaded',go):go();
})();
