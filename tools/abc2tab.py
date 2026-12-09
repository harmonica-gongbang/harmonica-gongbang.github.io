"""ABC 악보 → 하모니카 공방 멜로디 형식(C4:1.5 D#4:0.5 | ...) 변환기.
멜로디 한 줄짜리 전통 곡용. 장식음·코드 기호·꾸밈표는 버리고, 셋잇단음표·점음표(> <)·붙임줄·마디 안 임시표를 처리한다."""
import re
from fractions import Fraction as F

SHARPS_ORDER = 'FCGDAEB'
MAJOR_SHARPS = {'C': 0, 'G': 1, 'D': 2, 'A': 3, 'E': 4, 'B': 5, 'F#': 6, 'C#': 7,
                'F': -1, 'Bb': -2, 'Eb': -3, 'Ab': -4, 'Db': -5, 'Gb': -6, 'Cb': -7}
MODE_SHIFT = {'': 0, 'maj': 0, 'ion': 0, 'm': -3, 'min': -3, 'aeo': -3, 'dor': -2, 'mix': -1, 'lyd': 1, 'phr': -4, 'loc': -5}
NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B']
STEP = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def key_accidentals(k):
    m = re.match(r'\s*([A-G][b#]?)\s*([A-Za-z]*)', k)
    tonic, mode = m.group(1), m.group(2).lower()[:3]
    # 조성의 으뜸음을 장조 기준 샵 개수로 환산
    base = {'C': 0, 'G': 1, 'D': 2, 'A': 3, 'E': 4, 'B': 5, 'F#': 6, 'C#': 7, 'F': -1, 'Bb': -2, 'Eb': -3,
            'Ab': -4, 'Db': -5, 'Gb': -6, 'Cb': -7, 'G#': 8, 'D#': 9, 'A#': 10}[tonic]
    n = base + MODE_SHIFT.get(mode, 0)
    acc = {}
    if n > 0:
        for L in SHARPS_ORDER[:n]: acc[L] = 1
    elif n < 0:
        for L in SHARPS_ORDER[::-1][:-n]: acc[L] = -1
    return acc


def parse_len(s):
    if s == '': return F(1)
    if re.fullmatch(r'\d+', s): return F(int(s))
    m = re.fullmatch(r'(\d*)(/+)(\d*)', s)
    num = int(m.group(1)) if m.group(1) else 1
    if m.group(3): den = int(m.group(3))
    else: den = 2 ** len(m.group(2))
    return F(num, den)


