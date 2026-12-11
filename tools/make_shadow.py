#!/usr/bin/env python3
"""tools/shadow/*.tsv → assets/shadow_data.js (v2.42 발표 쉐도잉)

TSV 열: rec  sp  ss  g  aug  e  k
  rec 녹음 번호 · sp 연사 · ss 세션 · g 기능(open motive method result flow close qa chair)
  aug 1 = 녹음이 잘려 학회 프로그램(제목·저자·초록)으로 보강한 문장
id 는 녹음 번호 + 영어 문장 해시 → 줄 순서를 바꾸거나 문장을 더해도 '외움' 표시가 유지된다
(영어 문장을 고치면 그 문장만 새 문장으로 본다).
"""
import csv, glob, hashlib, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SETS = [('h26', 'Humanoids 2026 발표')]
GROUPS = ['open', 'motive', 'method', 'result', 'flow', 'close', 'qa', 'chair']

def load(set_id):
    items, seen = [], set()
    for path in sorted(glob.glob(os.path.join(ROOT, 'tools', 'shadow', set_id + '_*.tsv'))):
        with open(path, encoding='utf-8') as f:
            for row in csv.DictReader(f, delimiter='\t'):
                e, k = row['e'].strip(), row['k'].strip()
                g = row['g'].strip()
                if g not in GROUPS: sys.exit('%s: 알 수 없는 기능 %r' % (path, g))
                if not e or not k: sys.exit('%s: 빈 문장' % path)
                i = '%s-%s-%s' % (set_id, row['rec'].strip(), hashlib.sha1(e.encode('utf-8')).hexdigest()[:6])
                if i in seen: continue
                seen.add(i)
                items.append({'id': i, 'g': g, 'e': e, 'k': k, 'sp': row['sp'].strip(), 'ss': row['ss'].strip(),
                              'rec': row['rec'].strip(), 'aug': 1 if row['aug'].strip() == '1' else 0})
    return items

out = []
for sid, title in SETS:
    out.append({'id': sid, 'title': title, 'items': load(sid)})
def dump(s):
    rows = ',\n'.join('  ' + json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in s['items'])
    return '{"id":%s,"title":%s,"items":[\n%s\n]}' % (json.dumps(s['id']), json.dumps(s['title'], ensure_ascii=False), rows)
js = ('// 자동 생성: python3 tools/make_shadow.py (원본 tools/shadow/*.tsv) — 직접 고치지 마세요\n'
      'window.SHADOW_SETS = [' + ',\n'.join(dump(s) for s in out) + '];\n')
with open(os.path.join(ROOT, 'assets', 'shadow_data.js'), 'w', encoding='utf-8') as f: f.write(js)
for s in out:
    n = len(s['items']); a = sum(x['aug'] for x in s['items'])
    print('%s: %d문장 (원문 %d · 보강 %d)' % (s['id'], n, n - a, a))
