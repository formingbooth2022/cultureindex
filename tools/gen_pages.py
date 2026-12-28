#!/usr/bin/env python3
"""컬처 인덱스 정적 페이지 생성기.

site/data/*.json 을 읽어
  - site/news/{호수}-{기사id}.html  (기사마다 고유 주소의 정적 페이지)
  - site/news/index.html            (기사 목록)
  - site/pages/*.html               (윤리강령·정정반론·개인정보처리방침·청소년보호정책)
  - site/sitemap.xml, site/robots.txt
을 만든다. 사용: python3 tools/gen_pages.py site
"""
import json, sys, os, html, glob, re, urllib.parse
import doubt

ROOT = sys.argv[1] if len(sys.argv) > 1 else 'site'
SITE = 'https://cultureindex.co.kr'
# 등록 전에는 첫 화면과 소개만 검색에 열고 기사·정책 페이지는 noindex로 둔다. 등록증이 나오면 False로 바꾼다.
PRE_REG = True
# 연락처는 사이트의 '보도자료·문의' 화면(메일 주소가 있는 곳)으로 연결한다.
CONTACT = '<a href="/#submit">문의 화면</a>의 메일 주소'

CSS = """:root{--bg:#f3f2ee;--k:#0d0e10;--m:#55544f;--a:#1d3df2;--px:clamp(16px,4vw,40px)}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--k);font:500 17px/1.75 "Pretendard Variable",Pretendard,-apple-system,sans-serif;word-break:keep-all;-webkit-font-smoothing:antialiased}
a{color:var(--a)}header.top{position:sticky;top:0;z-index:5;background:var(--bg);display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px var(--px);border-bottom:2px solid var(--k)}
.wm{font-weight:850;font-size:22px;letter-spacing:-.05em;color:var(--k);text-decoration:none}.wm span{color:var(--a)}
.top nav a{font-weight:700;font-size:14px;color:var(--k);text-decoration:none;margin-left:16px}@media(max-width:600px){header.top{padding:4px 14px;gap:8px}.wm{font-size:18px;white-space:nowrap}.top nav{display:flex;gap:9px;overflow-x:auto;scrollbar-width:none}.top nav a{margin-left:0;white-space:nowrap;font-size:13.5px;min-height:44px;display:inline-flex;align-items:center}}@media(max-width:400px){header.top{flex-wrap:wrap;gap:0 8px;padding:8px 16px 0}.top nav{width:100%;justify-content:space-between}.top nav a{font-size:14.5px}}
main{max-width:760px;margin:0 auto;padding:40px var(--px) 80px}
.kick{font-size:13px;font-weight:800;color:var(--a);letter-spacing:.04em;margin:0}
h1{font-size:clamp(28px,4.6vw,44px);line-height:1.22;letter-spacing:-.035em;margin:8px 0 14px}
.dek{font-size:19px;font-weight:600;line-height:1.6;color:#222;margin:0 0 18px}
.by{font-size:13.5px;color:var(--m);border-top:1px solid var(--k);border-bottom:1px solid #ccc;padding:10px 0;margin:0 0 28px}
figure{margin:0 0 26px}figure img{width:min(420px,100%);display:block;border:1px solid #ddd}@media(max-width:600px){figure.lead img{width:min(230px,62%)}}figcaption{font-size:12.5px;color:var(--m);margin-top:6px}
article p{margin:0 0 1.15em}article h2{font-size:21px;margin:34px 0 12px;padding-top:12px;border-top:1px solid var(--k)}
.in img{width:min(260px,60%)}.fact{font-size:15.5px;font-weight:700;line-height:1.6;background:#e4e2dc;padding:10px 14px}
.nt{font-size:14px;color:#444;border-left:3px solid var(--a);padding-left:12px}
.box{margin:32px 0 0;border-top:3px solid var(--k);padding-top:14px;font-size:15px}.box h3{font-size:13px;letter-spacing:.06em;margin:0 0 8px}.box p,.box li{margin:4px 0;line-height:1.6;overflow-wrap:anywhere}
.box ol{padding-left:18px;margin:0}
.list{list-style:none;padding:0;margin:0;border-top:2px solid var(--k)}.list li{border-bottom:1px solid #ccc;padding:16px 0}.list a{font-weight:800;font-size:19px;color:var(--k);text-decoration:none;line-height:1.4}.list a:hover{color:var(--a)}.list a em{font-style:normal;font-size:12px;color:var(--a);border:1px solid;padding:1px 6px;margin-left:4px;white-space:nowrap;vertical-align:2px}.list li{display:grid;grid-template-columns:96px 1fr;gap:16px;align-items:start}.list img,.list .noimg{width:96px;aspect-ratio:3/4;object-fit:cover;display:block;background:#dfe4ff}.list .noimg{display:grid;place-items:center;font-size:14px;font-weight:800}.list p{margin:6px 0 0;font-size:15px;line-height:1.55;color:#333}@media(max-width:600px){.list li{grid-template-columns:76px 1fr;gap:12px}.list img,.list .noimg{width:76px}.list a{font-size:17px}.list p{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}}.list small{display:block;color:var(--m);font-size:13px;margin-top:4px}
.pho img{width:100%!important;max-width:none;aspect-ratio:16/9;object-fit:cover;object-position:50% 22%}.pho.v img{object-fit:contain;background:#f4efe4}.next{margin:44px 0 0;border-top:3px solid var(--k);padding-top:16px}.next h3{font-size:19px;font-weight:900;margin:0 0 12px}.next .n{display:grid;grid-template-columns:72px 1fr;gap:14px;padding:12px 0;border-bottom:1px solid #ccc;color:var(--k);text-decoration:none;font-weight:800;line-height:1.45}.next .n:hover{color:var(--a)}.next .n img,.next .n i{width:72px;aspect-ratio:3/4;object-fit:cover;background:#dfe4ff;display:block}.next .n small{display:block;font-size:13px;color:var(--a)}
.bt{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}.bt a{flex:1 1 150px;display:flex;align-items:center;justify-content:center;min-height:50px;border:2px solid var(--k);color:var(--k);font-weight:800;font-size:15.5px;text-decoration:none}.bt a:first-child{background:var(--k);color:#fff}
.fl{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 22px}.fl button{font:700 14.5px/1 inherit;font-family:inherit;min-height:44px;padding:0 14px;border:1.5px solid var(--k);background:none;color:var(--k);cursor:pointer}.fl button[aria-pressed=true]{background:var(--k);color:#fff}.list li[hidden]{display:none}
footer{background:var(--k);color:#cfcdc6;font-size:13.5px;line-height:1.7;padding:36px var(--px) 50px}footer a{color:#fff}footer p{max-width:760px;margin:0 auto 8px}
.k3{margin:0 0 28px;padding:18px 20px;background:#fff;border:1.5px solid var(--k)}.k3 h3{font-size:15px;font-weight:900;margin:0 0 10px}.k3 dl{display:grid;grid-template-columns:auto 1fr;gap:8px 16px;margin:0}.k3 dt{font-weight:800;color:var(--a);white-space:nowrap;font-size:15.5px;line-height:1.6}.k3 dd{margin:0;font-size:16px;line-height:1.6}@media(max-width:600px){.k3 dl{grid-template-columns:1fr;gap:0}.k3 dd{margin-bottom:10px}.k3 dd:last-child{margin-bottom:0}}
.qb{margin:36px 0 0;padding:22px 20px;background:var(--k);color:#fff;}.qb small{display:block;font-size:14px;font-weight:800;margin-bottom:6px;opacity:.85}.qb b{display:block;font-size:21px;font-weight:850;line-height:1.45;letter-spacing:-.02em}
.trb{margin:30px 0 0;border-top:3px solid var(--k);padding-top:14px}.trb h3{font-size:19px;font-weight:900;margin:0 0 6px}.trb p{margin:0 0 10px;font-size:15.5px;line-height:1.6}.trb a{display:block;padding:10px 0;border-top:1px solid #0002;font-weight:800;font-size:16px;line-height:1.45;color:var(--k);text-decoration:none}.trb a:hover{text-decoration:underline}
.pol h2{font-size:20px;margin:30px 0 10px}.pol li{margin:4px 0}

.ecards{margin:40px 0 0;border-top:2px solid var(--k);padding-top:14px}.ecards h3{font-size:19px;font-weight:900;letter-spacing:-.03em;margin:0 0 14px}
.egrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px}
.ecard{display:grid;grid-template-columns:96px 1fr;gap:14px;align-items:start;padding:12px;border:1px solid #0002;background:#fff;text-decoration:none;color:var(--k);transition:border-color .2s,transform .2s}
a.ecard:hover{border-color:var(--k);transform:translateY(-2px)}
.ecard .eimg{display:block;width:96px}.ecard .eimg img{width:96px;aspect-ratio:3/4;object-fit:cover;display:block;background:#e7e5df}.ecard .noimg{display:flex;width:96px;aspect-ratio:3/4;align-items:center;justify-content:center;background:#e7e5df;font-size:13px;font-weight:800;color:var(--m)}
.ecard .etx{display:flex;flex-direction:column;gap:3px;min-width:0}.ecard b{font-size:16.5px;line-height:1.35;letter-spacing:-.02em}
.ecard .ewh{font-size:14px;font-weight:800;color:var(--a)}.ecard .epl{font-size:13.5px;color:var(--m);line-height:1.45}
.ecard .ech{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}.ecard .ech i{font-style:normal;font-size:12px;font-weight:700;background:var(--bg);border:1px solid #0001;padding:1px 8px}
.ecard .emo{font-size:12.5px;font-weight:800;margin-top:4px}
@media(max-width:600px){.egrid{grid-template-columns:1fr}.ecard{grid-template-columns:80px 1fr}.ecard .eimg,.ecard .eimg img,.ecard .noimg{width:80px}}
"""

