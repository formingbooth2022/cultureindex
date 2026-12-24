// 행사 설명처럼 '-다'로 끝나는 글을 화면에 보일 때 '-ㅂ니다'로 바꾼다. 따옴표 안의 말과 기사 본문은 건드리지 않는다.
// 두 사이트(polite.js)와 메일 코드(tools/mail_*_full.gs의 polite)가 같은 규칙을 쓴다. 고치면 함께 고칠 것.
function polite(s){
 var ADJ=/(다르|크|바쁘|하|쁘|프|빠르|이르|흐르|느리|비싸|싸|아니|시|되)$/,NI=/(놀이|어린이|아이|나들이|차이|사이|종이|높이|길이|이야기|먹이|맞이)$/;
 function end(w){
  var c=w.charCodeAt(w.length-1)-44032,j=c%28,h=w.slice(0,-1);
  if(c<0||c>11171)return w+'입니다';
  if(/아니$/.test(w))return h+'닙니다';
  if(/(니|마|보|바)$/.test(w))return w+'다';
  if(/(확인|문의)한$/.test(w))return h+'해 주세요';
  if(/챙긴$/.test(w))return h+'겨 주세요';
  if(j==4)return /[는]$/.test(w)&&w.length>1?h+'습니다':h+String.fromCharCode(44032+c+13)+'니다';
  if(j==8)return h+String.fromCharCode(44032+c+9)+'니다';
  if(j)return w+'습니다';
  if(NI.test(w))return w+'입니다';
  if(/이$/.test(w))return h+'입니다';
  if(ADJ.test(w)&&!/(행사|역사|전시|다시|동시|도시)$/.test(w))return h+String.fromCharCode(44032+c+17)+'니다';
  return w+'입니다';
 }
 return String(s==null?'':s).split(/("[^"]*"|“[^”]*”|‘[^’]*’|'[^']*'|〈[^〉]*〉|《[^》]*》|<[^>]*>)/).map(function(x,i){
  return i%2?x:x.replace(/^(이)?다(?=[.!](?:\s|$)|$)/,i?'입니다':'$&').replace(/([가-힣A-Za-z0-9%㎡]+)다(?=[.!](?:\s|$)|$)/g,function(_,w){return end(w)}).replace(/누리집이(?=\s)/g,'홈페이지가').replace(/누리집은/g,'홈페이지는').replace(/누리집을/g,'홈페이지를').replace(/누리집으로/g,'홈페이지로').replace(/누리집/g,'홈페이지');
 }).join('');
}
// 확인을 못 했다는 말은 독자에게 내보이지 않는다. 자료에 남아 있어도 여기서 지운다(tools/doubt.py가 먼저 막는다).
function askOf(s){
 return String(s==null?'':s).split(' · ').map(function(x){return /확인 필요|미확인|(공지|안내|화면|예매처)(에서)? 확인$|미정$/.test(x)?'':x}).filter(Boolean).join(' · ').replace(/누리집/g,'홈페이지');
}
// 자료를 읽을 때 한 번 더 거른다. 점검을 빠뜨리고 올린 자료에 이런 말이 있어도 화면에는 나오지 않는다. 아래 식은 tools/doubt.py의 DOUBT와 같아야 하고, doubt.py가 같은지 검사한다.
var DOUBT=/확인 필요|확인이 필요|확인되지 않|확인하지 못|확인할 수 없|확인이 안 |미확인|못 찾|찾지 못했|알 수 없|알려지지 않았|나와 있지 않|나오지 않았|올라 있지 않|적혀 있지 않|공개되지 않았|정해지지 않|미공개|미정(?![가-힣])|예매처 기준|KOPIS(는|에는|엔) |전산망에는|보도 기준|보도를 따랐|(보도|안내 글|누리집|홈페이지)에서 확인했|보도자료에 없|안내가 달라|로 적은 안내|집계 코드|잔여석|(공지|안내|안내문|화면|예매처|포털|통합예약|요금|가격|시간) 확인(?![가-힣])|(화면|도서관|진흥원|예약|안내)에서? 확인$|한 번 더 확인한다|(안내|공지|화면|누리집|홈페이지|예매처)에서 확인(한다|해야|할 수 있다)|언론 보도를 따/;
function noDoubt(s){
 if(typeof s!='string'||!DOUBT.test(s))return s;
 return s.split(/((?:[.!?](?=\s)|<br>)\s*|\s[|·]\s)/).reduce(function(o,x,i,L){return i%2||DOUBT.test(x)?o:o+x+(L[i+1]||'')},'').replace(/\s[|·]\s$/,'').trim();
}
function clearDoubt(d){
 (d.ev||[]).concat(d.xev||[]).forEach(function(e){['a','p','apply','memo','x','b','h','why','sd','ed','tm'].forEach(function(k){if(e[k])e[k]=noDoubt(e[k])});if(Array.isArray(e.t))e.t=e.t.filter(function(t){return !DOUBT.test(t)})});
 (d.rows||[]).forEach(function(r){[4,5,8,9,11].forEach(function(i){if(r[i])r[i]=noDoubt(r[i])});if(Array.isArray(r[13]))r[13]=r[13].map(function(t){return DOUBT.test(t)?'·':t})});
 (d.art||[]).forEach(function(a){a.d=noDoubt(a.d);['b','info'].forEach(function(k){if(a[k])a[k]=a[k].map(noDoubt).filter(Boolean)})});
 return d;
}
if(typeof window!='undefined'&&window.fetch)(function(f){window.fetch=function(u){return f.apply(this,arguments).then(function(r){
 if(/(^|\/)data\/(all_)?No\.\d+\.json/.test(typeof u=='string'?u:'')){var j=r.json.bind(r);r.json=function(){return j().then(clearDoubt)}}
 return r})}})(window.fetch);
