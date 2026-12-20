#!/usr/bin/env python3
"""컬처 인덱스 정적 페이지 생성기.

site/data/*.json 을 읽어
  - site/news/{호수}-{기사id}.html  (기사마다 고유 주소의 정적 페이지)
  - site/news/index.html            (기사 목록)
  - site/pages/*.html               (윤리강령·정정반론·개인정보처리방침·청소년보호정책)
  - site/sitemap.xml, site/robots.txt
을 만든다. 사용: python3 tools/gen_pages.py site
"""
import json, sys, os, html, glob, re, datetime

ROOT = sys.argv[1] if len(sys.argv) > 1 else 'site'
SITE = 'https://cultureindex.co.kr'
# 등록 전에는 검색 차단. 등록증이 나오면 False로 바꾼다.
PRE_REG = True
# 연락처는 사이트의 '보도자료·문의' 화면(메일 주소가 있는 곳)으로 연결한다.
CONTACT = '<a href="/#submit">문의 화면</a>의 메일 주소'

CSS = """:root{--bg:#f3f2ee;--k:#0d0e10;--m:#55544f;--a:#1d3df2;--px:clamp(16px,4vw,40px)}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--k);font:500 17px/1.75 "Pretendard Variable",Pretendard,-apple-system,sans-serif;word-break:keep-all;-webkit-font-smoothing:antialiased}
a{color:var(--a)}header.top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px var(--px);border-bottom:2px solid var(--k)}
.wm{font-weight:850;font-size:22px;letter-spacing:-.05em;color:var(--k);text-decoration:none}.wm span{color:var(--a)}
.top nav a{font-weight:700;font-size:14px;color:var(--k);text-decoration:none;margin-left:16px}@media(max-width:600px){header.top{flex-wrap:wrap;gap:6px}.top nav{display:flex;gap:14px;overflow-x:auto;max-width:100%;scrollbar-width:none}.top nav a{margin-left:0;white-space:nowrap;font-size:13.5px;padding:6px 0}}
main{max-width:760px;margin:0 auto;padding:40px var(--px) 80px}
.kick{font-size:13px;font-weight:800;color:var(--a);letter-spacing:.04em;margin:0}
h1{font-size:clamp(28px,4.6vw,44px);line-height:1.22;letter-spacing:-.035em;margin:8px 0 14px}
.dek{font-size:19px;font-weight:600;line-height:1.6;color:#222;margin:0 0 18px}
.by{font-size:13.5px;color:var(--m);border-top:1px solid var(--k);border-bottom:1px solid #ccc;padding:10px 0;margin:0 0 28px}
figure{margin:0 0 26px}figure img{width:min(420px,100%);display:block;border:1px solid #ddd}@media(max-width:600px){figure.lead img{width:min(230px,62%)}}figcaption{font-size:12.5px;color:var(--m);margin-top:6px}
article p{margin:0 0 1.15em}article h2{font-size:21px;margin:34px 0 12px;padding-top:12px;border-top:1px solid var(--k)}
.nt{font-size:14px;color:#444;border-left:3px solid var(--a);padding-left:12px}
.box{margin:32px 0 0;border-top:3px solid var(--k);padding-top:14px;font-size:15px}.box h3{font-size:13px;letter-spacing:.06em;margin:0 0 8px}.box p,.box li{margin:4px 0;line-height:1.6;overflow-wrap:anywhere}
.box ol{padding-left:18px;margin:0}
.list{list-style:none;padding:0;margin:0;border-top:2px solid var(--k)}.list li{border-bottom:1px solid #ccc;padding:16px 0}.list a{font-weight:800;font-size:19px;color:var(--k);text-decoration:none;line-height:1.4}.list a:hover{color:var(--a)}.list small{display:block;color:var(--m);font-size:13px;margin-top:4px}
footer{background:var(--k);color:#cfcdc6;font-size:13.5px;line-height:1.7;padding:36px var(--px) 50px}footer a{color:#fff}footer p{max-width:760px;margin:0 auto 8px}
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

FOOT_LINKS = ('<a href="/pages/ethics.html">윤리강령</a> · <a href="/pages/correction.html">정정·반론 보도 절차</a> · '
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
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css"><style>{CSS}</style></head><body>
<header class="top"><a class="wm" href="/">Culture Index<span>.</span></a><nav><a href="/">이번 주</a><a href="/news/">기사</a><a href="/guide/">모아보기</a><a href="/#all">전체 행사</a><a href="/#grants">지원사업</a></nav></header>
{body}
<footer><p>{FOOT_LINKS}</p><p>컬처 인덱스 · 발행처 경험제작소 쿠키 · 인터넷신문 등록 신청 중 · 문의·제보는 <a href="/#submit">제보·보도자료 안내</a>에서</p></footer></body></html>"""


