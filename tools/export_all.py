#!/usr/bin/env python3
"""'컬처 인덱스 데이터' 시트의 행사 탭에서 site/data/all_No.xx.json을 만든다.

사용법:
  python3 tools/export_all.py 시트.xlsx No.03            # 빠진 행만 더하고, 비어 있는 칸만 채운다
  python3 tools/export_all.py 시트.xlsx No.03 --dry-run  # 저장하지 않고 결과만 본다
  python3 tools/export_all.py 시트.xlsx No.04 --date 2027-01-02  # 파일이 없는 새 호를 만든다

시트.xlsx는 구글 시트를 '파일 > 다운로드 > Microsoft Excel'로 받은 파일이다.

예전 생성기는 날짜 칸을 글자로만 비교했다. 시트가 '2026-12-26'을 날짜 형식으로 바꿔 두면
'2026. 12. 26'로 읽혀 그 행이 아무 알림 없이 빠졌고, 그렇게 미술관 전시 53건이 빠진 적이 있다.
그래서 xlsx를 직접 읽어 날짜·시각 칸을 모두 같은 글자 형식으로 맞추고, 뺀 행은 이유별로 센다.
"""
import argparse
import collections
import datetime as dt
import difflib
import html
import json
import pathlib
import re
import doubt

SITE = pathlib.Path(__file__).resolve().parent.parent / 'site' / 'data'
COLS = ['id', 'src', 't', 'g', 'sd', 'ed', 'r', 'v', 'tm', 'p', 'pm', 'age', 'u', 'dy', 'c', 'pi']
WD = '월화수목금토일'
REGION = {'전남광주통합특별시': '광주·전남', '광주': '광주·전남', '전남': '광주·전남', '광주광역시': '광주·전남'}


def cell(x):
    """시트 칸 하나를 글자로. 날짜는 2026-12-26, 시각은 10:00 형식."""
    if x is None:
        return ''
    if isinstance(x, dt.datetime):
        return x.strftime('%Y-%m-%d')
    if isinstance(x, dt.date):
        return x.isoformat()
    if isinstance(x, dt.time):
        return x.strftime('%H:%M')
    if isinstance(x, float) and x.is_integer():
        return str(int(x))
    s = str(x).lstrip("'").strip()
    m = re.fullmatch(r'(\d{4})[.\-/]\s*(\d{1,2})[.\-/]\s*(\d{1,2})\.?', s)
    if m:
        return '%s-%02d-%02d' % (m[1], int(m[2]), int(m[3]))
    m = re.fullmatch(r'(\d{1,2}):(\d{2}):00', s)
    return '%02d:%s' % (int(m[1]), m[2]) if m else s


def known(s):
    return '' if s == '-' else doubt.value(s)


def closed_days(memo, week):
    """메모의 '휴관: 매주 월요일, ...'에서 이번 주에 쉬는 날의 번호를 얻는다."""
    m = re.search(r'휴관:\s*(.*)$', memo)
    out = set()
    if not m:
        return out
    note = m[1]
    w = re.search(r'매주 ([월화수목금토일])요일', note) or re.match(r'([월화수목금토일](?:·[월화수목금토일])*)요일', note)
    if w:
        out |= {WD.index(d) for d in w[1].split('·')}
    for a, b in re.findall(r'(\d{4}-\d\d-\d\d)(?:~(\d{4}-\d\d-\d\d))?', note):
        out |= {i for i, d in enumerate(week) if a <= d <= (b or a)}
    if re.search(r'(?<!\d)1월 1일|신정', note):
        out |= {i for i, d in enumerate(week) if d.endswith('-01-01')}
    return out


def schedule(r, week):
    """요일별 시각 일곱 칸. ''은 없는 날, '·'은 열지만 시각을 모르는 날."""
    g, s, e, tm = r[3], known(r[4]), known(r[5]), known(r[9])
    if r[23].count('|') == 6:
        dy = ['·' if d.strip() == '확인 필요' else d.strip() for d in r[23].split('|')]
        if any(dy):
            return dy
    if s and s == e:
        return [(tm or '·') if d == s else '' for d in week]
    if g == '전시' and s:
        end = known(r[10])
        hours = '%s~%s' % (tm, end) if re.fullmatch(r'\d\d:\d\d', tm) and end else tm if '~' in tm else ''
        off = closed_days(r[22], week)
        return ['' if not s <= d <= (e or '9') else '휴관' if i in off else (hours or '·')
                for i, d in enumerate(week)]
    if r[23].count('|') == 6:
        return [''] * 7
    # 여러 날 하는 행사는 요일별 시각을 모르면 기준 토요일에만 표시한다
    return [''] * 5 + [(tm or '·') if (not s or s <= week[5]) and (not e or week[5] <= e) else '', '']