def convert(abc, repeats=True, beat=None):
    head, body = {}, []
    in_body = False
    for line in abc.strip().splitlines():
        line = line.split('%')[0].rstrip()
        if not line: continue
        m = re.match(r'^([A-Za-z]):\s*(.*)$', line)
        if not in_body and m:
            head[m.group(1)] = m.group(2).strip()
            if m.group(1) == 'K': in_body = True
            continue
        body.append(line)
    meter = head.get('M', '4/4')
    if meter == 'C': meter = '4/4'
    if meter == 'C|': meter = '2/2'
    mn, md = map(int, meter.split('/'))
    L = F(*map(int, head['L'].split('/'))) if 'L' in head else (F(1, 8) if F(mn, md) >= F(3, 4) else F(1, 16))
    if beat is None: beat = F(1, 8) if md == 8 else F(1, 4)
    keyacc = key_accidentals(head.get('K', 'C'))
    text = ' '.join(body)
    text = re.sub(r'"[^"]*"', ' ', text)        # 코드 기호
    text = re.sub(r'![^!]*!', ' ', text)        # 꾸밈표
    text = re.sub(r'\{[^}]*\}', ' ', text)      # 꾸밈음
    text = text.replace('\\', ' ').replace('~', '').replace('T', '').replace('.', '').replace('H', '').replace('S', '')
    # 반복 펼치기
    tok_re = re.compile(r"\|\]|\[\||\|\||:\|\||\|:|:\||::|\||\(\d|\(|\)|[<>]+|-|(?:\^\^|\^|__|_|=)?[A-Ga-gzx][',]*[\d/]*|\[\d|\s+")
    toks = [t for t in tok_re.findall(text) if t.strip()]
    if repeats:
        out, start = [], 0
        for t in toks:
            if t in ('|:', '[|'):
                out.append('|'); start = len(out); continue
            if t in (':|', ':||'):
                out.append('|'); out.extend(out[start:]); start = len(out); continue
            if t == '::':
                out.append('|'); seg = out[start:]; out.extend(seg); start = len(out); continue
            out.append(t)
        toks = out
    notes = []  # [midi or None, Fraction] / 'bar'
    bar_acc = {}
    tup = None
    i = 0
    while i < len(toks):
        t = toks[i]
        if t in ('|', '||', '|]', '[|', ':|', '|:', '::', ':||'):
            notes.append('bar'); bar_acc = {}; i += 1; continue
        if re.fullmatch(r'\(\d', t):
            n = int(t[1]); tup = [n, F({2: 3, 3: 2, 4: 3, 5: 2, 6: 2, 7: 2}.get(n, 2), n)]; i += 1; continue
        if t in ('(', ')') or re.fullmatch(r'\[\d', t): i += 1; continue
        if re.fullmatch(r'[<>]+', t):
            # 바로 앞 음과 다음 음 길이 조정
            k = len(t); f = F(2 ** k - 1, 2 ** k)
            prev = next(x for x in reversed(notes) if x != 'bar')
            if t[0] == '>': prev[1] *= (1 + f); notes.append(['NEXT', 1 - f])
            else: prev[1] *= (1 - f); notes.append(['NEXT', 1 + f])
            i += 1; continue
        if t == '-':
            notes.append('TIE'); i += 1; continue
        m = re.fullmatch(r"(\^\^|\^|__|_|=)?([A-Ga-gzx])([',]*)([\d/]*)", t)
        if not m: i += 1; continue
        acc, letter, octs, ln = m.groups()
        dur = parse_len(ln) * L / beat
        if tup:
            dur *= tup[1]; tup[0] -= 1
            if tup[0] == 0: tup = None
        # 점음표 보정 적용
        if notes and isinstance(notes[-1], list) and notes[-1][0] == 'NEXT':
            dur *= notes.pop()[1]
        if letter in 'zx':
            notes.append([None, dur]); i += 1; continue
        up = letter.upper()
        octave = 4 if letter.isupper() else 5
        octave += octs.count("'") - octs.count(',')
        if acc is not None:
            a = {'^': 1, '^^': 2, '_': -1, '__': -2, '=': 0}[acc]
            bar_acc[(up, octave)] = a
        a = bar_acc.get((up, octave), keyacc.get(up, 0))
        midi = 12 * (octave + 1) + STEP[up] + a
        # 붙임줄(마디를 넘는 것 포함): 같은 음이면 앞 음에 길이를 더함
        j = len(notes) - 1
        while j >= 0 and notes[j] == 'bar': j -= 1
        if j >= 0 and notes[j] == 'TIE':
            del notes[j]
            k = j - 1
            while k >= 0 and notes[k] == 'bar': k -= 1
            if k >= 0 and isinstance(notes[k], list) and notes[k][0] == midi:
                notes[k][1] += dur; i += 1; continue
        notes.append([midi, dur]); i += 1
    # 문자열로
    measures, cur = [], []
    for x in notes:
        if x == 'bar':
            if cur: measures.append(cur); cur = []
        elif x == 'TIE' or (isinstance(x, list) and x[0] == 'NEXT'): continue
        else: cur.append(x)
    if cur: measures.append(cur)
    # 붙임줄이 마디를 넘어간 경우(앞 마디에 합쳐져 비게 된 마디) 제거
    measures = [m for m in measures if m]

    def fmt(n):
        midi, d = n
        name = 'R' if midi is None else NAMES[midi % 12] + str(midi // 12 - 1)
        if d == 1: return name
        if d.denominator in (1, 2, 4): return f'{name}:{float(d):g}'
        return f'{name}:{d.numerator}/{d.denominator}'
    sums = [sum(n[1] for n in m) for m in measures]
    lines = []
    for k in range(0, len(measures), 2):
        lines.append(' | '.join(' '.join(fmt(n) for n in m) for m in measures[k:k + 2]))
    return '\n'.join(lines), sums, f'{mn}/{md}'


if __name__ == '__main__':
    import sys
    print(convert(sys.stdin.read()))
