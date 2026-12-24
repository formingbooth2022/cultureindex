#!/usr/bin/env python3
"""목록용 작은 포스터를 만든다.

site/data/all_No.xx.json 의 KOPIS 공연 가운데 원본 포스터 주소(pi)가 있는 것을 내려받아
site/thumbs/<행사ID>.webp (가로 640px(원본이 작으면 원본 크기))로 저장한다. 이미 있는 파일은 건너뛴다.
KOPIS 공연만 다룬다(다른 기관 사진은 이용 조건을 따로 확인해야 한다).

사용: python3 tools/thumbs.py site No.03
받지 못한 포스터가 있으면 목록을 출력하고 종료 코드 1로 끝난다.
"""
import io, json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
import doubt

W = 640
ROOT, NOS = sys.argv[1], sys.argv[2:]
doubt.gate(f'{ROOT}/data')
os.makedirs(f'{ROOT}/thumbs', exist_ok=True)


def fetch(job):
    eid, url = job
    dst = f'{ROOT}/thumbs/{eid}.webp'
    if os.path.exists(dst):
        return eid, True
    big = f'{ROOT}/posters/{eid}.jpg'
    if os.path.exists(big):
        raw = open(big, 'rb').read()
    else:
        raw = subprocess.run(['curl', '-sfL', '--max-time', '40', '--retry', '5', '--retry-all-errors', url], capture_output=True).stdout
    try:
        im = Image.open(io.BytesIO(raw)).convert('RGB')
    except Exception:
        return eid, False
    w = min(W, im.width)  # 원본보다 크게 늘리지 않는다
    im = im.resize((w, max(1, round(im.height * w / im.width))), Image.LANCZOS)
    im.crop((0, 0, w, min(im.height, w * 3 // 2))).save(dst, quality=78)
    return eid, True


jobs = {}
for no in NOS:
    A = json.load(open(f'{ROOT}/data/all_{no}.json'))
    for row in A['rows']:
        r = dict(zip(A['cols'], row))
        if r['id'].startswith('KOPIS-') and r.get('pi'):
            jobs[r['id']] = r['pi']
with ThreadPoolExecutor(6) as ex:
    res = list(ex.map(fetch, jobs.items()))
bad = [i for i, ok in res if not ok]
print(f'작은 포스터 {len(res) - len(bad)}/{len(res)}장')
if bad:
    sys.exit('받지 못함: ' + ', '.join(bad))