def skip_reason(r, week):
    t = r[2]
    if any(k in t for k in ('대관', '공모', '모집', '지원사업')):
        return '모집·대관'
    if r[1] == '서울공공예약' and (re.search('키즈카페|단체예약|치유의 숲길|치유의숲길', t) or re.match(r'\[(예약마감|접수종료|예약일시중지|마감)', r[22])):
        return '예약마감·키즈카페·단체 예약'
    s, e = known(r[4]), known(r[5])
    if (e and e < week[0]) or (s and s > week[6]):
        return '이번 주가 아님'
    return ''


def to_row(r, week):
    region = REGION.get(r[6], r[6])
    tm, end = known(r[9]), known(r[10])
    if r[3] == '전시' and re.fullmatch(r'\d\d:\d\d', tm) and end:
        tm = '%s~%s' % (tm, end)
    price = known(r[13])
    link = r[17] if r[17].startswith(('http://', 'https://')) else ''
    pic = r[15].replace('http://', 'https://') if r[15].startswith('http') else ''
    return [r[0], r[1], html.unescape(r[2]), r[3] or '기타', known(r[4]), known(r[5]), region, r[8].replace('(미정)', ''), tm, known(r[12]),
            int(price) if price.isdigit() else None, known(r[14]), link, schedule(r, week), r[7], pic]


def norm(t):
    return re.sub(r'[^0-9a-z가-힣]', '', re.sub(r'^\s*(\[[^\]]*\]\s*)+', '', t.lower()))


def place(v):
    return norm(re.sub(r'\s*[\[(].*', '', v))[:4]


def is_same(a, b):
    """출처만 다른 같은 행사인지. 장소와 기간이 같고 제목 하나가 다른 하나에 들어 있을 때만."""
    if place(a[7]) != place(b[7]):
        return False
    x, y = norm(a[2]), norm(b[2])
    if x == y:
        return True
    if a[4:6] != b[4:6]:
        return False
    x, y = (re.sub(r'사단법인|20\d\d|크리스마스|콘서트|공연', '', t) for t in (x, y))
    n = min(len(x), len(y))
    if n < 6:
        return x == y
    hit = difflib.SequenceMatcher(None, x, y, autojunk=False).find_longest_match(0, len(x), 0, len(y)).size
    return hit >= max(6, n * 0.6)


def read_sheet(path):
    import openpyxl
    ws = openpyxl.load_workbook(path, read_only=True, data_only=True)['행사']
    rows = [[cell(x) for x in r] for r in ws.iter_rows(values_only=True)]
    return [(r + [''] * 24)[:24] for r in rows[1:] if r and r[0]]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('xlsx')
    ap.add_argument('no')
    ap.add_argument('--date', help='새 호의 토요일 날짜. 목록 파일이 아직 없을 때만 쓴다')
    ap.add_argument('--dry-run', action='store_true')
    a = ap.parse_args()
    path = SITE / ('all_%s.json' % a.no)
    if path.exists():
        data = json.loads(path.read_text(encoding='utf-8'))
    else:
        if not a.date:
            ap.error('%s이 없다. 새 호라면 --date로 토요일 날짜를 준다' % path.name)
        sat = dt.date.fromisoformat(a.date)
        week = [(sat + dt.timedelta(i - 5)).isoformat() for i in range(7)]
        data = {'no': a.no, 'date': a.date, 'cols': COLS, 'week': week, 'rows': []}
    assert data['cols'] == COLS
    week, rows = data['week'], data['rows']
    ids = {r[0]: r for r in rows}
    places = collections.defaultdict(list)
    for r in rows:
        places[place(r[7])].append(r)
    count, added = collections.Counter(), []
    for raw in read_sheet(a.xlsx):
        if raw[19] != data['date']:
            continue
        why = skip_reason(raw, week)
        if why:
            count['뺌: ' + why] += 1
            continue
        new = to_row(raw, week)
        if not any(new[13]):
            count['뺌: 이번 주 일정 없음'] += 1
            continue
        old = ids.get(new[0]) or next((r for r in places[place(new[7])] if is_same(r, new)), None)
        if old is None:
            rows.append(new)
            ids[new[0]] = new
            places[place(new[7])].append(new)
            added.append(new)
            continue
        for i in (8, 9, 11, 12, 14, 15):
            if not old[i] and new[i]:
                old[i] = new[i]
                count['빈칸 채움: ' + COLS[i]] += 1
        if old[10] is None and new[10] is not None and old[9] == new[9]:
            old[10] = new[10]
    for r in added:
        print('+', r[3], r[2][:40], '|', r[7][:20], r[4], r[5], '|'.join(r[13]))
    for k, n in sorted(count.items()):
        print(k, n)
    print('더함', len(added), '전체', len(rows))
    if not a.dry_run:
        path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


if __name__ == '__main__':
    main()