FOOT_LINKS = ('<a href="/about.html">컬처 인덱스 소개</a> · <a href="/about.html#contact">협업 문의</a> · '
              '<a href="/pages/ethics.html">윤리강령</a> · <a href="/pages/correction.html">정정·반론 보도 절차</a> · '
              '<a href="/pages/privacy.html">개인정보처리방침</a> · <a href="/pages/youth.html">청소년보호정책</a>')


OG_DEFAULT = '/og.png'


def page(title, body, desc='', canonical='', img='', kind='website'):
    robots = '<meta name="robots" content="noindex,nofollow">' if PRE_REG else ''
    can = f'<link rel="canonical" href="{SITE}{canonical}">' if canonical else ''
    ogimg = f'{SITE}/{(img or OG_DEFAULT).lstrip("/")}'
    can += (f'<meta property="og:type" content="{kind}"><meta property="og:url" content="{SITE}{canonical}">'
            f'<meta property="og:image" content="{ogimg}"><meta property="og:locale" content="ko_KR">'
            f'<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="{ogimg}">')
    return f"""<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">{robots}
<title>{html.escape(title)} | 컬처 인덱스</title><link rel="icon" href="/favicon-32.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#0d0e10"><meta name="description" content="{html.escape(desc)}">{can}
<meta property="og:title" content="{html.escape(title)}"><meta property="og:description" content="{html.escape(desc)}"><meta property="og:site_name" content="컬처 인덱스">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css"><style>{CSS}</style><script src="/exit.js?v=1" defer></script><script src="/count.js?v=2" defer></script></head><body>
<header class="top"><a class="wm" href="/">Culture Index<span>.</span></a><nav aria-label="주 메뉴"><a href="/#all">찾기</a><a href="/news/">기사</a><a href="/about.html">소개</a><a href="/#submit">예술가·단체</a><a href="/#iss">지난 호</a></nav></header>
{body}
<footer><p>{FOOT_LINKS}</p><p>컬처 인덱스 · 발행처 경험제작소 쿠키 · 인터넷신문 등록 신청 중 · 문의·제보는 <a href="/#submit">제보·보도자료 안내</a>에서</p></footer></body></html>"""


