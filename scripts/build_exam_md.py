"""모의고사 마크다운(Part 1 문제지 + Part 2 정답 표) → 특별 회차 JSON (data/exam_<id>.json)

python3 scripts/build_exam_md.py <md 파일> <id> "<제목>" <날짜 YYYY-MM-DD>
예) python3 scripts/build_exam_md.py ~/Documents/자동차산업기사\\ 모의고사/모의고사_1회.md 1204-1 "12월 4일 시험 1회" 2026-12-04

문항 형식 자동 판별: ①O ②X → ox, '- ① 왼쪽 • • 오른쪽' → match, 보기 4개 → mc, 표·'구하시오' → calc, 나머지 → short.
단답·계산형 정답 판정용 accept 정규식은 정답 칸(괄호 속 다른 이름 포함)과 SYN 동의어에서 만든다.
"""
import json, re, sys, difflib

CIRC = '①②③④⑤'
# 단답형 동의어(띄어쓰기·괄호 제거, 소문자 비교). 정답 칸의 첫 단어를 키로.
SYN = {
    'ckps': ['ckps', 'ckp', '크랭크각센서', '크랭크포지션센서', '크랭크샤프트포지션센서', '크랭크각'],
    '람다센서': ['람다센서', '산소센서', 'o2센서', '광역산소센서', '람다', 'uego'],
    '유온센서': ['유온센서', 'ots', '오일온도센서', '유온'],
    '프로토콜': ['프로토콜', 'protocol'],
    '실린더바이패스': ['실린더바이패스'],
    '휠홉': ['휠홉', 'wheelhop', '휠호프'],
    '트리플압력스위치': ['트리플압력스위치', '트리플스위치', '트리플'],
    '블로바이가스': ['블로바이가스', '블로바이', 'blowby'],
    '토션바식': ['토션바식', '토션바', 'torsionbar'],
    '핀서모센서': ['핀서모센서', '핀서모', '핀써모', 'finthermo', '증발기온도센서'],
    '스로틀플랩': ['스로틀플랩', '스로틀밸브', 'etc', 'acv'],
    '롤오버밸브': ['롤오버밸브', '롤오버'],
    '파워모스펫': ['파워모스펫', '모스펫', 'mosfet', 'powermosfet'],
    '토크센서': ['토크센서', '조향토크센서', '토크'],
    '차압센서': ['차압센서', '차압', 'dps'],
}


def clean(s):
    s = s.replace('&nbsp;', ' ').replace('**', '').replace('`', '')
    s = re.sub(r'\(\s{2,}\)', '(\u3000\u3000\u3000\u3000)', s)  # 빈칸 괄호는 넓게 유지
    s = re.sub(r'\*\(([^*]*)\)\*', r'(\1)', s)
    s = re.sub(r'(?<!\*)\*([^*\n]+)\*(?!\*)', r'\1', s)
    return re.sub(r'[ \t]+', ' ', s).strip()


def tex(s):
    for _ in range(3):  # 안쪽부터: \text{} 등 → 기호 → 분수
        s = re.sub(r'\\(?:text|mathbf|mathrm|boldsymbol)\{([^{}]*)\}', r'\1', s)
    for a, b in ((r'\times', '×'), (r'\Omega', 'Ω'), (r'\,', ' '), (r'\cdot', '·'), (r'\%', '%'), (r'\approx', '≈'), (r'\div', '÷'), ('\\sqrt', '√'),
                 (r'\leq', '≤'), (r'\geq', '≥'), (r'\le', '≤'), (r'\ge', '≥'), (r'\Rightarrow', '⇒'), (r'\rightarrow', '→'), (r'\pi', 'π'), (r'\Delta', 'Δ'),
                 (r'\eta', 'η'), (r'^\circ', '°'), (r'\circ', '°'), (r'\quad', ' '), (r'\\;', ' '), (r'\left', ''), (r'\right', '')):
        s = s.replace(a, b)
    par = lambda x: '(' + x.strip() + ')' if re.search(r'[+\-×÷/]', x) else x.strip()   # 연산이 들어 있을 때만 괄호
    for _ in range(3):
        s = re.sub(r'\\d?frac\{([^{}]*)\}\{([^{}]*)\}', lambda m: par(m.group(1)) + ' ÷ ' + par(m.group(2)), s)
    s = re.sub(r'_\{([^{}]*)\}', r'\1', s)
    s = re.sub(r'\^\{?2\}?', '²', s); s = re.sub(r'\^\{?3\}?', '³', s); s = re.sub(r'_\{?2\}?', '₂', s)
    return s.replace('$', '')