def esc(s):
    return html.escape(str(s or ''))


EVM = {}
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
        f = inf(e.get('n')) or []
        if f: used.add(id(f))
        img = e.get('img') or (f'posters/{i.split("@")[0]}.jpg' if os.path.exists(f'{root}/posters/{i.split("@")[0]}.jpg') else '')
        pic = f'<img src="/{esc(img)}" alt="{esc(e.get("n"))} 포스터" loading="lazy">' if img else f'<span class="noimg">{esc(e.get("g") or "공연")}</span>'
        when = f[1] if len(f) > 1 else (e.get('tm') or ', '.join(e.get('t') or []) if isinstance(e.get('t'), list) else e.get('tm') or '') or ((e.get('sd') or '')[5:].replace('-', '.') + ('–' + (e.get('ed') or '')[5:].replace('-', '.') if e.get('ed') and e.get('ed') != e.get('sd') else ''))
        place = ' · '.join(x for x in [e.get('c') or e.get('r'), e.get('v')] if x)
        chips = [x for x in (f[3:] if len(f) > 3 else [e.get('a'), e.get('p')]) if x]
        href = e.get('u') or ''
        tag = f'<a class="ecard" href="{esc(href)}" target="_blank" rel="noopener">' if href.startswith('http') else '<div class="ecard">'
        cards.append(tag + f'<span class="eimg">{pic}</span><span class="etx"><b>{esc(e.get("n"))}</b><span class="ewh">{esc(when)}</span><span class="epl">{esc(place)}</span><span class="ech">' + ''.join(f'<i>{esc(c)}</i>' for c in chips) + '</span>' + ('<span class="emo">공식 안내·예매 ↗</span>' if href.startswith('http') else '') + '</span>' + ('</a>' if href.startswith('http') else '</div>'))
    for f in infos:
        if id(f) in used: continue
        cards.append('<div class="ecard"><span class="eimg"><span class="noimg">정보</span></span><span class="etx"><b>' + esc(f[0]) + '</b>' + (f'<span class="ewh">{esc(f[1])}</span>' if len(f) > 1 else '') + (f'<span class="epl">{esc(f[2])}</span>' if len(f) > 2 else '') + '<span class="ech">' + ''.join(f'<i>{esc(x)}</i>' for x in f[3:]) + '</span></span></div>')
    if not cards: return ''
    head = f'이 기사에 나온 {len(cards)}편' if len(cards) > 1 else '관람 정보'
    return f'<section class="ecards"><h3>{head}</h3><div class="egrid">' + ''.join(cards) + '</div></section>'

def article_html(no, a):
    paras = []
    for p in a.get('b') or []:
        if not isinstance(p, str):
            continue
        if p.startswith('## '):
            paras.append(f'<h2>{esc(p[3:])}</h2>')
        elif p.startswith('(임시 기사)') or p.startswith('집계 기준:'):
            paras.append(f'<p class="nt">{esc(p)}</p>')
        elif p.startswith('[[') or p.startswith('<'):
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
    info = ev_cards(a, ROOT)
    src = ''
    if a.get('src'):
        src = '<div class="box"><h3>출처</h3><ol>' + ''.join(f'<li>{esc(s)}</li>' for s in a['src']) + '</ol></div>'
    fix = ''
    if a.get('fix'):
        fix = '<div class="box"><h3>정정</h3>' + ''.join(f'<p>{esc(f)}</p>' for f in a['fix']) + '</div>'
    date = (a.get('at') or a.get('date') or '')[:16]
    body = f"""<main><article><p class="kick">{esc(no)} · {esc(a.get('s'))}</p><h1>{esc(a.get('t'))}</h1>
<p class="dek">{esc(a.get('d'))}</p><p class="by">글 컬처 인덱스 편집부 · AI 초안, 편집부 검토 · 입력 {esc(date)}</p>
{fig}{''.join(paras)}{info}{src}{fix}
<div class="box"><h3>정정·반론</h3><p>사실과 다른 내용이 있으면 <a href="/pages/correction.html">정정·반론 보도 절차</a>에 따라 알려 주세요.</p></div></article></main>"""
    return page(a.get('t') or '기사', body, a.get('d') or '', f'/news/{no}-{a["id"]}.html', a.get('img') or '', 'article')


