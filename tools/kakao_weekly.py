#!/usr/bin/env python3
"""컬처 인덱스 — 화요일 카카오톡 채널 메시지 초안 생성기 (지역별)

사용법:
  python3 tools/kakao_weekly.py site/data No.03 out/kakao_No.03
  → out/kakao_No.03/<지역>.txt 와 index.csv(지역별 이번 호 편수·전체 편수·무료 편수)

원칙
- 이번 호에 실린 행사(No.xx.json)에서 지역마다 최대 3편, 그 지역 전체 목록(all_No.xx.json) 편수·무료 편수를 붙인다.
- 문구는 시트·데이터에 있는 사실만. '매진' 같은 성과 표현, 과장 표현 금지.
- 브랜드 메시지는 광고성 메시지라 (광고) 표기와 수신거부 안내를 넣는다. 최종 형식은 발송 대행사·카카오 기준으로
  하윤님이 확인한다 — 확인 필요.
- 이 스크립트는 발송하지 않는다. 텍스트만 만든다.
"""
import csv, json, os, sys
from datetime import date

SITE = 'https://cultureindex.co.kr'


def dlabel(s):
    d = date.fromisoformat(s)
    return f"{d.month}월 {d.day}일 {'월화수목금토일'[d.weekday()]}요일"


def price(e):
    if e.get('free') or e.get('pm') == 0:
        return '무료'
    return f"{e['pm']:,}원부터" if isinstance(e.get('pm'), int) else (e.get('p') or '가격 확인')


def main(data, no, outdir):
    d = json.load(open(f'{data}/{no}.json', encoding='utf-8'))
    allr = json.load(open(f'{data}/all_{no}.json', encoding='utf-8'))
    cols = allr['cols']
    rows = [dict(zip(cols, r)) for r in allr['rows']]
    os.makedirs(outdir, exist_ok=True)
    pick = set(d.get('pick') or [])
    regs = sorted({e['r'] for e in d['ev'] if e.get('r')})
    out = []
    for r in regs:
        ev = [e for e in d['ev'] if e.get('r') == r]
        ev.sort(key=lambda e: (e['id'] not in pick, not e.get('free')))
        ev = ev[:3]
        tot = [x for x in rows if x.get('r') == r]
        free = [x for x in tot if x.get('pm') == 0 or '무료' in (x.get('p') or '')]
        lines = []
        for e in ev:
            t = (e.get('t') or [''])[0]
            lines.append(f"· {e['h']}\n  {e.get('v') or e.get('c')} · {t + ' · ' if t else ''}{price(e)}")
        msg = (f"(광고) 컬처 인덱스 {no}\n{dlabel(d['date'])}, {r}에서 볼 만한 무대\n\n" + '\n\n'.join(lines) +
               f"\n\n이번 토요일 {r}에서 열리는 공연·전시는 모두 {len(tot)}편(무료 {len(free)}편)이에요. 사이트의 '이번 주 전체'에서 지역을 고르면 다 볼 수 있어요.\n"
               f"{SITE}/?reg={r}\n\n일정·가격은 바뀔 수 있어요. 예매 전에 공식 안내를 확인해 주세요.\n수신거부: 채널 차단 또는 채널 홈 > 수신 설정")
        open(os.path.join(outdir, f"{r.replace('·', '-')}.txt"), 'w', encoding='utf-8').write(msg)
        out.append([r, len(ev), len(tot), len(free)])
    with open(os.path.join(outdir, 'index.csv'), 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f)
        w.writerow(['지역', '메시지에 실은 편수', '그 지역 전체 편수', '무료 편수'])
        w.writerows(out)
    print(f'{len(out)}개 지역 메시지 생성 → {outdir}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3])
