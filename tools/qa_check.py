#!/usr/bin/env python3
"""컬처 인덱스 기사 자동 점검 (발행 전 QA 1단계 — 기계 검사).

쓰는 법:
  python3 qa_check.py dump/기사.json dump/행사.json --ids No.02-d261212-n01,No.02-d261212-n02
  (--ids 없으면 '기사' 탭 전체 중 작성일이 오늘인 행)

결과: 기사마다 FAIL/WARN 목록을 출력하고, qa_report.json 을 남긴다.
FAIL 이 하나라도 있으면 종료 코드 1.
사람(또는 별도 검토 에이전트)이 보는 2단계 점검은 STYLE.md '발행 전 점검'을 따른다.
"""
import json, re, sys, datetime, collections, argparse

# ---- 금지·주의 표현 (STYLE.md 'AI 티 점검표'와 같은 목록) ----
BAN = {  # 나오면 FAIL
    '다양한': '추상 수식어', '특별한': '추상 수식어', '주목할 만하': '의의 과장', '의미 있는': '추상 수식어',
    '시사하는 바': '의의 과장', '결론적으로': '결산 관용구', '요약하면': '결산 관용구', '이를 통해': '결산 관용구',
    '되어진': '이중 피동', '에 있어서': '번역투', '역대급': '홍보 수식어', '감동적인': '홍보 수식어',
    '놓칠 수 없는': '홍보 수식어', '놓치지 마': '권유', '전율': '홍보 수식어', '압도적': '홍보 수식어',
    '할 때입니다': '결말 공식', '할 때다': '결말 공식', '진행된다': '만능 동사', '개최된다': '만능 동사',
    '모았다': '매체 자기 얘기', '골랐다': '매체 자기 얘기', '추렸다': '매체 자기 얘기',
    '해요': '해요체', '세요': '해요체',
}
WARN = {  # 한 기사에 n회 이상이면 WARN
    '를 통해': 2, '을 통해': 2, '에 대해': 2, '할 수 있다': 3, '것이다': 2, '라는 점': 1,
    '선보인다': 2, '눈길을 끈다': 1, '기대를 모은다': 1, '이목을 끈다': 1, '화제': 1,
}
# v6 (STYLE 0장)
RE_PRICE_LEAD = re.compile(r'^(\[임시\]\s*)?.{0,14}?((전석|[A-Z가-힣]{1,4}석)\s?\d[\d,]*\s?(만|천)?\s?원|표값)')
RE_COUNT_TITLE = re.compile(r'\d[\d,]*편\s?(중|가운데)|열에 (하나|둘|셋|넷|다섯|여섯|일곱|여덟|아홉)')
HEDGE = ['나와 있지 않', '공개되지 않았', '알 수 없', '확인되지 않', '인지는', '다른 지역 공연', '다른 지역 예매처']
RE_RANGE = re.compile(r'단순한 [^.]{1,20}(을|를) 넘어')
RE_CONJ_COMMA = re.compile(r'(하고|하며|지만|면서|아서|어서|였고|했고|이며),')


def won(s):
    """'8만8천원'·'88,000원'·'1만원' → 정수 원. 실패하면 None."""
    s = s.replace(' ', '')
    m = re.fullmatch(r'([\d,]+)원', s)
    if m:
        return int(m.group(1).replace(',', ''))
    m = re.fullmatch(r'(?:(\d+)만)?(?:(\d+)천)?(?:(\d+)백)?원', s)
    if m and any(m.groups()):
        a, b, c = (int(x) if x else 0 for x in m.groups())
        return a * 10000 + b * 1000 + c * 100
    return None


def body_prices(t):
    out = set()
    for m in re.finditer(r'(\d[\d,]*원|\d+만(?:\d+천)?원|\d+천원)', t):
        v = won(m.group(1))
        if v:
            out.add(v)
    return out


def sheet_prices(p):
    return {int(x.replace(',', '')) for x in re.findall(r'(\d[\d,]{3,})원', p or '')}