PAGES = {
 'ethics': ('윤리강령', '컬처 인덱스가 기사를 만들고 고치는 기준', f"""
<p>컬처 인덱스는 전국의 공연·전시 정보를 공공데이터로 모으고, 그중 독자에게 필요한 것을 골라 기사로 전합니다. 기사를 만들 때 아래 기준을 지킵니다.</p>
<h2>1. 확인한 사실만 씁니다</h2><ul><li>날짜·시각·가격·연령·장소는 공연예술통합전산망(KOPIS), 한국문화정보원 공공데이터, 주최 측과 공식 예매처 안내와 대조한 뒤 싣습니다.</li><li>확인하지 못한 내용은 쓰지 않거나, 확인되지 않았다고 밝힙니다.</li><li>다른 매체의 보도를 인용할 때는 매체 이름을 밝힙니다.</li></ul>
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
<h2>1. 수집하는 개인정보</h2><ul><li>회원가입은 받지 않습니다.</li><li>주간 맞춤 메일을 신청하면 이메일 주소, 고른 지역, 관심 분야, 신청·확인 일시, 발송 일시를 받습니다. 이용자가 동의 칸에 직접 체크하고 확인 메일의 버튼을 눌러야 구독이 시작됩니다.</li><li>메일로 보도자료·정정·반론 요청을 보내면, 회사는 보낸 사람의 이름, 메일 주소, 연락처, 메일 내용을 받습니다.</li></ul>
<h2>2. 이용 목적</h2><ul><li>주간 맞춤 메일 발송(구독 확인, 설정 변경 안내 포함)</li><li>보도자료 검토와 게재 안내, 정정·반론 요청 처리와 결과 안내</li></ul>
<h2>3. 보유 기간</h2><ul><li>주간 맞춤 메일 정보는 수신거부(메일 아래 링크)를 누르는 즉시 지웁니다. 확인 버튼을 누르지 않은 신청은 30일 뒤 지웁니다.</li><li>제보·요청 메일은 요청 처리가 끝난 날부터 1년 동안 보관한 뒤 지웁니다. 법령에 따로 정한 기간이 있으면 그에 따릅니다.</li></ul>
<h2>4. 제3자 제공과 처리 위탁</h2><ul><li>회사는 이용자의 개인정보를 제3자에게 제공하지 않습니다.</li><li>메일 수신·발송과 구독자 정보 저장에는 Google(Gmail·Google 스프레드시트·Apps Script)을, 사이트 운영에는 GitHub Pages를 이용합니다.</li></ul>
<h2>5. 이용자의 권리</h2><ul><li>이용자는 자신의 개인정보를 열람·정정·삭제·처리정지해 달라고 요청할 수 있습니다. {CONTACT}로 요청하면 지체 없이 처리합니다.</li></ul>
<h2>6. 쿠키와 접속 기록</h2><ul><li>사이트는 광고·분석용 쿠키를 쓰지 않습니다. 화면 설정 같은 편의 정보만 이용자 브라우저에 저장하며, 회사로 전송되지 않습니다.</li></ul>
<h2>7. 개인정보 보호책임자</h2><ul><li>경험제작소 쿠키 · 문의는 {CONTACT}로</li></ul>
<p>시행일: 2026년 12월 19일. 방침이 바뀌면 이 페이지에 시행일과 함께 알립니다.</p>"""),
 'youth': ('청소년보호정책', '청소년이 유해한 정보에 노출되지 않도록 하는 기준', f"""
<p>컬처 인덱스는 청소년이 유해한 정보에 노출되지 않도록 아래 기준을 지킵니다.</p>
<h2>1. 게재 기준</h2><ul><li>청소년에게 유해한 음란·폭력·사행성 정보와 광고를 싣지 않습니다.</li><li>관람 연령 제한이 있는 공연·전시는 공식 관람 연령을 함께 표시합니다.</li></ul>
<h2>2. 광고·홍보물 관리</h2><ul><li>유료 게재 보도자료와 광고도 같은 기준으로 검토하고, 기준에 맞지 않으면 싣지 않습니다.</li></ul>
<h2>3. 신고와 처리</h2><ul><li>청소년에게 유해한 내용을 발견하면 {CONTACT}로 알려 주세요. 확인 즉시 내리거나 고칩니다.</li></ul>
<h2>4. 청소년보호책임자</h2><ul><li>인터넷신문 등록 후 지정해 이 페이지에 공개합니다.</li></ul>
<p>시행일: 2026년 12월 12일</p>"""),
}