def esc(s):
    return html.escape(str(s or ''))


EVM = {}
PH = {}
def load_evm(root):
    for f in glob.glob(f'{root}/data/all_*.json'):
        try:
            j = json.load(open(f)); C = j.get('cols') or []
            for r in j.get('rows', []):
                d = dict(zip(C, r)); EVM.setdefault(d.get('id'), {'id': d.get('id'), 'n': d.get('t'), 'g': d.get('g'), 'r': d.get('r'), 'c': d.get('c'), 'v': d.get('v'), 'p': d.get('p'), 'pm': d.get('pm'), 'a': d.get('age'), 'sd': d.get('sd'), 'ed': d.get('ed'), 'tm': d.get('tm'), 'u': d.get('u')})
        except Exception:
            pass
    for f in glob.glob(f'{root}/data/No.*.json'):
        try:
            d = json.load(open(f))
            for e in (d.get('ev') or []) + (d.get('xev') or []):
                if isinstance(e, dict) and e.get('id'):
                    EVM[e['id']] = {**EVM.get(e['id'], {}), **e}
        except Exception:
            pass

def info_pic(n):
    """행사 ID 없이 이름만 적은 칸의 사진. photos.json에 '이름:행사 이름'으로 넣는다."""
    x = (PH.get('이름:' + n) or [None])[0]
    if not x:
        print('사진 없는 정보 칸:', n)
        return '<span class="noimg">정보</span>'
    return f'<img src="/{esc(x["f"])}" alt="{esc(x["cr"])}" loading="lazy">'


def ev_cards(a, root):
    ids = [i for i in (a.get('ids') or []) if isinstance(i, str)]
    infos = [l.split(' | ') for l in (a.get('info') or []) if isinstance(l, str)]
    nz = lambda x: ''.join(ch for ch in (x or '') if ch.isalnum())
    def inf(n):
        for f in infos:
            k = nz(f[0])
            if k and (k in nz(n) or nz(n) in k): return f
        return None
    cards = []; used = set()
    for i in ids:
        e = EVM.get(i) or EVM.get(i.split('@')[0])
        if not e: continue
        # 이름이 달라 못 찾으면, 정보와 행사를 같은 순서로 적은 기사에 한해 순서로 짝을 맞춘다
        f = inf(e.get('n')) or (infos[ids.index(i)] if len(infos) == len(ids) else [])
        if f: used.add(id(f))
        img = e.get('img') or (f'posters/{i.split("@")[0]}.jpg' if os.path.exists(f'{root}/posters/{i.split("@")[0]}.jpg') else '')
        pic = f'<img src="/{esc(img)}" alt="{esc(e.get("n"))} 포스터" loading="lazy">' if img else f'<img src="/{esc(PH[i][0]["f"])}" alt="" loading="lazy">' if PH.get(i) else f'<span class="noimg">{esc(e.get("g") or "공연")}</span>'
        when = f[1] if len(f) > 1 else (e.get('tm') or ', '.join(e.get('t') or []) if isinstance(e.get('t'), list) else e.get('tm') or '') or ((e.get('sd') or '')[5:].replace('-', '.') + ('–' + (e.get('ed') or '')[5:].replace('-', '.') if e.get('ed') and e.get('ed') != e.get('sd') else ''))
        place = ' · '.join(x for x in [e.get('c') or e.get('r'), e.get('v')] if x)
        chips = [x for x in (f[3:] if len(f) > 3 else [e.get('a'), e.get('p')]) if x]
        href = e.get('u') or ''
        tag = f'<a class="ecard" href="{esc(href)}" target="_blank" rel="noopener">' if href.startswith('http') else '<div class="ecard">'
        cards.append(tag + f'<span class="eimg">{pic}</span><span class="etx"><b>{esc(e.get("n"))}</b><span class="ewh">{esc(when)}</span><span class="epl">{esc(place)}</span><span class="ech">' + ''.join(f'<i>{esc(c)}</i>' for c in chips) + '</span>' + ('<span class="emo">공식 안내·예매 ↗</span>' if href.startswith('http') else '') + '</span>' + ('</a>' if href.startswith('http') else '</div>'))
    for f in infos:
        if id(f) in used: continue
        cards.append('<div class="ecard"><span class="eimg">' + info_pic(f[0]) + '</span><span class="etx"><b>' + esc(f[0]) + '</b>' + (f'<span class="ewh">{esc(f[1])}</span>' if len(f) > 1 else '') + (f'<span class="epl">{esc(f[2])}</span>' if len(f) > 2 else '') + '<span class="ech">' + ''.join(f'<i>{esc(x)}</i>' for x in f[3:]) + '</span></span></div>')
    if not cards: return ''
    head = f'이 기사에 나온 {len(cards)}편' if len(cards) > 1 else '관람 정보'
    return f'<section class="ecards"><h3>{head}</h3><div class="egrid">' + ''.join(cards) + '</div></section>'