def hm_body(t):
    out = set()
    for m in re.finditer(r'(오전|오후|낮|저녁|밤)\s?(\d{1,2})시(?:\s?(\d{1,2})분)?', t):
        h = int(m.group(2)); mi = int(m.group(3) or 0)
        if m.group(1) in ('오후', '저녁', '밤') and h < 12:
            h += 12
        if m.group(1) == '낮' and h < 6:
            h += 12
        out.add(f'{h:02d}:{mi:02d}')
    return out


def sentences(t):
    t = re.sub(r'\n+', ' ', t)
    return [s.strip() for s in re.split(r'(?<=[다요])\.\s+', t) if s.strip()]


def check(a, ev, day_bodies):
    F, W = [], []
    title, body = a['제목'], a['본문']
    for k, v in (('제목', title), ('요약', a['요약']), ('본문', body)):
        if v.startswith("'"):
            F.append(f"{k} 맨 앞이 작은따옴표 — 빌드에서 잘림")
    txt = body.split('\n자료:')[0]
    n = len(re.sub(r'\s', '', txt))
    if a['종류'] == '뉴스' and not 300 <= n <= 900:
        W.append(f'본문 길이 {n}자(뉴스 300~900자 권장)')
    if '자료:' not in body:
        W.append("본문 끝 '자료:' 줄 없음")
    if not a['출처'].strip():
        F.append('출처(N열) 비어 있음')
    for w, why in BAN.items():
        if w in txt or w in title:
            F.append(f"금지 표현 '{w}' ({why})")
    for w, lim in WARN.items():
        c = txt.count(w)
        if c >= lim:
            W.append(f"'{w}' {c}회")
    # v6: 값으로 연 제목·첫 문장, 집계형 제목, '확인 못 했다' 문장
    first = [p for p in txt.split('\n') if p.strip() and not p.startswith('(임시 기사)')]
    first = first[0] if first else ''
    if RE_PRICE_LEAD.search(title):
        W.append('제목을 좌석 값으로 엶 (STYLE 0-4)')
    if RE_PRICE_LEAD.search(first[:40]):
        W.append('첫 문장을 좌석 값으로 엶 (STYLE 0-4)')
    if RE_COUNT_TITLE.search(title):
        W.append('집계형 제목 — 주 1편까지 (STYLE 0-4)')
    for h in HEDGE:
        if h in txt:
            W.append(f"'{h}' — 확인 못 한 사실은 쓰지 않는다 (STYLE 0-5)")
    if re.search(r'^## .{0,8}\d[\d,]*\s?(만|천)?원', txt, re.M):
        W.append('소제목을 가격대로 씀 (STYLE 0-3)')
    if RE_RANGE.search(txt):
        F.append("'단순한 X를 넘어' 구문")
    cc = len(RE_CONJ_COMMA.findall(txt))
    if cc >= 3:
        W.append(f'연결어미 뒤 쉼표 {cc}회')
    # 같은 종결 4문장 연속
    ends = [s[-3:] for s in sentences(txt)]
    run = 1
    for i in range(1, len(ends)):
        run = run + 1 if ends[i] == ends[i - 1] else 1
        if run >= 4:
            W.append(f"같은 종결 '{ends[i]}' 4문장 연속"); break
    # 숫자 대조 (관련 행사 행)
    rows = [ev[i] for i in a['ids'] if i in ev]
    if not rows:
        W.append('관련 행사 행을 덤프에서 못 찾음 — 숫자 대조 생략')
    else:
        sp = set().union(*(sheet_prices(r.get('가격', '')) for r in rows))
        bp = body_prices(txt)
        extra = {p for p in bp if p not in sp and p >= 1000}
        if sp and extra:
            F.append('시트에 없는 금액: ' + ', '.join(f'{p:,}원' for p in sorted(extra)))
        st = set()
        for r in rows:
            st |= set(re.findall(r'\d{1,2}:\d{2}', r.get('회차 시각', '')))
            st |= set(re.findall(r'\d{1,2}:\d{2}', r.get('요일별 회차', '')))
        st = {f'{int(x.split(":")[0]):02d}:{x.split(":")[1]}' for x in st}
        bt = hm_body(txt)
        if st and bt - st:
            W.append('시트 회차에 없는 시각: ' + ', '.join(sorted(bt - st)) + ' (다른 날 회차면 무시)')
        lens = {r.get('길이(분)', '') for r in rows} - {''}
        for m in re.finditer(r'(\d{2,3})분(?! 동안 휴식)', txt):
            if lens and m.group(1) not in lens and not re.search(r'\d시\s?$', txt[:m.start()]):
                W.append(f'본문의 {m.group(1)}분이 시트 길이({", ".join(sorted(lens))}분)와 다름')
        if 'M열' and not a.get('관람 정보', '').strip():
            F.append('관람 정보(M열) 비어 있음 — 본문에서 뺀 시간·가격·연령은 M열에 있어야 함')
    return F, W