def nrm(s):
    return re.sub(r'[\s()（）·,\-]', '', s.lower())


KOR = '가나다라마'
OPT_RE = re.compile(r'(?:^|\s)(?:([' + CIRC + r'])|([가나다라마])\.|([1-5])\.)\s*')


def is_opt(t):
    return t[:1] in CIRC or bool(re.match(r'^[가나다라마]\.\s', t)) or bool(re.match(r'^[1-5]\.\s', t))


def split_inline(line):
    # 첫 보기와 같은 종류의 번호에서만 나눈다 ('된 다.' 의 '다.' 를 보기로 읽지 않게)
    mark = '[' + CIRC + ']' if line[:1] in CIRC else r'[가나다라마]\.' if line[:1] in '가나다라마' else r'[1-5]\.'
    return [clean(x) for x in re.split(r'(?:^|\s)' + mark + r'\s*', line)[1:]]

# 책 단원(0~10장) 자동 분류: 단원·오답 풀이에서 단원별로 고를 수 있게 q['ch'] 를 붙인다.
CH_KW = {
'1':['자동변속','변속기','토크컨버터','토크 컨버터','스테이터','댐퍼클러치','댐퍼 클러치','클러치포인트','클러치 포인트','킥다운','라인압','유온','tcu','tcm','변속비','솔레노이드','펌프 임펠러','터빈','스톨','인히비터','원웨이','pcsv','변속패턴','변속 패턴','유성기어'],
'2':['현가','쇽업소버','쇼크업','쇼크','스프링','ecs','차고','셀프레벨','에어 서스','에어서스','롤링','피칭','바운싱','요잉','스프링 아래','토션','판스프링','스태빌','휠 홉','휠홉','리어 뷰','공기 스프링','레벨라이저','릴레이 밸브','브레이크 챔버','공기 탱크'],
'3':['조향','mdps','파워스티어','핸들','타이로드','킥백','시미','캠버','캐스터','토인','얼라이먼트','휠 얼라인','eps','파워벨트','스티어링','랙'],
'4':['제동','브레이크','abs','ebd','esc','esp','tcs','휠 스피드','휠스피드','wss','hecu','hcu','부스터','마스터 실린더','캘리퍼','패드','주차 브레이크','epb','제동력','vdc'],
'5':['디젤','커먼레일','crdi','인젝터','dpf','scr','요소수','egr','예열','글로우','레일압','고압펌프','저압펌프','예비분사','파일럿','사후분사','후분사','프라이밍','차압','람다','lnt','doc','인젝션 펌프'],
'6':['가솔린','점화','스로틀','tps','aps','map센서','map 센서','산소센서','공연비','노크','캠축','캠 샤프트','크랭크','ckp','cmp','iscv','isa','etc','퍼지','캐니스터','연료펌프','연료 펌프','gdi','mpi','인젝터 파형','롤오버','증발가스'],
'7':['배출가스','배기가스','유해','nox','co2','hc','삼원촉매','촉매','블로바이','pcv','배출'],
'8':['냉방','난방','에어컨','냉매','압축기','증발기','응축기','팽창밸브','팽창 밸브','블로어','핀 서모','핀서모','트리플','r-1234','r-134','fatc','a/c','히터','공조','콘덴서'],
'9':['편의','전조등','파워 윈도우','파워윈도우','세이프티','도어','와이퍼','에어백','시트','bcm','스마트키','smk','ibu','tpms','라이트','램프','미러','이모빌','경음기','열선','오토라이트','레인센서','후진 경고','주차보조'],
'10':['can','lin','most','k-line','네트워크','통신','종단저항','종단 저항','gds','dtc','u0','b0','c0','p0','프레임','bus','게이트웨이','플렉스레이','진단'],
}
CH_FIX = {  # 키워드로 틀리게 잡히는 문항은 직접 지정 ('<id>:<번호>': 장)
    '1204-1:25': '3', '1204-1:27': '4', '1204-2:27': '4', '1204-2:1': '6', '1204-2:16': '3', '1204-2:12': '6', '1204-2:40': '4',
    '1204-3:26': '5', '1204-3:27': '4', '1204-3:31': '6', '1204-3:37': '4', '1204-4:19': '5', '1204-4:30': '4', '1204-4:38': '5',
}


