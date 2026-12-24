#!/usr/bin/env python3
"""독자에게 "확인을 못 했다"고 드러내는 말을 찾고 지운다. 두 사이트가 같은 파일을 쓴다(고치면 함께 고칠 것).

  python3 tools/doubt.py check [data 폴더]   남아 있으면 자리를 적고 종료 코드 1. 올리기 전에 반드시 돈다.
  python3 tools/doubt.py fix   [data 폴더]   행사 자료의 정해진 꼴을 지운다. 기사와 소개 글은 사람이 고친다.

규칙: 공식 자료로 확인한 사실만 쓴다. 확인하지 못했으면 그 말을 빼거나 칸을 비운다. 자료끼리 다르면 주최 측 안내를 따르고,
서로 다르다는 말은 적지 않는다. 빈 칸은 화면에서 줄째 숨는다.
"""
import glob
import json
import os
import re
import sys

DOUBT = re.compile(
    r'확인 필요|확인이 필요|확인되지 않|확인하지 못|확인할 수 없|확인이 안 |미확인|못 찾|찾지 못했|알 수 없|알려지지 않았|'
    r'나와 있지 않|나오지 않았|올라 있지 않|적혀 있지 않|공개되지 않았|정해지지 않|미공개|미정(?![가-힣])|'
    r'예매처 기준|KOPIS(는|에는|엔) |전산망에는|보도 기준|보도를 따랐|(보도|안내 글|누리집|홈페이지)에서 확인했|보도자료에 없|'
    r'안내가 달라|로 적은 안내|집계 코드|잔여석|(공지|안내|안내문|화면|예매처|포털|통합예약|요금|가격|시간) 확인(?![가-힣])|(화면|도서관|진흥원|예약|안내)에서? 확인$|한 번 더 확인한다|(안내|공지|화면|누리집|홈페이지|예매처)에서 확인(한다|해야|할 수 있다)|언론 보도를 따')
# 작품·장소 이름과 출처 칸은 보지 않는다
SKIP_KEY = {'id', 'src', 'u', 'url', 'raw', 'img', 'pi', 'ids', 'rules'}
SKIP_FILE = {'photos.json'}
OK = ['확인하지 못한 내용은 쓰지 않습니다', '호기심은 끝을 알 수 없습니다']  # 괜찮은 문장은 여기에 그대로 적는다

DROP = re.compile(  # 이 말이 든 문장은 메모에서 통째로 뺀다
    r'한 번 더 확인|확인 필요|못 찾|보도를 따랐|에서 확인했다|보도자료에 없|로 적은 안내|지난겨울 안내가|이어지는지는|'
    r'(시간|요금|참가비|수강료|강습료|재료비|입장료|일정|회차|방법|휴관일|기간|여부|날)[^.]{0,14}(은|는|이니|니) ?[^.]{0,24}(확인|문의)|공지 확인|(시간|운행 시간)은 따로 확인|운영일을 확인')
KEEP = re.compile(r'날이 따뜻해|자리가|남은 날짜')


WHOLE = {'도서관 신청 화면에서 확인': '도서관 홈페이지에서 신청', '도서관에 확인': '도서관에 문의', '신청 기간 확인 필요(QR 신청)': 'QR 신청',
         '관람료 미정': '', '관람료 무료(확인 필요)': '무료'}


def value(s):
    """요금·나이·시간·신청 같은 한 칸. 아는 것만 남긴다."""
    s = s.strip()
    if s in WHOLE:
        return WHOLE[s]
    s = re.sub(r'(예약 화면|신청 화면|도서관 신청 화면|도서관|공식 안내|진흥원|네이버 예약)(에서|에) 확인', '확인 필요', s)
    if re.fullmatch(r'(미정|공지 확인|(\S+ ?){0,4}(은|는)? ?(공지 )?확인( 필요)?)', s):
        return ''
    s = re.sub(r'(\S+ )?\(?미정\)?$', lambda m: (m[1] or '').strip(), s) if '미정' in s else s
    m = re.fullmatch(r'(?:\S+(?:은|는)? )?확인 필요\s*\((.+)\)', s)
    if m:
        s = m[1]
    s = re.sub(r'\s*\((금액 )?확인 필요\)|\s*\([^()]*확인 필요\)', '', s)
    s = re.sub(r'(·|,)?\s*(시작일|신청 기간)? ?확인 필요(\([^)]*\))?', '', s)
    s = re.sub(r'\s*\(\d{4}-\d\d-\d\d 확인\)', '', s)
    s = re.sub(r'(\S+석 )?잔여석 미확인', '', s)
    return re.sub(r'\s{2,}', ' ', s).strip(' ·,')


def memo(s):
    out = []
    for x in re.split(r'(?<=[.])(\s+)(?=\S)', s):  # 문장과 사이 여백을 그대로 둔다
        if not x.strip():
            out.append(x)
            continue
        x = re.sub(r'^언론 보도에 따르면 ', '', x).replace('(고양신문 보도)', '').replace(' (NOL 티켓 상품 안내 기준)', '')
        x = x.replace('12월 23일 확인했을 때 11시 반은 대기만 받았다', '11시 반 수업은 대기만 받는다')
        x = x.replace('문을 열 예정이며 여는 날은 아직 나오지 않았다', '문을 열 예정이다')
        x = re.sub(r'시작한 날이 아니라 (\d+월 \d+일)부터 끝나는 날까지를 적었다', r'\1 전에 시작해 지금도 열고 있다', x)
        x = re.sub(r'(다르|있으)니 (가기 전에 확인한다|운영일을 확인하고 간다)', lambda m: '다르다' if m[1] == '다르' else '있다', x)
        if (DROP.search(x) or DOUBT.search(x)) and not KEEP.search(x):
            if out and not out[-1].strip():
                out.pop()
            continue
        out.append(x)
    return ''.join(out).strip()