GUIDE_CSS = """<style>.gnav{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 24px}.gnav a{border:1.5px solid var(--k);border-radius:99px;padding:6px 14px;font-weight:700;font-size:14px;color:var(--k);text-decoration:none}.gnav a[aria-current]{background:var(--k);color:#fff}
.ev{list-style:none;padding:0;margin:0;border-top:2px solid var(--k)}.ev li{border-bottom:1px solid #ccc;padding:13px 0}.ev b{font-size:17px;line-height:1.4}.ev b a{color:var(--k);text-decoration:none}.ev b a:hover{color:var(--a)}
.ev small{display:block;color:var(--m);font-size:13.5px;line-height:1.55;margin-top:3px}.ev .ar{display:inline-block;margin-top:4px;font-size:13px;font-weight:800}
h2.rg{font-size:20px;margin:34px 0 10px}.cnt{color:var(--a)}.toc{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:14.5px;margin:0 0 10px}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin:0 0 28px}
.cards a{display:block;border:2px solid var(--k);padding:16px;text-decoration:none;color:var(--k);background:#fff}.cards a b{display:block;font-size:19px}.cards a span{display:block;font-size:13.5px;line-height:1.5;color:var(--m);margin-top:6px}.cards a b .cnt{font-size:15px}.cards a:hover{border-color:var(--a)}</style>"""

REG_ORDER = ['서울', '경기', '인천', '부산', '대구', '광주·전남', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '경북', '경남', '제주']
# 2026년 전남·광주 통합 뒤 KOPIS 지역명이 '전남광주통합특별시'로 바뀌어 같은 지역이 여러 이름으로 들어온다. 하나로 묶는다.
REG_ALIAS = {'전남광주통합특별시': '광주·전남', '광주': '광주·전남', '전남': '광주·전남', '광주·전남': '광주·전남'}

def norm_reg(r):
    return REG_ALIAS.get(r or '', r or '')
WD = '월화수목금토일'


def kid_ok(a):
    a = a or ''
    if not a:
        return False
    if '전체' in a:
        return True
    m = re.search(r'(\d+)\s*개월', a)
    if m:
        return int(m.group(1)) <= 60
    m = re.search(r'(\d+)\s*세', a)
    return bool(m) and int(m.group(1)) <= 5


def md(d):
    try:
        x = datetime.date.fromisoformat(d)
        return f'{x.month}.{x.day}'
    except Exception:
        return d or ''


def pick_issue(root):
    try:
        iss = json.load(open(f'{root}/data/issues.json'))['issues']
    except Exception:
        return None
    now = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=9)).date()
    # 토·일에는 이번 주가 거의 끝났으므로 다음 호를 보여 준다.
    today = (now + datetime.timedelta(days=2 if now.weekday() >= 5 else 0)).isoformat()
    have = [i for i in iss if os.path.exists(f'{root}/data/all_{i["no"]}.json')]
    up = sorted([i for i in have if i['date'] >= today], key=lambda i: i['date'])
    if up:
        return up[0]
    return sorted(have, key=lambda i: i['date'])[-1] if have else None