TMP = re.compile(r'^\s*\[임시\]\s*')


def photo(i, pre):
    """행사 사진 한 장과 출처. 이용 조건이 확인된 것만 data/photos.json에 있다."""
    x = (PH.get(i) or [None])[0]
    if not x:
        return ''
    cr = f'<a href="{esc(x["u"])}" target="_blank" rel="noopener">{esc(x["cr"])}</a>' if x.get('u') else esc(x['cr'])
    v = ' v' if x.get('h', 0) > x.get('w', 1) else ''
    return f'<figure class="pho{v}"><img src="{pre}{esc(x["f"])}" alt="" loading="lazy"><figcaption>사진 {cr}</figcaption></figure>'


def series(a):
    """기획기사가 속한 묶음. 기사에 sr가 있으면 그 값을 쓴다. 기획이 아니면 빈 값."""
    if a.get('sr'):
        return a['sr']
    t = a.get('t') or ''
    if a['id'] == 'cover':
        return '토요일 커버'
    if a.get('s') != '기획':
        return ''
    if '-r' in a['id']:
        return '동네 한 바퀴'
    if '아이와' in t:
        return '아이와 함께'
    if re.search('따져 보니|편 중|넷 중', t):
        return '숫자로 본 무대'
    return '놓치기 전에'


def pics(root, a):
    """기사에 나온 행사의 포스터 주소 목록. 대표 사진을 맨 앞에 둔다."""
    out = [a['img'].lstrip('/')] if a.get('img') else []
    for i in a.get('ids') or []:
        e = EVM.get(i) or {}
        for u in ((PH.get(i) or [{}])[0].get('f') if not i.startswith('KOPIS') else '', (e.get('img') or '').lstrip('/'), f'posters/{i}.jpg', f'thumbs/{i}.webp'):
            if u and os.path.exists(f'{root}/{u}'):
                if u not in out:
                    out.append(u)
                break
    return out


def next_html(no, a, items):
    """기사 끝에 이어서 읽을 기사 셋과 돌아가는 단추. 같은 묶음, 같은 호를 앞에 둔다."""
    L = [x for x in items if x[2] is not a]
    L.sort(key=lambda x: (x[1] == no, bool(series(a)) and series(x[2]) == series(a), x[0]), reverse=True)
    row = ''.join(f'<a class="n" href="/news/{fn}" data-at="{esc(at[:16])}">' + (f'<img src="/{esc(p[0])}" alt="" loading="lazy">' if (p := pics(ROOT, b)) else '<i></i>')
                  + f'<span><small>{esc(series(b) or b.get("s"))}</small>{esc(TMP.sub("", b["t"]))}</span></a>' for at, n, b, fn in L[:3])
    return (f'<nav class="next" aria-label="이어서 읽을 기사"><h3>이어서 읽을 기사</h3>{row}'
            '<div class="bt"><a href="/">메인으로</a><a href="/news/">기사 모두 보기</a><a href="/#all">공연·전시 찾기</a></div></nav>' + HIDE)


# 발행 시각이 아직 오지 않은 기사는 숨긴다(메인 화면과 같은 기준, 한국 시간)
HIDE = "<script>{const n=new Date(Date.now()+9*36e5).toISOString().slice(0,16).replace('T',' ');document.querySelectorAll('[data-at]').forEach(l=>{const a=l.dataset.at;if(a&&a.length>10&&a>n)l.remove()})}</script>"


def key_box(a):
    """긴 기사 앞의 세 줄 요점. 기사 JSON의 k: [[이름, 한 줄], ...]"""
    if not a.get('k'):
        return ''
    return '<section class="k3"><h3>알고 가면 더 재미있어요</h3><dl>' + ''.join(f'<dt>{esc(x)}</dt><dd>{esc(y)}</dd>' for x, y in a['k']) + '</dl></section>'


def ed_box(a):
    """기사 끝의 에디터의 한마디. 기사 JSON의 ed"""
    return f'<aside class="qb"><small>에디터의 한마디</small><b>{esc(a["ed"])}</b></aside>' if a.get('ed') else ''


