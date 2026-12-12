#!/usr/bin/env python3
"""컬처 인덱스 정적 페이지 생성기.

site/data/*.json 을 읽어
  - site/news/{호수}-{기사id}.html  (기사마다 고유 주소의 정적 페이지)
  - site/news/index.html            (기사 목록)
  - site/pages/*.html               (윤리강령·정정반론·개인정보처리방침·청소년보호정책)
  - site/sitemap.xml, site/robots.txt
을 만든다. 사용: python3 tools/gen_pages.py site
"""
import json, sys, os, html, glob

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
.top nav a{font-weight:700;font-size:14px;color:var(--k);text-decoration:none;margin-left:16px}
main{max-width:760px;margin:0 auto;padding:40px var(--px) 80px}
.kick{font-size:13px;font-weight:800;color:var(--a);letter-spacing:.04em;margin:0}
h1{font-size:clamp(28px,4.6vw,44px);line-height:1.22;letter-spacing:-.035em;margin:8px 0 14px}
.dek{font-size:19px;font-weight:600;line-height:1.6;color:#222;margin:0 0 18px}
.by{font-size:13.5px;color:var(--m);border-top:1px solid var(--k);border-bottom:1px solid #ccc;padding:10px 0;margin:0 0 28px}
figure{margin:0 0 26px}figure img{width:min(420px,100%);display:block;border:1px solid #ddd}figcaption{font-size:12.5px;color:var(--m);margin-top:6px}
article p{margin:0 0 1.15em}article h2{font-size:21px;margin:34px 0 12px;padding-top:12px;border-top:1px solid var(--k)}
.nt{font-size:14px;color:#444;border-left:3px solid var(--a);padding-left:12px}
.box{margin:32px 0 0;border-top:3px solid var(--k);padding-top:14px;font-size:15px}.box h3{font-size:13px;letter-spacing:.06em;margin:0 0 8px}.box p,.box li{margin:4px 0;line-height:1.6}
.box ol{padding-left:18px;margin:0}
.list{list-style:none;padding:0;margin:0;border-top:2px solid var(--k)}.list li{border-bottom:1px solid #ccc;padding:16px 0}.list a{font-weight:800;font-size:19px;color:var(--k);text-decoration:none;line-height:1.4}.list a:hover{color:var(--a)}.list small{display:block;color:var(--m);font-size:13px;margin-top:4px}
footer{background:var(--k);color:#cfcdc6;font-size:13.5px;line-height:1.7;padding:36px var(--px) 50px}footer a{color:#fff}footer p{max-width:760px;margin:0 auto 8px}
.pol h2{font-size:20px;margin:30px 0 10px}.pol li{margin:4px 0}
"""

FOOT_LINKS = ('<a href="/pages/ethics.html">윤리강령</a> · <a href="/pages/correction.html">정정·반론 보도 절차</a> · '
              '<a href="/pages/privacy.html">개인정보처리방침</a> · <a href="/pages/youth.html">청소년보호정책</a>')


def page(title, body, desc='', canonical=''):
    robots = '<meta name="robots" content="noindex,nofollow">' if PRE_REG else ''
    can = f'<link rel="canonical" href="{SITE}{canonical}">' if canonical else ''
    return f"""<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">{robots}
<title>{html.escape(title)} | 컬처 인덱스</title><meta name="description" content="{html.escape(desc)}">{can}
<meta property="og:title" content="{html.escape(title)}"><meta property="og:description" content="{html.escape(desc)}"><meta property="og:site_name" content="컬처 인덱스">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css"><style>{CSS}</style></head><body>
<header class="top"><a class="wm" href="/">Culture Index<span>.</span></a><nav><a href="/news/">기사</a><a href="/#all">전체 행사</a></nav></header>
{body}
<footer><p>{FOOT_LINKS}</p><p>컬처 인덱스 · 발행처 경험제작소 쿠키 · 인터넷신문 등록 신청 중 · 문의는 <a href="/#submit">문의 화면</a>에서</p></footer></body></html>"""


def esc(s):
    return html.escape(str(s or ''))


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
        fig = f'<figure><img src="/{esc(a["img"])}" alt="{esc(a.get("t"))} 관련 포스터"><figcaption>포스터 · KOPIS 공연예술통합전산망</figcaption></figure>'
    info = ''
    if a.get('info'):
        rows = ''.join(f'<p>{esc(l.replace(" | ", " · "))}</p>' for l in a['info'])
        info = f'<div class="box"><h3>관람 정보</h3>{rows}</div>'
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
    return page(a.get('t') or '기사', body, a.get('d') or '', f'/news/{no}-{a["id"]}.html')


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
<h2>1. 수집하는 개인정보</h2><ul><li>지금 컬처 인덱스는 회원가입이나 알림 신청을 받지 않으며, 사이트에서 개인정보를 수집하지 않습니다.</li><li>메일로 보도자료·정정·반론 요청을 보내면, 회사는 보낸 사람의 이름, 메일 주소, 연락처, 메일 내용을 받습니다.</li></ul>
<h2>2. 이용 목적</h2><ul><li>보도자료 검토와 게재 안내, 정정·반론 요청 처리와 결과 안내</li></ul>
<h2>3. 보유 기간</h2><ul><li>요청 처리가 끝난 날부터 1년 동안 보관한 뒤 지웁니다. 법령에 따로 정한 기간이 있으면 그에 따릅니다.</li></ul>
<h2>4. 제3자 제공과 처리 위탁</h2><ul><li>회사는 이용자의 개인정보를 제3자에게 제공하지 않습니다.</li><li>메일 수신에는 Google(Gmail)을, 사이트 운영에는 Netlify를 이용합니다.</li></ul>
<h2>5. 이용자의 권리</h2><ul><li>이용자는 자신의 개인정보를 열람·정정·삭제·처리정지해 달라고 요청할 수 있습니다. {CONTACT}로 요청하면 지체 없이 처리합니다.</li></ul>
<h2>6. 쿠키와 접속 기록</h2><ul><li>사이트는 광고·분석용 쿠키를 쓰지 않습니다. 화면 설정 같은 편의 정보만 이용자 브라우저에 저장하며, 회사로 전송되지 않습니다.</li></ul>
<h2>7. 개인정보 보호책임자</h2><ul><li>경험제작소 쿠키 · 문의는 {CONTACT}로</li></ul>
<p>시행일: 2026년 12월 12일. 방침이 바뀌면 이 페이지에 시행일과 함께 알립니다.</p>"""),
 'youth': ('청소년보호정책', '청소년이 유해한 정보에 노출되지 않도록 하는 기준', f"""
<p>컬처 인덱스는 청소년이 유해한 정보에 노출되지 않도록 아래 기준을 지킵니다.</p>
<h2>1. 게재 기준</h2><ul><li>청소년에게 유해한 음란·폭력·사행성 정보와 광고를 싣지 않습니다.</li><li>관람 연령 제한이 있는 공연·전시는 공식 관람 연령을 함께 표시합니다.</li></ul>
<h2>2. 광고·홍보물 관리</h2><ul><li>유료 게재 보도자료와 광고도 같은 기준으로 검토하고, 기준에 맞지 않으면 싣지 않습니다.</li></ul>
<h2>3. 신고와 처리</h2><ul><li>청소년에게 유해한 내용을 발견하면 {CONTACT}로 알려 주세요. 확인 즉시 내리거나 고칩니다.</li></ul>
<h2>4. 청소년보호책임자</h2><ul><li>인터넷신문 등록 후 지정해 이 페이지에 공개합니다.</li></ul>
<p>시행일: 2026년 12월 12일</p>"""),
}


def main():
    os.makedirs(f'{ROOT}/news', exist_ok=True)
    for f in glob.glob(f'{ROOT}/news/*.html'):
        os.remove(f)
    items = []
    for f in sorted(glob.glob(f'{ROOT}/data/No.*.json')):
        d = json.load(open(f))
        no = d['no']
        for a in d.get('art', []):
            if not a.get('t') or not a.get('b'):
                continue
            fn = f'{no}-{a["id"]}.html'
            open(f'{ROOT}/news/{fn}', 'w').write(article_html(no, a))
            items.append((a.get('at') or a.get('date') or '', no, a, fn))
    items.sort(key=lambda x: x[0], reverse=True)
    lis = ''.join(f'<li><a href="/news/{fn}">{esc(a["t"])}</a><small>{esc(no)} · {esc(a.get("s"))} · {esc(at[:16])}</small></li>' for at, no, a, fn in items)
    open(f'{ROOT}/news/index.html', 'w').write(page('기사', f'<main><p class="kick">컬처 인덱스</p><h1>기사</h1><ul class="list">{lis}</ul></main>', '컬처 인덱스 기사 목록', '/news/'))
    os.makedirs(f'{ROOT}/pages', exist_ok=True)
    for name, (title, desc, body) in PAGES.items():
        open(f'{ROOT}/pages/{name}.html', 'w').write(page(title, f'<main class="pol"><p class="kick">컬처 인덱스</p><h1>{title}</h1>{body}</main>', desc, f'/pages/{name}.html'))
    urls = ['/', '/news/'] + [f'/news/{fn}' for *_, fn in items]
    open(f'{ROOT}/sitemap.xml', 'w').write('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ''.join(f'<url><loc>{SITE}{u}</loc></url>' for u in urls) + '</urlset>')
    open(f'{ROOT}/robots.txt', 'w').write('User-agent: *\nDisallow: /\n' if PRE_REG else f'User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n')
    print(f'기사 {len(items)}편, 정책 페이지 {len(PAGES)}개 생성')


if __name__ == '__main__':
    main()
