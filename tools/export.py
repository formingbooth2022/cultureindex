"""시트 덤프(dump/*.json, get_values 결과 그대로) → 사이트 데이터(out/data/*.json) + 포스터 저장.
사용: python3 export.py <dump폴더> <사이트 out 폴더>
- 발행 상태가 '보류'인 호는 내보내지 않음. '보류' 칸에 값이 있는 행사·기사도 뺌.
- 포스터: 저장 경로(Q)가 있으면 그대로, 없으면 KOPIS 원본(P)을 내려받아 posters/<ID>.jpg(가로 600px)로 저장.
  문화정보원(CULT) 썸네일은 여기서 쓰지 않고 photos.json에 출처와 함께 넣음.
"""
import json, re, sys, os, subprocess, io
from PIL import Image

DUMP, OUT = sys.argv[1], sys.argv[2]
V = lambda name: json.load(open(f'{DUMP}/{name}.json'))['values']
def rows(name):
    v = V(name); h = v[0]
    return [dict(zip(h, [x[1:] if isinstance(x, str) and re.match(r"'\d{4}-\d\d-\d\d", x) else x for x in r] + [''] * (len(h) - len(r)))) for r in v[1:] if r and r[0]]

EVT = {}
for r in rows('행사'):
    EVT[(r['행사ID'], r['대상 토요일'].lstrip("'"))] = r
    EVT.setdefault(r['행사ID'], r)
ISS = rows('이번 호'); ART = rows('기사'); HO = rows('호')

def city(r):
    s, c = r['시도'], r['도시']
    if not c: return s
    if s == '서울': return c if c.startswith('서울') else '서울 ' + c
    if s in ('부산', '대구', '인천', '대전', '울산') and c.endswith('구') and not c.startswith(s): return f'{s} {c}'
    return re.sub(r'(특별자치시|광역시|시|군)$', '', c) if len(c) > 2 else c
def region(s): return '광주·전남' if s in ('광주', '전남', '전남광주통합특별시') else s
def age(a):
    if not a or '전체' in a: return 0
    m = re.search(r'(\d+)\s*개월', a)
    if m: return int(m.group(1)) // 12
    m = re.search(r'(\d+)\s*세', a)
    return int(m.group(1)) if m else 0

MISS = set()  # 받지 못한 포스터. 하나라도 있으면 끝에서 오류로 알린다
def poster(r):
    if r.get('저장 포스터 경로'): return r['저장 포스터 경로']
    url = r.get('원본 포스터 URL', '')
    if not url or not r['행사ID'].startswith('KOPIS'): return ''
    rel = f"posters/{r['행사ID']}.jpg"; dst = f'{OUT}/{rel}'
    if not os.path.exists(dst):
        b = subprocess.run(['curl', '-sfL', '--max-time', '40', '--retry', '3', '--retry-all-errors', url], capture_output=True).stdout
        try:
            im = Image.open(io.BytesIO(b)).convert('RGB')
        except Exception:
            MISS.add(r['행사ID']); return ''
        if im.width > 600: im = im.resize((600, round(im.height * 600 / im.width)))
        im.save(dst, quality=84)
    return rel

def kdate(s):
    m = re.match(r"'?(\d{4})-(\d\d)-(\d\d)", s or '');  return f'{int(m[2])}월 {int(m[3])}일' if m else s

