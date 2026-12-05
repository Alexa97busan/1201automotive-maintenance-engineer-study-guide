"""이론 데이터(data/theory/ch*.json)의 캡션 달린 그림 → 그림 카드 위젯용 data/figcards.json.
이름(name)은 캡션에서 ':'·'(' 앞부분. 중복 그림·이름 없는 것은 뺀다."""
import json, glob, re
out, seen = [], set()
for f in sorted(glob.glob('data/theory/ch*.json'), key=lambda p: int(re.findall(r'\d+', p)[0])):
    d = json.load(open(f))
    for s in d['sections'].values():
        for im in s.get('images', []):
            cap = (im.get('caption') or '').strip()
            if not cap or im['path'] in seen: continue
            name = re.split(r'[:：(（]', cap)[0].strip(' -—·')
            if not (2 <= len(name) <= 30): continue
            seen.add(im['path'])
            out.append({'img': im['path'], 'name': name, 'cap': cap, 'sec': s['section_id'], 'title': s['title'].split('—')[0].strip()})
json.dump(out, open('data/figcards.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), len({o['name'] for o in out}))