def classify(q):
    t=(q['q']+' '+' '.join(q.get('choices',[]))+' '+str(q.get('answer',''))+' '+q.get('explanation','')).lower()
    sc={c:sum(t.count(k) for k in ks) for c,ks in CH_KW.items()}
    best=max(sc,key=sc.get)
    return best if sc[best] else '0'


def parse(md):
    p1, p2 = re.split(r'^## Part 2.*$', md, maxsplit=1, flags=re.M)
    blocks = re.split(r'^\*\*(\d+)\.\*\*\s*', p1, flags=re.M)
    qs = []
    for i in range(1, len(blocks), 2):
        n = int(blocks[i])
        lines = [l.rstrip() for l in blocks[i + 1].split('\n')]
        lines = [l for l in lines if l.strip() and l.strip() != '---']
        stem, opts, left, right, table = [], [], [], [], []
        for l in lines:
            t = l.strip()
            if t.startswith('*(추가 문항)*'):   # 정답이 없는 덧붙은 문항은 뺀다
                continue
            if t.startswith('>'):
                t = t.lstrip('> ').strip('"“” ')
            if t.startswith('- ') and '•' in t and (t[2:3] in CIRC or re.match(r'- [가나다라마]\.', t)):
                a = re.sub(r'^- (?:[' + CIRC + r']|[가나다라마]\.)\s*', '', t).split('•')
                left.append(clean(a[0])); right.append(re.sub(r'^[a-e]\.\s*', '', clean(a[-1])))
            elif is_opt(t):
                opts += split_inline(t)
            elif t.startswith('|'):
                cells = [clean(c) for c in t.strip('|').split('|')]
                if all(re.fullmatch(r':?-+:?', c) for c in cells): continue
                table.append(' | '.join(cells))
            elif t.startswith('##'):
                continue
            else:
                stem.append(clean(t.lstrip('- ')) if t.startswith('- ') else clean(t))
        q = {'n': n}
        opts = [tex(o) for o in opts]
        text = tex('\n'.join(stem))
        if table: text += '\n' + '\n'.join(table)
        text = re.sub(r'\(\s{2,}\)', '(        )', text)
        if left:
            q.update(type='match', tag='선긋기형', q=text, left=left, right=right)
        elif [o.upper() for o in opts] == ['O', 'X']:
            q.update(type='ox', tag='O / X 진위형', q=text)
        elif len(opts) >= 3:
            q.update(type='mc', q=text, choices=opts)
        elif table or re.search(r'구하시오|계산하시오|얼마인가|변속비', text):
            q.update(type='calc', tag='계산형', q=text)
        else:
            q.update(type='short', tag='단답형', q=text)
        qs.append(q)
    by = {q['n']: q for q in qs}
    for row in re.findall(r'^\|\s*\*\*(\d+)\*\*\s*\|(.*?)\|(.*)\|\s*$', p2, flags=re.M):
        n, ans, ex = int(row[0]), row[1].strip(), row[2].strip()
        q = by[n]
        q['explanation'] = tex(clean(ex.replace('<br>', '\n')))
        parts = [clean(x) for x in ans.split('<br>') if clean(x)]
        a0 = parts[0]
        if q['type'] == 'ox':
            q['answer'] = 'X' if re.search(r'X', re.sub('^[' + CIRC + KOR + r']\.?', '', a0)) else 'O'
        elif q['type'] == 'mc':
            h = a0[0]
            q['answer'] = CIRC.index(h) + 1 if h in CIRC else KOR.index(h) + 1 if h in KOR else int(h)
            if len(a0) > 2: q['note'] = a0
        elif q['type'] == 'match' and re.fullmatch(r'([가나다라마]\s*-\s*[a-e][,\s]*)+', a0):   # '가-b, 나-a, 다-c'
            q['answer'] = ['abcde'.index(x) + 1 for x in re.findall(r'[가나다라마]\s*-\s*([a-e])', a0)]
        elif q['type'] == 'match':
            m = []
            for k, p in enumerate(parts):
                txt = re.sub('^[' + CIRC + r']\s*[-–]\s*', '', p)
                od = re.match(r'(첫|두|세|네|다섯)\s*번째', txt)       # '첫 번째 설명' 식 정답
                lt = re.match(r'([A-E])\.\s*', txt)                    # 'C. 고온고압 액체' 식 정답
                if od: m.append('첫두세네다'.index(od.group(1)[0]) + 1); continue
                if lt and len(q['right']) >= 'ABCDE'.index(lt.group(1)) + 1 and nrm(txt[lt.end():]) in nrm(q['right']['ABCDE'.index(lt.group(1))]):
                    m.append('ABCDE'.index(lt.group(1)) + 1); continue
                cand = [nrm(r) for r in q['right']]
                sc = [difflib.SequenceMatcher(None, nrm(txt), c).ratio() + (1 if nrm(txt) in c else 0) for c in cand]
                if max(sc) < .3: raise SystemExit(f'{n}번 선긋기 정답 "{txt}" 못 찾음')
                m.append(sc.index(max(sc)) + 1)
            q['answer'] = m
        else:
            q['answer'] = tex(a0).strip()
            q['accept'] = accept(q['answer'], q['type'])
    return qs


