import sys,os,html,subprocess,glob
sys.path.insert(0,'/tmp/k')
from spec import P
R='/home/user/formingbooth2022/'
def url(b,f,d='photos'):
  for r in ([R+'cultureindex/site/',R+'smalluniverse/'] if b=='ci' else [R+'smalluniverse/',R+'cultureindex/site/']):
    if os.path.exists(r+d+'/'+f): return 'file://'+r+d+'/'+f
  raise SystemExit('missing '+f)
CSS='''@font-face{font-family:P;src:url(file:///tmp/pf/package/dist/web/variable/woff2/PretendardVariable.woff2);font-weight:45 920}
@font-face{font-family:J;src:url(file://'''+R+'''smalluniverse/fonts/Jua.woff2)}
*{box-sizing:border-box;margin:0}body{width:1080px;height:1440px;overflow:hidden;font-family:P;word-break:keep-all;position:relative;letter-spacing:-.02em}
.ph{position:absolute;left:0;top:0;width:1080px;background-size:cover}
.k{font-size:32px;font-weight:700}h1{font-weight:800;line-height:1.16;letter-spacing:-.035em;white-space:pre-line}
p{font-size:35px;line-height:1.45;font-weight:500;white-space:nowrap}.cr{position:absolute;left:64px;font-size:19px;opacity:.6;letter-spacing:-.01em}
.lg{position:absolute;right:64px;bottom:26px;font-weight:900;font-size:34px}
.tx{position:absolute;left:64px;right:64px}
.ps{position:absolute;left:0;top:0;width:1080px;display:flex;justify-content:center;align-items:center;gap:32px}.ps img{max-height:86%;max-width:300px;box-shadow:0 10px 34px #0005}
.ci{background:#f3f2ee;color:#0d0e10}.ci .k{color:#1d3df2}.ci .lg i{color:#1d3df2;font-style:normal}.ci .ps{background:#0d0e10}
.su{background:#FBF8F1;color:#171717}.su .k{color:#A94409}.su h1,.su .lg{font-family:J;font-weight:400;letter-spacing:-.02em}.su .lg i{color:#EF7D3C;font-style:normal}.su .ps{background:#F6C445}
.su .ph,.su .ps{left:36px;top:36px;width:1008px;border-radius:40px}'''
def page(b,c,i):
  ph,pos,k,t,info,cr=c; cover=i==0
  text=ph=='TEXT'; H=(850 if cover else 800)
  if text: m=''; top=250
  elif ph.startswith('POSTERS:'):
    m=f'<div class="ps" style="height:{H}px">'+''.join(f'<img style="max-width:{300 if ph.count(",")>1 else 460}px" src="{url(b,x+".jpg","posters")}">' for x in ph[8:].split(','))+'</div>'; top=H+74
  else: m=f'<div class="ph" style="height:{H}px;background-image:url({url(b,ph)});background-position:{pos}"></div>'; top=H+74
  if b=='su' and not text: top+=26
  one='\n' not in t; sz=(100 if b=='ci' else 108) if cover else (84 if one else 74)
  if text: sz=100
  lg='CI<i>.</i>' if b=='ci' else '작은 우주<i>.</i>'
  g=16 if not text else 40
  return f'<!doctype html><meta charset=utf-8><style>{CSS}</style><body class="{b}">{m}<div class="tx" style="top:{top}px"><div class="k">{html.escape(k)}</div><h1 style="font-size:{sz}px;margin:{10 if not text else 24}px 0 {g}px">{html.escape(t)}</h1>'+''.join(f'<p>{html.escape(x)}</p>' for x in info)+f'</div><div class="cr" style="top:{H+(16 if b=="ci" else 48)}px">{html.escape(cr)}</div>'
from PIL import Image
only=sys.argv[1:]
for n,d in P.items():
  if only and n not in only: continue
  for i,c in enumerate(d['cards']):
    f=f'/tmp/k/out/{n}-{i+1}'; open(f+'.html','w').write(page(d['b'],c,i))
    subprocess.run(['/opt/pw-browsers/chromium-1243/chrome-linux64/chrome','--headless','--no-sandbox','--hide-scrollbars','--allow-file-access-from-files','--window-size=1080,1440','--virtual-time-budget=3000',f'--screenshot={f}.png','file://'+f+'.html'],stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL)
    Image.open(f+'.png').convert('RGB').crop((0,0,1080,1440)).save(f+'.jpg',quality=93); os.remove(f+'.png'); os.remove(f+'.html')
for b in ('ci','su'):
  fs=sorted(glob.glob(f'/tmp/k/out/{b}-*.jpg')); s=Image.new('RGB',(6*300,-(-len(fs)//6)*400),'gray')
  for j,f in enumerate(fs): s.paste(Image.open(f).resize((294,392)),(j%6*300,j//6*400))
  s.save(f'/tmp/k/{b}.jpg')