def trend_box(no, a, items):
    """이 기사가 들어간 흐름(data/trends.json)과 그 흐름의 다른 기사"""
    p = f'{ROOT}/data/trends.json'
    if not os.path.exists(p):
        return ''
    A = {f'{n}-{b["id"]}': (at, b) for at, n, b, fn in items}
    for t in json.load(open(p))['items']:
        if f'{no}-{a["id"]}' in t['ids']:
            L = [i for i in t['ids'] if i != f'{no}-{a["id"]}' and i in A]
            return (f'<section class="trb"><h3>요즘 흐름 · {esc(t["t"])}</h3><p>{esc(t["d"])}</p>'
                    + ''.join(f'<a href="/news/{i}.html" data-at="{esc(A[i][0][:16])}">{esc(TMP.sub("", A[i][1]["t"]))}</a>' for i in L) + '</section>') if L else ''
    return ''


def article_html(no, a, items=()):
    paras = []
    top = '' if a.get('img') else (pics(ROOT, a) or [''])[0]  # 대표 그림을 적지 않았으면 기사에 나온 행사의 첫 사진
    if not a.get('img') and not top:
        sys.exit(f'사진 없는 기사: {no} {a["id"]} {a.get("t")}. 기사에는 반드시 사진이 있어야 한다. data/photos.json에 사진을 먼저 넣는다.')
    seen = {top}
    for p in a.get('b') or []:
        if not isinstance(p, str):
            continue
        if p.startswith('## '):
            paras.append(f'<h2>{esc(p[3:])}</h2>')
        elif p.startswith('(임시 기사)') or p.startswith('집계 기준:'):
            paras.append(f'<p class="nt">{esc(p)}</p>')
        elif p.startswith('[['):
            # [[행사ID]] 자리에는 그 행사의 포스터를 넣는다. 대표 사진과 같은 포스터는 위에서 이미 보였으므로 건너뛴다
            e = EVM.get(p[2:-2]) or {}
            f = (PH.get(p[2:-2]) or [{}])[0].get('f')
            if ph := photo(p[2:-2], '/'):
                if f not in seen:
                    paras.append(ph)
                seen.add(f)
            elif e.get('img') and e['img'].lstrip('/') != (a.get('img') or '').lstrip('/'):
                paras.append(f'<figure class="in"><img src="/{esc(e["img"])}" alt="{esc(e.get("n"))} 포스터" loading="lazy"><figcaption>{esc(e.get("n"))} · 포스터 KOPIS</figcaption></figure>')
        elif p.startswith('▶'):
            paras.append(f'<p class="fact">{esc(p[1:].strip())}</p>')
        elif p.startswith('<'):
            continue
        else:
            paras.append(f'<p>{esc(p)}</p>')
    fig = ''
    if a.get('img'):
        # 대표 사진이 어느 공연의 포스터인지 캡션에 밝힌다(기획 기사에서 사진과 기사가 따로 노는 것처럼 보이지 않게)
        pn = ''
        for i in (a.get('ids') or []):
            if not isinstance(i, str): continue
            e = EVM.get(i) or EVM.get(i.split('@')[0])
            if e and (e.get('img') or '').lstrip('/') == a['img'].lstrip('/'):
                pn = e.get('n') or ''
                break
        cap = (f"'{esc(pn)}' 포스터 · KOPIS 공연예술통합전산망" if pn else '포스터 · KOPIS 공연예술통합전산망')
        fig = f'<figure class="lead"><img src="/{esc(a["img"])}" alt="{esc(pn or a.get("t"))} 포스터"><figcaption>{cap}</figcaption></figure>'
    elif i := next((i for i in a.get('ids') or [] if (PH.get(i) or [{}])[0].get('f') == top), None):
        fig = photo(i, '/').replace(' loading="lazy"', '')
    else:
        fig = f'<figure class="lead"><img src="/{esc(top)}" alt=""><figcaption>포스터 · KOPIS 공연예술통합전산망</figcaption></figure>'
    info = ev_cards(a, ROOT)
    src = ''
    if a.get('src'):
        src = '<div class="box"><h3>출처</h3><ol>' + ''.join(f'<li>{esc(s)}</li>' for s in a['src']) + '</ol></div>'
    fix = ''
    if a.get('fix'):
        fix = '<div class="box"><h3>정정</h3>' + ''.join(f'<p>{esc(f)}</p>' for f in a['fix']) + '</div>'
    date = (a.get('at') or a.get('date') or '')[:16]
    body = f"""<main><article><p class="kick">{esc(no)} · {esc(series(a) or a.get('s'))}{' · 임시 기사' if TMP.match(a.get('t') or '') else ''}</p><h1>{esc(TMP.sub('', a.get('t') or ''))}</h1>
<p class="dek">{esc(a.get('d'))}</p><p class="by">글 컬처 인덱스 편집부 · 입력 {esc(date)}</p>
{fig}{key_box(a)}{''.join(paras)}{ed_box(a)}{info}{trend_box(no, a, items)}{src}{fix}
<div class="box"><h3>정정·반론</h3><p>사실과 다른 내용이 있으면 <a href="/pages/correction.html">정정·반론 보도 절차</a>에 따라 알려 주세요.</p></div>{next_html(no, a, items)}</article></main>"""
    return page(a.get('t') or '기사', body, a.get('d') or '', f'/news/{no}-{a["id"]}.html', a.get('img') or top, 'article')