def accept(a, typ):
    num = re.match(r'^\s*([0-9]+(?:\.[0-9]+)?)', a)
    if num and (typ == 'calc' or re.fullmatch(r'\s*[0-9.]+\s*[%A-Za-zΩ㎏kgfVv°℃]*\s*', a)):
        v = re.escape(num.group(1))
        return [[f'(^|[^0-9.]){v}([^0-9]|$)']]
    if typ == 'calc' or re.match(r'^약\s*[0-9]', a):
        n2 = re.search(r'([0-9]+(?:\.[0-9]+)?)', a)
        if n2: return [[f'(^|[^0-9.]){re.escape(n2.group(1))}([^0-9]|$)']]
    if ', ' in a and '(' not in a:
        ws = list(dict.fromkeys(nrm(w) for w in a.split(',') if nrm(w)))
        return [['.*'.join(re.escape(w) for w in ws)]]
    main = re.split(r'\s*[(（]', a)[0]
    alts = {nrm(main)}
    for par in re.findall(r'[(（]([^)）]*)[)）]', a):
        for x in re.split(r'[,/·]| 또는 ', par):
            if nrm(x): alts.add(nrm(x))
    for k, v in SYN.items():
        if nrm(main).startswith(k) or k in alts: alts |= set(v)
    # 짧은 영문 약어(CO, OTS 등)는 통째로 같아야 정답 (CO2 를 CO 로 채점하지 않게)
    return [['|'.join(('^' + re.escape(x) + '$') if re.fullmatch(r'[a-z0-9]{1,3}', x) else re.escape(x) for x in sorted(alts, key=len, reverse=True))]]


if __name__ == '__main__':
    md, eid, title, date = sys.argv[1:5]
    qs = parse(open(md, encoding='utf-8').read())
    c = {t: sum(q['type'] == t for q in qs) for t in ('mc', 'ox', 'match', 'short', 'calc')}
    sub = f"과정평가형 외부평가 모의고사 {len(qs)}문항 (객관식 {c['mc']} · O/X {c['ox']} · 선긋기 {c['match']} · 단답 {c['short']} · 계산 {c['calc']})"
    import os
    for q in qs:   # 원본 사진에서 잘라 둔 그림(scripts/crop_exam_figs.py)이 있으면 붙이고, 글로 적은 그림 설명 줄은 뺀다
        f = f'assets/exam/{eid}/q{q["n"]}.jpg'
        if os.path.exists(f):
            q['img'] = f + '?v=1'
            q['q'] = '\n'.join(l for l in q['q'].split('\n') if not re.match(r'^\((회로|그래프|오실로|그림)', l))
    for q in qs: q['ch'] = CH_FIX.get(f"{eid}:{q['n']}", classify(q))
    out = {'id': eid, 'title': title, 'subtitle': sub, 'date': date, 'questions': qs}
    json.dump(out, open(f'data/exam_{eid}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    miss = [q['n'] for q in qs if 'answer' not in q]
    print(eid, sub, '정답 없음:', miss)