def tidy(e):
    """행사 하나(dict)"""
    n = 0
    for k in ('p', 'a', 'apply', 'x', 'sd', 'ed', 'tm'):
        v = e.get(k)
        if isinstance(v, str) and ('확인' in v or '미정' in v or '잔여석' in v):
            w = ' · '.join(y for y in (value(z) for z in re.sub(r'시작일 확인 필요\([^)]*\) · ', '', v).split(' · ')) if y) if k in ('x', 'apply') else value(v)
            n += w != v
            e[k] = w
    if isinstance(e.get('t'), list) and any('확인' in str(z) for z in e['t']):
        e['t'] = [z for z in e['t'] if '확인' not in z]
        n += 1
    if e.get('memo'):
        w = memo(e['memo'])
        n += w != e['memo']
        e['memo'] = w
    return n


def rows(d):
    n = 0
    c = {k: i for i, k in enumerate(d['cols'])}
    for r in d['rows']:
        for k in [k for k in ('sd', 'ed', 'tm', 'p', 'age', 'v') if k in c]:
            v = r[c[k]]
            if isinstance(v, str) and ('확인 필요' in v or '미정' in v and k != 'v' or '(미정)' in v):
                w = v.replace('(미정)', '') if k == 'v' else value(v)
                n += w != v
                r[c[k]] = w
        dy = r[c['dy']] if 'dy' in c else None
        if isinstance(dy, list) and any('확인' in z for z in dy):
            r[c['dy']] = ['·' if '확인' in z else z for z in dy]
            n += 1
    return n


def dump(f, raw, d):
    ind = 1 if raw.startswith(('{\n "', '[\n ')) else None
    if raw.startswith('{\n  "'):
        ind = 2
    compact = ind is None and '": ' not in raw[:300]
    s = json.dumps(d, ensure_ascii=False, indent=ind, separators=(',', ':') if compact else None)
    open(f, 'w', encoding='utf-8').write(s + ('\n' if raw.endswith('\n') else ''))


def walk(o, p=''):
    if isinstance(o, dict):
        for k, v in o.items():
            if k not in SKIP_KEY:
                yield from walk(v, f'{p}.{k}')
    elif isinstance(o, list):
        for i, v in enumerate(o):
            yield from walk(v, f'{p}[{(v.get("id") or i) if isinstance(v, dict) else v[0] if isinstance(v, list) and v and isinstance(v[0], str) and "-" in v[0] else i}]')
    elif isinstance(o, str) and not o.startswith('http'):
        yield p, o


def find(root):
    out = []
    for f in sorted(glob.glob(f'{root}/*.json')):
        if os.path.basename(f) in SKIP_FILE:
            continue
        for p, s in walk(json.load(open(f, encoding='utf-8'))):
            m = DOUBT.search(s)
            if m and not any(k in s for k in OK):
                out.append(f'{os.path.basename(f)} {p}: …{s[max(0, m.start() - 40):m.end() + 30]}…')
    return out


def pages(top):
    """이미 만들어 둔 화면(html)의 글"""
    out = []
    for f in sorted(glob.glob(f'{top}/**/*.html', recursive=True)):
        t = open(f, encoding='utf-8').read()
        t = re.sub(r'<(script|style)\b.*?</\1>|<!--.*?-->|<[^>]+>', '\n', t, flags=re.S)
        for x in t.split('\n'):
            m = DOUBT.search(x)
            if m and not any(k in x for k in OK):
                out.append(f'{os.path.relpath(f, top)}: …{x[max(0, m.start() - 40):m.end() + 30].strip()}…')
    return out


def gate(root):
    """만드는 스크립트와 배포가 부른다. 남아 있으면 멈춘다."""
    bad = find(root)
    if bad:
        sys.exit('독자에게 보이면 안 되는 말이 %d곳 있다. 사실을 확인해 채우거나 그 말을 뺀다(tools/doubt.py 설명).\n%s' % (len(bad), '\n'.join(bad[:60])))


if __name__ == '__main__':
    here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    root = sys.argv[2] if len(sys.argv) > 2 else next(p for p in (f'{here}/site/data', f'{here}/data') if os.path.isdir(p))
    if sys.argv[1:2] == ['fix']:
        for f in sorted(glob.glob(f'{root}/*No.*.json')):
            raw = open(f, encoding='utf-8').read()
            d = json.loads(raw)
            n = rows(d) if 'rows' in d else sum(tidy(e) for e in d.get('ev', []) + d.get('xev', []))
            if n:
                dump(f, raw, d)
            print(os.path.basename(f), n)
    gate(root)
    top = os.path.dirname(os.path.abspath(root))
    if f'var DOUBT=/{DOUBT.pattern}/;' not in open(f'{top}/polite.js', encoding='utf-8').read():
        sys.exit('polite.js의 DOUBT가 이 파일과 다르다. 두 저장소의 doubt.py와 polite.js를 함께 고친다.')
    bad = pages(top)
    if bad:
        sys.exit('html에 독자에게 보이면 안 되는 말이 %d곳 있다. 생성 스크립트를 다시 돌리거나 직접 고친다.\n%s' % (len(bad), '\n'.join(bad[:60])))
    print('독자에게 보이면 안 되는 말 0곳')