PAGES = {
 'ethics': ('윤리강령', '컬처 인덱스가 기사를 만들고 고치는 기준', f"""
<p>컬처 인덱스는 전국의 공연·전시 정보를 공공데이터로 모으고, 그중 독자에게 필요한 것을 골라 기사로 전합니다. 기사를 만들 때 아래 기준을 지킵니다.</p>
<h2>1. 확인한 사실만 씁니다</h2><ul><li>날짜·시각·가격·연령·장소는 공연예술통합전산망(KOPIS), 한국문화정보원 공공데이터, 주최 측과 공식 예매처 안내와 대조한 뒤 싣습니다.</li><li>확인하지 못한 내용은 쓰지 않습니다.</li><li>다른 매체의 보도를 인용할 때는 매체 이름을 밝힙니다.</li></ul>
<h2>2. 말과 반응을 지어내지 않습니다</h2><ul><li>인터뷰·소감·관객 반응은 직접 듣거나 공식 자료에 나온 것만 싣고, 출처를 밝힙니다.</li></ul>
<h2>3. AI 사용을 숨기지 않습니다</h2><ul><li>데이터 수집과 기사 초안 작성에 AI를 씁니다. 편집부는 발행 전에 숫자·일정·출처를 원자료와 대조해 고친 뒤 싣고, 이 사실을 기사마다 표시합니다.</li></ul>
<h2>4. 기사와 광고를 섞지 않습니다</h2><ul><li>비용을 받고 싣는 보도자료·홍보물에는 '홍보' 표시를 달아 기사와 구분합니다.</li><li>광고주나 주최 측의 요청으로 기사의 사실이나 평가를 바꾸지 않습니다.</li></ul>
<h2>5. 이해관계를 밝힙니다</h2><ul><li>발행처(경험제작소 쿠키)나 관계사가 제작·참여한 공연·행사를 다룰 때는 그 관계를 기사에 밝힙니다.</li></ul>
<h2>6. 저작권과 초상권을 지킵니다</h2><ul><li>포스터와 사진은 출처를 밝히고, 사용 허락을 받았거나 공공데이터로 공개된 것만 씁니다.</li></ul>
<h2>7. 잘못은 빨리 고칩니다</h2><ul><li>오류가 확인되면 <a href="/pages/correction.html">정정·반론 보도 절차</a>에 따라 고치고, 무엇을 고쳤는지 기사 아래에 남깁니다.</li></ul>
<p>시행일: 2026년 12월 12일</p>"""),
 'correction': ('정정·반론 보도 절차', '기사 내용이 사실과 다를 때 정정·반론을 요청하는 방법', f"""
<p>컬처 인덱스 기사에 사실과 다른 내용이 있거나, 기사로 피해를 입었다면 아래 방법으로 알려 주세요.</p>
<h2>요청하는 방법</h2><ul><li>메일: {CONTACT}로 보내 주세요. 제목에 [정정 요청] 또는 [반론 요청]과 기사 제목을 적어 주세요.</li><li>함께 보내 주실 것: 기사 주소, 사실과 다른 부분, 바른 내용과 근거 자료, 연락처</li></ul>
<h2>처리 절차</h2><ol><li>요청을 받으면 영업일 3일 안에 받았다는 사실을 답장으로 알립니다.</li><li>편집부가 원자료와 근거를 확인합니다.</li><li>사실과 다르면 기사를 고치고, 기사 아래 '정정' 칸에 고친 날짜와 내용을 남깁니다.</li><li>반론 요청은 요청인의 주장을 기사에 덧붙여 싣는 것을 원칙으로 합니다.</li><li>처리 결과를 요청인에게 메일로 알립니다.</li></ol>
<h2>언론중재위원회</h2><p>컬처 인덱스의 처리에 동의하지 않으면 「언론중재 및 피해구제 등에 관한 법률」에 따라 언론중재위원회(www.pac.or.kr)에 조정이나 중재를 신청할 수 있습니다.</p>
<p>시행일: 2026년 12월 12일</p>"""),
 'privacy': ('개인정보처리방침', '컬처 인덱스가 처리하는 개인정보와 처리 방법', f"""
<p>경험제작소 쿠키(이하 '회사')는 컬처 인덱스를 운영하면서 이용자의 개인정보를 「개인정보 보호법」에 따라 처리합니다.</p>
<h2>1. 수집하는 개인정보</h2><ul><li>회원가입은 받지 않습니다.</li><li>주간 맞춤 메일을 신청하면 이메일 주소, 고른 지역, 관심 분야, 신청·확인 일시, 발송 일시를 받습니다. 이용자가 동의 칸에 직접 체크하고 확인 메일의 버튼을 눌러야 구독이 시작됩니다.</li><li>카카오톡 챗봇에서 맞춤 추천을 받으려고 알려 주신 닉네임, 지역, 관심 분야와 마지막 이용 날짜, 카카오가 챗봇마다 따로 만들어 주는 이용자 구분 번호를 저장합니다. 알려 주지 않아도 챗봇을 쓸 수 있고, 대화 내용과 카카오톡 이름·전화번호는 저장하지 않습니다.</li><li>메일로 보도자료·정정·반론 요청을 보내면, 회사는 보낸 사람의 이름, 메일 주소, 연락처, 메일 내용을 받습니다.</li></ul>
<h2>2. 이용 목적</h2><ul><li>주간 맞춤 메일 발송(구독 확인, 설정 변경 안내 포함)</li><li>카카오톡 챗봇의 맞춤 추천</li><li>보도자료 검토와 게재 안내, 정정·반론 요청 처리와 결과 안내</li></ul>
<h2>3. 보유 기간</h2><ul><li>주간 맞춤 메일 정보는 수신거부(메일 아래 링크)를 누르는 즉시 지웁니다. 확인 버튼을 누르지 않은 신청은 30일 뒤 지웁니다.</li><li>카카오톡 챗봇에 알려 주신 정보는 대화방에 '내 정보 지우기'라고 보내면 바로 지웁니다. 1년 동안 챗봇을 쓰지 않은 분의 정보도 지웁니다.</li><li>제보·요청 메일은 요청 처리가 끝난 날부터 1년 동안 보관한 뒤 지웁니다. 법령에 따로 정한 기간이 있으면 그에 따릅니다.</li></ul>
<h2>4. 제3자 제공과 처리 위탁</h2><ul><li>회사는 이용자의 개인정보를 제3자에게 제공하지 않습니다.</li><li>메일 수신·발송과 구독자 정보 저장에는 Google(Gmail·Google 스프레드시트·Apps Script)을, 사이트 운영에는 GitHub Pages를, 방문 숫자와 카카오톡 챗봇 맞춤 정보 저장에는 Cloudflare를, 챗봇 대화에는 카카오톡 채널을 이용합니다.</li></ul>
<h2>5. 이용자의 권리</h2><ul><li>이용자는 자신의 개인정보를 열람·정정·삭제·처리정지해 달라고 요청할 수 있습니다. {CONTACT}로 요청하면 지체 없이 처리합니다.</li></ul>
<h2>6. 쿠키와 접속 기록</h2><ul><li>사이트는 쿠키를 쓰지 않습니다. 화면 설정 같은 편의 정보는 이용자 브라우저에만 저장하며, 회사로 전송되지 않습니다.</li><li>방문자 수와 많이 보는 화면을 알기 위해 화면이 열린 횟수, 머문 시간, 들어온 사이트나 앱, 기기 종류(휴대폰·컴퓨터)를 숫자로만 셉니다. 이름, 이메일, 검색어, IP 주소와 이용자를 구별하는 번호는 저장하지 않습니다.</li><li>같은 사람을 하루에 두 번 세지 않도록 마지막으로 방문한 날짜를, 이미 센 화면을 다시 세지 않도록 이번 방문에서 본 화면 목록을 이용자 브라우저에 적어 둡니다. 화면 목록은 탭을 닫으면 지워집니다.</li><li>세지 않기를 원하시면 <a href="/?nocount=1">이 기기의 방문 세지 않기</a>를 눌러 주세요.</li></ul>
<h2>7. 개인정보 보호책임자</h2><ul><li>경험제작소 쿠키 · 문의는 {CONTACT}로</li></ul>
<p>시행일: 2026년 12월 28일. 방침이 바뀌면 이 페이지에 시행일과 함께 알립니다.</p>"""),
 'youth': ('청소년보호정책', '청소년이 유해한 정보에 노출되지 않도록 하는 기준', f"""
<p>컬처 인덱스는 청소년이 유해한 정보에 노출되지 않도록 아래 기준을 지킵니다.</p>
<h2>1. 게재 기준</h2><ul><li>청소년에게 유해한 음란·폭력·사행성 정보와 광고를 싣지 않습니다.</li><li>관람 연령 제한이 있는 공연·전시는 공식 관람 연령을 함께 표시합니다.</li></ul>
<h2>2. 광고·홍보물 관리</h2><ul><li>유료 게재 보도자료와 광고도 같은 기준으로 검토하고, 기준에 맞지 않으면 싣지 않습니다.</li></ul>
<h2>3. 신고와 처리</h2><ul><li>청소년에게 유해한 내용을 발견하면 {CONTACT}로 알려 주세요. 확인 즉시 내리거나 고칩니다.</li></ul>
<h2>4. 청소년보호책임자</h2><ul><li>인터넷신문 등록 후 지정해 이 페이지에 공개합니다.</li></ul>
<p>시행일: 2026년 12월 12일</p>"""),
}