def guide_pages(root, art_by_ev):
    iss = pick_issue(root)
    if not iss:
        return []
    A = json.load(open(f'{root}/data/all_{iss["no"]}.json'))
    C = {c: i for i, c in enumerate(A['cols'])}
    rows = [dict((c, r[i] if i < len(r) else '') for c, i in C.items()) for r in A['rows']]
    for e in rows:
        e['r'] = norm_reg(e.get('r'))
    wk = A.get('week') or []
    sat = datetime.date.fromisoformat(iss['date'])
    mon, sun = sat - datetime.timedelta(days=5), sat + datetime.timedelta(days=1)
    span = f'{mon.month}월 {mon.day}일(월)~{sun.month}월 {sun.day}일(일)'

    def free(e):
        return e.get('pm') == 0 or '무료' in str(e.get('p') or '')

    def closing(e):
        ed = e.get('ed') or ''
        sd = e.get('sd') or ''
        # 이번 주 전부터 이어 오다가 이번 주에 막을 내리는 것만 (하루짜리 공연은 빼고)
        return bool(ed) and bool(sd) and sd < mon.isoformat() and mon.isoformat() <= ed <= sun.isoformat()

    def li(e):
        t = esc(e.get('t'))
        u = e.get('u') or ''
        title = f'<a href="{esc(u)}" rel="noopener" target="_blank">{t}</a>' if u.startswith('http') else t
        days = ''
        dy = e.get('dy') or []
        if isinstance(dy, list) and any(dy):
            on = [WD[i] for i, v in enumerate(dy[:7]) if v]
            if on and len(on) < 7:
                days = ' · ' + ''.join(on) + '요일'
        per = md(e.get('sd')) + ('~' + md(e.get('ed')) if e.get('ed') and e.get('ed') != e.get('sd') else '')
        price = '무료' if free(e) else (e.get('p') or '가격은 예매처 확인')
        meta = ' · '.join(x for x in [e.get('g'), f"{e.get('r') or ''} {e.get('v') or ''}".strip(), per + days, price, e.get('age')] if x)
        art = art_by_ev.get(e.get('id'))
        arl = f'<a class="ar" href="/news/{art[0]}">기사 보기 → {esc(art[1])}</a>' if art else ''
        return f'<li><b>{title}</b><small>{esc(meta)}</small>{arl}</li>'

    def ordered(L):
        return sorted(L, key=lambda e: (REG_ORDER.index(e['r']) if e.get('r') in REG_ORDER else 99, e.get('ed') or '9', e.get('t') or ''))

    def grouped(L):
        out, toc = [], []
        for r in REG_ORDER + sorted({e.get('r') or '기타' for e in L} - set(REG_ORDER)):
            G = [e for e in L if (e.get('r') or '기타') == r]
            if not G:
                continue
            toc.append(f'<a href="#r-{esc(r)}">{esc(r)} <span class="cnt">{len(G)}</span></a>')
            out.append(f'<h2 class="rg" id="r-{esc(r)}">{esc(r)} <span class="cnt">{len(G)}</span></h2><ul class="ev">' + ''.join(li(e) for e in ordered(G)) + '</ul>')
        return f'<nav class="toc" aria-label="지역">{"".join(toc)}</nav>' + ''.join(out)

    defs = [
        ('kids', '아이와 볼 공연·전시', '전체 관람가이거나 만 5세(60개월) 이하도 들어갈 수 있는 공연·전시', [e for e in rows if kid_ok(e.get('age'))]),
        ('free', '무료 공연·전시', '입장료 없이 볼 수 있는 공연·전시. 무료라도 사전 예약이 필요한 곳이 있어요.', [e for e in rows if free(e)]),
        ('fest', '축제·문화행사', '이번 주 전국에서 열리는 축제와 문화행사. 관광공사·문화정보원 공공데이터 기준이에요.', [e for e in rows if e.get('g') in ('축제', '행사')]),
        ('closing', '이번 주에 끝나는 공연·전시', '지난주 이전부터 이어 오다가 이번 주에 막을 내리는 공연·전시. 놓치기 전에 챙겨 보세요.', [e for e in rows if closing(e)]),
        ('region', '지역별 공연·전시', '이번 주 열리는 공연·전시 전체를 지역별로', rows),
    ]
    os.makedirs(f'{root}/guide', exist_ok=True)
    note = (f'<p class="nt">{span} 기준, 공연예술통합전산망(KOPIS)과 공공데이터에 올라온 정보입니다. '
            '일정·가격·관람 연령은 바뀔 수 있으니 예매처에서 한 번 더 확인하세요. 제목을 누르면 공식·예매 페이지로 이동합니다.</p>')
    nav = lambda cur: '<nav class="gnav" aria-label="모아보기">' + ''.join(
        f'<a href="/guide/{k}.html"{" aria-current=page" if k == cur else ""}>{n}</a>' for k, n, _, _ in defs) + '</nav>'
    made = []
    for k, n, d, L in defs:
        body = grouped(L) if L else '<p>이번 주에는 해당하는 공연·전시가 없어요.</p>'
        open(f'{root}/guide/{k}.html', 'w').write(page(f'{n} ({span})', f'{GUIDE_CSS}<main><p class="kick">모아보기 · {esc(iss["no"])}</p><h1>{n} <span class="cnt">{len(L)}</span></h1><p class="dek">{esc(d)}</p>{nav(k)}{note}{body}</main>', f'{span} {d} {len(L)}편', f'/guide/{k}.html'))
        made.append((k, n, d, len(L)))
    cards = ''.join(f'<a href="/guide/{k}.html"><b>{n} <span class="cnt">{c}</span></b><span>{esc(d)}</span></a>' for k, n, d, c in made)
    open(f'{root}/guide/index.html', 'w').write(page(f'모아보기 ({span})', f'{GUIDE_CSS}<main><p class="kick">모아보기 · {esc(iss["no"])}</p><h1>이번 주 모아보기</h1><p class="dek">{span}, 전국 공연·전시 {len(rows)}편을 상황별로 묶었어요.</p><div class="cards">{cards}</div>{note}</main>', f'{span} 전국 공연·전시 {len(rows)}편 모아보기', '/guide/'))
    return ['/guide/'] + [f'/guide/{k}.html' for k, *_ in made]