def day_template(arts):
    """하루치 기사끼리 같은 틀을 쓰는지 본다."""
    W = []
    if len(arts) < 3:
        return W
    leads = [re.sub(r'[가-힣A-Za-z0-9·\'"() ]+?(이|가) 오는 \d+일', 'X가 오는 N일', a['본문'].split('\n')[0])[:12] for a in arts]
    c = collections.Counter(leads).most_common(1)[0]
    if c[1] > len(arts) / 2:
        W.append(f"첫 문장이 같은 틀로 시작하는 기사 {c[1]}/{len(arts)}편 ('{c[0]}…')")
    tails = [a['본문'].split('\n자료:')[0].strip().split('\n')[-1][:8] for a in arts]
    c = collections.Counter(tails).most_common(1)[0]
    if c[1] > len(arts) / 2:
        W.append(f"마지막 문단이 같은 틀로 시작하는 기사 {c[1]}/{len(arts)}편 ('{c[0]}…')")
    pr = sum(bool(re.search(r'표는 [^.]{0,12}원부터 [^.]{0,12}까지', a['본문'])) for a in arts)
    if pr >= 3:
        W.append(f"'표는 ~원부터 ~까지' 문장이 {pr}편에 반복 — 관람 정보는 M열로")
    ag = sum(bool(re.search(r'\d+분[^.]{0,20}세 이상[^.]{0,10}(볼|관람|입장)', a['본문'])) for a in arts)
    if ag >= 3:
        W.append(f"'○분 … ○세 이상 볼 수 있다' 문장이 {ag}편에 반복 — 관람 정보는 M열로")
    if sum('…' in a['제목'] for a in arts) == len(arts):
        W.append('모든 제목이 \'…날짜·장소\' 꼴 — 2~3편은 다른 꼴로')
    pt = sum(bool(re.search(r'\d[\d,]*\s?(만|천)?\s?원', a['제목'])) for a in arts)
    if pt > 2:
        W.append(f'값이 들어간 제목 {pt}편 — 하루 2편까지 (STYLE 0-4)')
    return W


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('art'); ap.add_argument('ev'); ap.add_argument('--ids', default='')
    ap.add_argument('--out', default='qa_report.json')
    o = ap.parse_args()
    A = json.load(open(o.art, encoding='utf-8'))['values']; ah = A[0]
    E = json.load(open(o.ev, encoding='utf-8'))['values']; eh = E[0]
    ev = {r[0]: dict(zip(eh, r + [''] * (len(eh) - len(r)))) for r in E[1:] if r}
    arts = []
    want = set(filter(None, o.ids.split(',')))
    today = datetime.date.today().isoformat()
    for r in A[1:]:
        d = dict(zip(ah, r + [''] * (len(ah) - len(r))))
        if (want and d['기사ID'] in want) or (not want and d['작성일'].lstrip("'") == today):
            d['ids'] = [x.strip() for x in d['관련 행사ID'].split(',') if x.strip()]
            arts.append(d)
    rep, bad = {}, False
    for a in arts:
        F, W = check(a, ev, None)
        rep[a['기사ID']] = {'fail': F, 'warn': W}
        bad |= bool(F)
        print(f"[{'FAIL' if F else ('WARN' if W else 'OK')}] {a['기사ID']} {a['제목']}")
        for x in F: print('   ✗', x)
        for x in W: print('   △', x)
    dw = day_template(arts)
    rep['_day'] = dw
    for x in dw: print('   [하루치]', x)
    json.dump(rep, open(o.out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