# 예전 모아보기 주소는 같은 조건이 켜진 찾기 화면으로 보낸다. 목록은 메인의 찾기 화면 한 곳에서만 그린다.
GUIDE_TO = {'index': '', 'kids': '?c=kid', 'free': '?c=free', 'closing': '?c=last',
            'fest': '?g=' + urllib.parse.quote('축제·행사'), 'region': ''}


def guide_redirects(root):
    os.makedirs(f'{root}/guide', exist_ok=True)
    for k, q in GUIDE_TO.items():
        to = f'/#all{q}'
        open(f'{root}/guide/{k}.html', 'w').write(
            f'<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<meta name="robots" content="noindex"><title>찾기 | 컬처 인덱스</title><meta http-equiv="refresh" content="0;url={to}">'
            f'<script>location.replace({to!r})</script></head><body><p><a href="{to}">찾기 화면으로 이동</a></p></body></html>')


def trend_images():
    """첫 화면 '요즘 흐름'은 흐름마다 큰 사진(img)이 하나씩 있어야 하고 서로 겹치면 안 된다"""
    p = f'{ROOT}/data/trends.json'
    if not os.path.exists(p):
        return
    seen = {}
    for t in json.load(open(p))['items']:
        g = t.get('img')
        if not g or not os.path.exists(f'{ROOT}/{g}'):
            sys.exit(f'흐름 사진 없음: {t["t"]}. data/trends.json의 img에 가로로 넓은 사진 경로를 적는다.')
        if g in seen:
            sys.exit(f'흐름 사진 겹침: {t["t"]} / {seen[g]}. 서로 다른 사진을 쓴다.')
        seen[g] = t['t']