def build(no):
    meta = next(h for h in HO if h['호수'] == no)
    items = sorted([r for r in ISS if r['호수'] == no and not r.get('보류')], key=lambda r: int(r['순서']))
    ev, idx = [], {}
    for it in items:
        r = EVT.get((it['행사ID'], meta['발행일'].lstrip("'"))) or EVT.get(it['행사ID'], {})
        t = [x.strip() for x in (r.get('회차 시각') or '').split(',') if x.strip()]
        p = r.get('가격', '')
        pm = int(r['최저가(원)']) if (r.get('최저가(원)') or '').isdigit() else 0
        e = dict(id=it['행사ID'], o=it['기호'], n=it['제목'], h=it['한 줄 제목'], b=it['소개문'],
                 x=it.get('참고 사항', ''), r=region(r.get('시도', '')), c=city(r) if r else '', v=r.get('장소', ''),
                 g=r.get('장르', ''), t=t, e=r.get('종료 시각', ''), d=int(r['길이(분)']) if (r.get('길이(분)') or '').isdigit() else 0,
                 p=p, pm=pm, a=r.get('연령', ''), am=age(r.get('연령', '')), u=r.get('공식·예매 링크', ''),
                 sd=r.get('시작일', ''), ed=r.get('종료일', ''), k=kdate(r.get('수집일', '')), img=poster(r) if r else '',
                 src=r.get('출처', ''))
        e['free'] = e['pm'] == 0 and '무료' in p
        e['why'] = it.get('추천 이유', '')
        e['kid'] = e['am'] <= 5 and bool(e['d']) and e['g'] != '전시'
        idx[e['id']] = len(ev); ev.append(e)
    pick = [idx[it['행사ID']] for it in items if it.get('에디터 추천') == '예']
    arts = []
    xev = []
    def ximg(i):
        if i in idx: return ev[idx[i]]['img']
        x = next((x for x in xev if x['id'] == i), None)
        if x: return x['img']
        r = EVT.get((i, meta['발행일'].lstrip("'")))
        if not r: return ''
        xev.append(dict(id=i, n=re.sub(r'\s*\[.*?\]\s*$', '', r['제목']), img=poster(r), v=r.get('장소', ''), c=city(r), u=r.get('공식·예매 링크', '')))
        return xev[-1]['img']
    for a in [a for a in ART if a['호수'] == no and not a.get('보류')]:
        ids = [x.strip() for x in a['관련 행사ID'].split(',') if x.strip()]
        rel = [idx[x] for x in ids if x in idx]
        imgs = [ximg(x) for x in ids]
        def _nm(i):
            if i in idx: return ev[idx[i]].get('n', '')
            x = next((x for x in xev if x['id'] == i), None)
            return x['n'] if x else ''
        def _norm(t): return re.sub(r"[\s'\"‘’“”·:,.!?()\[\]〈〉《》<>「」\-]|\[[^\]]*\]", '', t or '')
        def _lcs(x, y):
            best = 0
            for k in range(len(x)):
                for m in range(k + best + 1, len(x) + 1):
                    if x[k:m] in y: best = m - k
                    else: break
            return best
        # v6: 대표 이미지는 제목(없으면 본문 첫 문단)에 이름이 가장 많이 겹치는 행사의 포스터
        _tt = _norm(a['제목']) or ''
        # 제목과 맞는 행사가 있는데 그 포스터를 못 받았으면 다른 공연 포스터로 대신하지 않고 비워 둔다
        _all = max(((_lcs(_norm(re.sub(r'\s*\[.*?\]\s*$', '', _nm(i))), _tt), -k, i) for k, i in enumerate(ids)), default=None)
        _lead = imgs[ids.index(_all[2])] if _all and _all[0] >= 3 else (imgs[0] if imgs else '')
        img = a.get('대표 이미지') or _lead
        icon = ev[rel[0]]['o'] if rel else 'gift'
        arts.append(dict(id=a['기사ID'].split('-', 1)[1], s=a['종류'], t=a['제목'], d=a['요약'],
                         b=[p for p in a['본문'].split('\n\n') if p.strip()], ev=rel, img=img, icon=icon, ids=ids,
                         date=a['작성일'].lstrip("'"), at=(a.get('발행 시각') or '').lstrip("'"), fix=[l for l in (a.get('정정 내역') or '').split('\n') if l.strip()],
                         info=[l for l in (a.get('관람 정보') or '').split('\n') if l.strip()],
                         src=[l for l in (a.get('출처') or '').split('\n') if l.strip()]))
    cover = next((a for a in arts if a['id'] == 'cover'), arts[0] if arts else None)
    # 커버 부채: 커버 관련 포스터 → 추천 → 나머지(포스터 있는 것) 순서로 5장
    order = (cover['ev'] if cover else [])
    cimgs = [x for x in xev if x['img'] and cover and x['id'] in cover.get('ids', [])]
    seen, coll = set(), []
    for i in order:
        if i in seen or not ev[i]['img']: continue
        seen.add(i); coll.append([ev[i]['img'], f"{ev[i]['c']} · {ev[i]['n']}"])
        if len(coll) == 5: break
    if no == 'No.01':  # 1호 커버는 이번 호 밖의 호두까기 포스터를 함께 썼음
        coll = [['posters/corset.jpg', '대전 · 유니버설발레단'], ['posters/nc1.jpg', '광주 · 시립발레단'], ['posters/nc2.jpg', '제주 · 서울발레시어터'],
                ['posters/nc3.jpg', '인천 · 정형일 발레 크리에이티브'], ['posters/nc4.jpg', '서울 광진 · 나루아트센터'], ['posters/nc5.jpg', '부산 기장']]
    if not coll and cover: coll = [[x['img'], f"{x['c']} · {x['n']}"] for x in xev if x['img'] and x['id'] in cover['ids']][:5]
    # v5.1: 커버 포스터가 5장보다 적으면 추천작 → 이번 호 나머지 공연 포스터로 채운다(부채 인터랙션용)
    if no != 'No.01':
        have = {c[0] for c in coll}
        for i in list(pick) + list(range(len(ev))):
            if len(coll) >= 5: break
            if 0 <= i < len(ev) and ev[i]['img'] and ev[i]['img'] not in have:
                have.add(ev[i]['img']); coll.append([ev[i]['img'], f"{ev[i]['c']} · {ev[i]['n']}"])
    return dict(no=no, date=meta['발행일'].lstrip("'"), status=meta['발행 상태'], ev=ev, xev=xev, pick=pick, art=arts, coll=coll)