def main():
    os.makedirs(f'{ROOT}/news', exist_ok=True)
    for f in glob.glob(f'{ROOT}/news/*.html'):
        os.remove(f)
    load_evm(ROOT)
    items = []
    art_by_ev = {}
    for f in sorted(glob.glob(f'{ROOT}/data/No.*.json')):
        d = json.load(open(f))
        no = d['no']
        for a in d.get('art', []):
            if not a.get('t') or not a.get('b'):
                continue
            fn = f'{no}-{a["id"]}.html'
            open(f'{ROOT}/news/{fn}', 'w').write(article_html(no, a))
            items.append((a.get('at') or a.get('date') or '', no, a, fn))
            for e in (a.get('ev') or a.get('ids') or []):
                if isinstance(e, str):
                    art_by_ev.setdefault(e, (fn, a.get('t') or ''))
    items.sort(key=lambda x: x[0], reverse=True)
    lis = ''.join(f'<li data-at="{esc(at[:16])}"><a href="/news/{fn}">{esc(a["t"])}</a><small>{esc(no)} · {esc(a.get("s"))} · {esc(at[:16])}</small></li>' for at, no, a, fn in items)
    # 발행 시각이 아직 오지 않은 기사는 목록에서 숨긴다(메인 화면과 같은 기준, 한국 시간)
    hide = "<script>{const n=new Date(Date.now()+9*36e5).toISOString().slice(0,16).replace('T',' ');document.querySelectorAll('.list li[data-at]').forEach(l=>{const a=l.dataset.at;if(a&&a.length>10&&a>n)l.hidden=true})}</script>"
    open(f'{ROOT}/news/index.html', 'w').write(page('기사', f'<main><p class="kick">컬처 인덱스</p><h1>기사</h1><ul class="list">{lis}</ul></main>{hide}', '컬처 인덱스 기사 목록', '/news/'))
    os.makedirs(f'{ROOT}/pages', exist_ok=True)
    for name, (title, desc, body) in PAGES.items():
        open(f'{ROOT}/pages/{name}.html', 'w').write(page(title, f'<main class="pol"><p class="kick">컬처 인덱스</p><h1>{title}</h1>{body}</main>', desc, f'/pages/{name}.html'))
    gurls = guide_pages(ROOT, art_by_ev)
    urls = ['/', '/news/'] + gurls + [f'/news/{fn}' for *_, fn in items]
    open(f'{ROOT}/sitemap.xml', 'w').write('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ''.join(f'<url><loc>{SITE}{u}</loc></url>' for u in urls) + '</urlset>')
    open(f'{ROOT}/robots.txt', 'w').write('User-agent: *\nDisallow: /\n' if PRE_REG else f'User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n')
    print(f'기사 {len(items)}편, 정책 페이지 {len(PAGES)}개, 모아보기 {len(gurls)}개 생성')


if __name__ == '__main__':
    main()