def main():
    doubt.gate(f'{ROOT}/data')
    trend_images()
    os.makedirs(f'{ROOT}/news', exist_ok=True)
    for f in glob.glob(f'{ROOT}/news/*.html'):
        os.remove(f)
    load_evm(ROOT)
    if os.path.exists(f'{ROOT}/data/photos.json'):
        PH.update(json.load(open(f'{ROOT}/data/photos.json')))
    items = []
    for f in sorted(glob.glob(f'{ROOT}/data/No.*.json')):
        d = json.load(open(f))
        no = d['no']
        for a in d.get('art', []):
            if not a.get('t') or not a.get('b'):
                continue
            fn = f'{no}-{a["id"]}.html'
            items.append((a.get('at') or a.get('date') or '', no, a, fn))
    items.sort(key=lambda x: x[0], reverse=True)
    for at, no, a, fn in items:
        open(f'{ROOT}/news/{fn}', 'w').write(article_html(no, a, items))
    fea = [dict(id=f'{no}-{a["id"]}', no=no, aid=a['id'], sr=series(a), t=a['t'], d=a.get('d') or '', at=at, ids=a.get('ids') or [], imgs=pics(ROOT, a)[:6],
                names=[n for i in a.get('ids') or [] if (n := (EVM.get(i) or {}).get('n'))][:4]) for at, no, a, fn in items if series(a)]
    json.dump(dict(items=fea), open(f'{ROOT}/data/features.json', 'w'), ensure_ascii=False)
    def li(at, no, a, fn):
        p = pics(ROOT, a)
        pic = f'<img src="/{esc(p[0])}" alt="" loading="lazy">' if p else f'<span class="noimg">{esc(a.get("s") or "기사")}</span>'
        return (f'<li data-at="{esc(at[:16])}" data-s="{esc(series(a) or a.get("s"))}">{pic}<span><a href="/news/{fn}">{esc(TMP.sub("", a["t"]))}{" <em>임시 기사</em>" if TMP.match(a["t"]) else ""}</a><p>{esc(a.get("d"))}</p>'
                f'<small>{esc(no)} · {esc(series(a) or a.get("s"))} · {esc(at[:16])}</small></span></li>')
    lis = ''.join(li(*x) for x in items)
    ks = list(dict.fromkeys(series(x[2]) or x[2].get('s') for x in items))
    fl = '<div class="fl" role="group" aria-label="기사 묶음"><button type="button" data-k="" aria-pressed="true">전체</button>' + ''.join(f'<button type="button" data-k="{esc(k)}" aria-pressed="false">{esc(k)}</button>' for k in ks) + '</div>'
    hide = HIDE + "<script>{const B=[...document.querySelectorAll('.fl button')],go=(k,w)=>{B.forEach(b=>b.setAttribute('aria-pressed',b.dataset.k==k));document.querySelectorAll('.list li').forEach(l=>l.hidden=!!k&&l.dataset.s!=k);if(w)history.replaceState(null,'',k?'?s='+encodeURIComponent(k):location.pathname)};B.forEach(b=>b.onclick=()=>go(b.dataset.k,1));const s=new URLSearchParams(location.search).get('s');if(B.some(b=>b.dataset.k==s))go(s)}</script>"
    open(f'{ROOT}/news/index.html', 'w').write(page('기사', f'<main><p class="kick">컬처 인덱스</p><h1>기사</h1>{fl}<ul class="list">{lis}</ul></main>{hide}', '컬처 인덱스 기사 목록', '/news/'))
    os.makedirs(f'{ROOT}/pages', exist_ok=True)
    for name, (title, desc, body) in PAGES.items():
        open(f'{ROOT}/pages/{name}.html', 'w').write(page(title, f'<main class="pol"><p class="kick">컬처 인덱스</p><h1>{title}</h1>{body}</main>', desc, f'/pages/{name}.html'))
    guide_redirects(ROOT)
    urls = ['/', '/about.html'] + ([] if PRE_REG else ['/news/'] + [f'/news/{fn}' for *_, fn in items])
    open(f'{ROOT}/sitemap.xml', 'w').write('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ''.join(f'<url><loc>{SITE}{u}</loc></url>' for u in urls) + '</urlset>')
    open(f'{ROOT}/robots.txt', 'w').write(f'User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n')
    print(f'기사 {len(items)}편, 정책 페이지 {len(PAGES)}개 생성')


if __name__ == '__main__':
    main()