os.makedirs(f'{OUT}/data', exist_ok=True); os.makedirs(f'{OUT}/posters', exist_ok=True)
# 옵션: --only No.04  → 그 호만 만든다. --prev 폴더 → 이미 게시된 feed.json·issues.json을 읽어 합친다.
ONLY = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
PREV = sys.argv[sys.argv.index('--prev') + 1] if '--prev' in sys.argv else None
lst = []; feed = []
for h in HO:
    if h['발행 상태'] == '보류': continue
    if ONLY and h['호수'] != ONLY: continue
    D = build(h['호수'])
    json.dump(D, open(f"{OUT}/data/{h['호수']}.json", 'w'), ensure_ascii=False)
    lst.append(dict(no=h['호수'], date=D['date'], status=D['status'], ev=len(D['ev']), art=len(D['art']),
                    cover=next((a['t'] for a in D['art'] if a['id'] == 'cover'), '')))
    for a in D['art']:
        feed.append(dict(id=h['호수'] + '-' + a['id'], no=h['호수'], aid=a['id'], s=a['s'], t=a['t'], d=a['d'], img=a['img'], at=a['at'] or a['date']))
    print(h['호수'], len(D['ev']), '편', len(D['art']), '기사', '포스터', sum(1 for e in D['ev'] if e['img']), '추천', D['pick'])
if PREV:
    pf = json.load(open(f'{PREV}/feed.json')).get('items', []); pi = json.load(open(f'{PREV}/issues.json')).get('issues', [])
    built = {x['no'] for x in lst}
    feed = [x for x in pf if x['no'] not in built] + feed
    lst = sorted([x for x in pi if x['no'] not in built] + lst, key=lambda x: x['date'])
feed.sort(key=lambda x: x['at'], reverse=True)
json.dump(dict(updated=max((x['at'] for x in feed), default=''), items=feed), open(f'{OUT}/data/feed.json', 'w'), ensure_ascii=False)
json.dump(dict(current=lst[-1]['no'], issues=lst), open(f'{OUT}/data/issues.json', 'w'), ensure_ascii=False)
if MISS:
    sys.exit('포스터를 받지 못한 공연이 있다. 발행하지 말고 다시 실행한다: ' + ', '.join(sorted(MISS)))
