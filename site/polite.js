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
// '확인 필요'처럼 담당자 메모로 읽히는 값을 안내 문장으로 바꾼다.
function askOf(s){
 return String(s==null?'':s).replace(/^확인 필요$/,'공식 안내에서 확인해 주세요').replace(/^확인 필요\((.+)\)$/,'$1. 자세한 내용은 공식 안내에서 확인해 주세요')
  .replace(/([가-힣]+?)(은|는)? 확인 필요/g,function(_,w){return w+((w.charCodeAt(w.length-1)-44032)%28?'은':'는')+' 공식 안내에서 확인해 주세요'}).replace(/누리집/g,'홈페이지');
}
