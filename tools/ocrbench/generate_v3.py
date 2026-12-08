#!/usr/bin/env python3
"""Generator of the v3-final label-value association set (authoring only; now development data).

Ground truth comes from the drawing code. This file never calls or reads any
extraction code. Truth/manifest schema and degradations come from generate.py.

Usage: generate_v3.py OUT_DIR   (OUT_DIR must not exist or must be empty)
"""
import argparse, collections, hashlib, json, os, sys
from PIL import Image, ImageDraw

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from generate import Rng, degrade, font  # noqa: E402

SPLIT = 'v3-final'
SEED_BASE = 23000  # 13000..16099 are already used by generate.py splits
LEVELS = ['clean', 'scan', 'lowres', 'skew+', 'skew-', 'rot90', 'rot180', 'rot270', 'photocopy']
TARGETS = ['date_of_birth', 'hire_date', 'service_years']
SUPPORTED = {'date_of_birth': ['Date of Birth', 'DOB'], 'hire_date': ['Date of Hire'],
             'service_years': ['Credited Service']}
UNSEEN = {'date_of_birth': ['Birth Date', 'Birthdate', 'Participant Birth Date', 'Born On'],
          'hire_date': ['Hire Date', 'Date Hired', 'Employment Date', 'Date First Employed', 'Employment Start Date'],
          'service_years': ['Years of Service', 'Benefit Service', 'Pensionable Service', 'Service Years', 'Total Service']}
BANNED = ['date of birth', 'dob', 'date of hire', 'credited service']
# Non-target columns and labels: field kind per wording.
OTHER = {'Retirement Date': 'later', 'Termination Date': 'later', 'Benefit Start Date': 'later',
         'Statement Date': 'recent', 'Plan Entry Date': 'entry', 'Monthly Benefit': 'amount',
         'Annual Salary': 'salary', 'Participant Status': 'status', 'Normal Retirement Age': 'age',
         'Vesting Service': 'years', 'Eligibility Service': 'years'}
# A distractor that may carry the same value as a target.
TWIN = {'date_of_birth': ['Statement Date', 'Benefit Start Date'],
        'hire_date': ['Plan Entry Date', 'Termination Date'],
        'service_years': ['Vesting Service', 'Eligibility Service']}


class Doc:
    def __init__(self, rng, subset):
        self.rng = rng; self.r = rng.r; self.subset = subset
        self.items = []; self.boxes = []; self.strings = []; self.rules = []; self.texts = []
        self._m = ImageDraw.Draw(Image.new('L', (8, 8)))

    # Layout is recorded first and rendered after the page size is known.
    def width(self, s, f): return self._m.textlength(s, font=f)

    def text(self, x, y, s, f, anchor='l'):
        if anchor == 'r': x -= self.width(s, f)
        x = round(x); y = round(y)
        self.texts.append((x, y, s, f)); self.strings.append(s)
        box = list(self._m.textbbox((x, y), s, font=f))
        self.boxes.append(box)
        return box

    def line(self, x0, y0, x1, y1, fill=130, w=2): self.rules.append((x0, y0, x1, y1, fill, w))

    def render(self, minw=0, minh=0):
        right = max([b[2] for b in self.boxes] + [r[2] for r in self.rules])
        bottom = max([b[3] for b in self.boxes] + [r[3] for r in self.rules])
        self.img = Image.new('L', (int(max(minw, right + 56)), int(max(minh, bottom + 56))), 255)
        d = ImageDraw.Draw(self.img)
        for x0, y0, x1, y1, fill, w in self.rules: d.line([(x0, y0), (x1, y1)], fill=fill, width=w)
        for x, y, s, f in self.texts: d.text((x, y), s, font=f, fill=20)

    def label(self, field):
        return self.r.choice((SUPPORTED if self.subset == 'supported' else UNSEEN)[field])

    def target(self, field, value, ordinal, label, valueRect, labelRect):
        self.items.append({'field': field, 'section': None, 'ordinal': ordinal, 'value': value,
                           'valueRect': valueRect, 'labelRect': labelRect, '_label': label})

    def other_label(self, kind):
        """Label of another person's datum."""
        who = self.r.choice(['Spouse', 'Beneficiary'])
        if kind == 'birth': return who + (' Date of Birth' if self.subset == 'supported' else ' Birth Date')
        return who + ' ' + kind

    def person(self):
        by = self.r.randint(1941, 1988)
        hy = by + self.r.randint(19, 34)
        return {'date_of_birth': self.rng.date(by, by), 'hire_date': self.rng.date(hy, hy),
                'service_years': '{:.{}f}'.format(self.r.randint(15, 390) / 10, self.places)}

    def other_value(self, name):
        k = OTHER[name]; r = self.r
        if k == 'later': return self.rng.date(2019, 2041)
        if k == 'recent': return self.rng.date(2022, 2025)
        if k == 'entry': return self.rng.date(1976, 2018)
        if k == 'amount': return self.rng.amount()
        if k == 'salary': return '${:,}'.format(r.randrange(28000, 148000, 100))
        if k == 'status': return r.choice(['Active', 'Retired', 'Deferred', 'Separated'])
        if k == 'age': return str(r.choice([60, 62, 65, 66, 67]))
        return '{:.{}f}'.format(r.randint(15, 390) / 10, self.places)

    def pairs(self, n_other):
        """Target and distractor (label, value, field) triples for one participant."""
        v = self.person()
        colon = self.r.choice(['', ':'])
        t = [(self.label(f) + colon, v[f], f) for f in TARGETS]
        twin_of = self.r.choice(TARGETS); twin = self.r.choice(TWIN[twin_of])
        names = self.r.sample([n for n in OTHER if n != twin], n_other - 1)
        o = [(n + colon, self.other_value(n), None) for n in names]
        o.insert(self.r.randrange(len(o) + 1), (twin + colon, v[twin_of], None))
        if self.r.random() < 0.4:
            o.append((self.other_label('birth') + colon,
                      v['date_of_birth'] if self.r.random() < 0.3 else self.rng.date(1942, 1992), None))
        return t, o, v

    def mixed(self, n_other):
        t, o, _ = self.pairs(n_other)
        all_ = t + o; self.r.shuffle(all_)
        return all_

    def put(self, entry, lx, ly, vx, vy, lf, vf, anchor='l'):
        lab, val, field = entry
        lr = self.text(lx, ly, lab, lf)
        vr = self.text(vx, vy, val, vf, anchor)
        if field: self.target(field, val, 0, lab, vr, lr)

    def title(self, x, y, s):
        self.text(x, y, s, font('bold', self.r.choice([29, 31, 33])))


# ---- key-value layouts -------------------------------------------------

def statement(d):
    f = font('serif', d.r.choice([23, 26, 28])); fh = font('bold', 24)
    d.title(72, 58, 'Sample Benefit Statement')
    t, o, _ = d.pairs(5)
    top = t + o[:1]; rest = o[1:]; d.r.shuffle(top)
    y = 148; vx = 72 + d.r.randint(390, 460)
    d.text(72, y, 'Participant Information', fh); y += 52
    for e in top: d.put(e, 96, y, vx, y, f, f); y += 47
    y += 34; d.text(72, y, 'Plan Benefit Information', fh); y += 52
    for e in rest: d.put(e, 96, y, vx, y, f, f); y += 47
    d.render(minw=930)

def demographic_record(d):
    f = font('sans', d.r.choice([21, 22])); fv = font('mono', 22)
    d.title(52, 46, 'Participant Data Record')
    es = d.mixed(5)
    if len(es) % 2: es.append(('Plan Form:', 'Single Life Annuity', None))
    y = 132; d.line(46, y - 16, 1294, y - 16)
    for i in range(0, len(es), 2):
        for e, lx, vx in ((es[i], 60, 372), (es[i + 1], 690, 1000)):
            d.put(e, lx, y, vx, y, f, fv)
        d.line(46, y + 40, 1294, y + 40, 170, 1); y += 62
    d.render(minw=1340)

def multicolumn_form(d):
    fl = font('sans', 20); fv = font('serif', 27)
    d.title(60, 44, 'Pension Information Form')
    es = d.mixed(6)
    colw = 392
    for i, e in enumerate(es):
        x = 54 + (i % 3) * colw; y = 128 + (i // 3) * 114
        for a in ((x, y, x + colw, y), (x, y + 100, x + colw, y + 100), (x, y, x, y + 100), (x + colw, y, x + colw, y + 100)):
            d.line(*a, 140, 1)
        d.put(e, x + 14, y + 12, x + 30, y + 56, fl, fv)
    d.render(minw=1286)

def label_above(d):
    fl = font('bold', d.r.choice([21, 23])); fv = font('sans', 29)
    d.title(84, 52, 'Participant Summary')
    es = d.mixed(5)
    y = 152
    for i, e in enumerate(es):
        x = [84, 500][i % 2]
        d.put(e, x, y, x, y + 38, fl, fv); y += 78
    d.render(minw=940)

def right_aligned_summary(d):
    f = font('sans', d.r.choice([22, 25])); fv = font('bold', 24)
    d.title(66, 50, 'Plan Benefit Summary')
    y = 136
    for e in d.mixed(6):
        d.put(e, 66, y, 964, y, f, fv, 'r'); d.line(60, y + 38, 970, y + 38, 200, 1); y += 54
    d.render(minw=1030)

def adjacent_numbers(d):
    f = font('sans', 21); fv = font('sans', 23)
    d.title(50, 44, 'Employment and Service Record')
    es = d.mixed(6)
    y = 128; x = 50; n = 0
    for e in es:
        w = d.width(e[0], f) + 10 + d.width(e[1], fv)
        if n and (x + w > 1190 or n == 3): x = 50; y += 52; n = 0
        vx = x + d.width(e[0], f) + 10
        d.put(e, x, y, vx, y - 1, f, fv)
        x += w + d.r.randint(30, 48); n += 1
    d.render(minw=1250)

def other_persons(d):
    f = font('serif', 23); fh = font('bold', 25)
    d.title(58, 40, 'Participant and Beneficiary Record')
    t, o, v = d.pairs(2)
    blocks = [('Participant Information', t + o)]
    for who in ['Spouse', 'Beneficiary']:
        w = d.person()
        birth = who + (' Date of Birth:' if d.subset == 'supported' else ' Birth Date:')
        blocks.append((who + ' Information', [
            (birth, w['date_of_birth'], None),
            (who + ' Monthly Benefit:', d.rng.amount(), None),
            (who + ' Benefit Start Date:', d.rng.date(2020, 2040), None)]))
    d.r.shuffle(blocks)
    y = 122
    vx = d.r.randint(520, 600)
    for head, es in blocks:
        d.text(58, y, head, fh); y += 46
        for e in es: d.put(e, 88, y, vx, y, f, f); y += 40
        d.line(52, y + 8, 880, y + 8); y += 34
    d.render(minw=940)

def sidebar(d):
    fl = font('bold', 20); fv = font('mono', 24); f = font('sans', 22)
    d.title(48, 38, 'Annual Benefit Statement')
    t, o, _ = d.pairs(5)
    left = t + o[:1]; d.r.shuffle(left)
    flip = d.r.random() < 0.5
    sx, mx = (850, 48) if flip else (48, 430)
    y = 126
    for e in left: d.put(e, sx, y, sx, y + 32, fl, fv); y += 92
    y = 140
    d.text(mx, y, 'Plan Benefit Information', font('bold', 24)); y += 56
    for e in o[1:]:
        d.put(e, mx, y, mx + 420, y, f, f); y += 58
    d.line(390 if not flip else 820, 120, 390 if not flip else 820, 480)
    d.render(minw=1180)


# ---- table layouts -----------------------------------------------------

def table(d, rows, size, n_other, kind='sans', gap=(34, 60), ruled=False, blank=0.04,
          right=False, group=False, header=None, title='Participant Data Listing', pitch=1.9):
    f = font(kind, size); fb = font('bold', size)
    d.title(54, 40, title)
    top = 118
    if header:
        for e in header:
            d.put(e, 54, top, 460, top, font('sans', 22), font('sans', 22)); top += 40
        top += 40
    used = [h[0].rstrip(':') for h in header or []]
    twin_of = d.r.choice(TARGETS); twin = d.r.choice([n for n in TWIN[twin_of] if n not in used])
    labels = {k: d.label(k) for k in TARGETS}
    others = [twin] + d.r.sample([n for n in OTHER if n != twin and n not in used], n_other - 1)
    cols = TARGETS + others
    d.r.shuffle(cols)
    cols = ['Line'] + cols
    people = [d.person() for _ in range(rows)]
    cells = {}
    for c in cols:
        cells[c] = []
        for r, p in enumerate(people):
            if c == 'Line': v = str(r + 1)
            elif c in TARGETS: v = None if d.r.random() < blank else p[c]
            elif c == twin and d.r.random() < 0.5: v = p[twin_of]
            else: v = d.other_value(c)
            cells[c].append(v)
    heads = {c: labels.get(c, c) for c in cols}
    x = 54; pos = {}
    for c in cols:
        w = max([d.width(heads[c], fb)] + [d.width(v, f) for v in cells[c] if v])
        pos[c] = (x, w); x += w + d.r.randint(*gap)
    end = x - gap[0] + 6
    hy = top
    if group:
        d.text(54, hy, 'Participant Information', font('bold', size + 2)); hy += int(size * 2.2)
        d.line(48, hy - 12, end, hy - 12)
    hr = {}
    for c in cols:
        cx, w = pos[c]
        hr[c] = d.text(cx + w, hy, heads[c], fb, 'r') if right else d.text(cx, hy, heads[c], fb)
    step = int(size * pitch)
    y = hy + step + 8
    if ruled:
        d.line(46, hy - 10, end, hy - 10); d.line(46, y - 10, end, y - 10)
    for r in range(rows):
        for c in cols:
            cx, w = pos[c]; v = cells[c][r]
            vr = None
            if v is not None:
                vr = d.text(cx + w, y, v, f, 'r') if right else d.text(cx, y, v, f)
            if c in TARGETS: d.target(c, v, r, heads[c], vr, hr[c])
        y += step
        if ruled: d.line(46, y - 10, end, y - 10, 150, 1)
    if ruled:
        edges = [46] + [pos[c][0] - gap[0] // 2 for c in cols[1:]] + [end]
        for ex in edges: d.line(ex, hy - 10, ex, y - 10, 150, 1)
    d.render()

def borderless_table(d):
    table(d, d.r.randint(5, 8), 23, 2, 'sans', (44, 82))

def ruled_table(d):
    table(d, d.r.randint(5, 8), 22, 2, 'serif', (30, 44), ruled=True, pitch=2.1)

def dense_table(d):
    table(d, d.r.randint(8, 10), 20, 3, d.r.choice(['sans', 'mono']), (18, 24), pitch=1.55,
          title='Participant Census Data')

def empty_cells(d):
    table(d, d.r.randint(7, 9), 22, 2, 'sans', (36, 58), ruled=d.r.random() < 0.5, blank=0.25,
          title='Employee Data Report', pitch=2.0)

def right_aligned_table(d):
    table(d, d.r.randint(5, 8), 24, 2, 'serif', (40, 66), right=True, title='Plan Service Schedule')

def history_statement(d):
    names = ['Statement Date', 'Participant Status', 'Normal Retirement Age']
    header = [(n + ':', d.other_value(n), None) for n in names]
    table(d, d.r.randint(5, 7), 21, 1, 'sans', (34, 54), header=header, title='Sample Plan Statement')

def grouped_table(d):
    table(d, d.r.randint(5, 8), 21, 2, 'mono', (28, 46), group=True, title='Employee Pension Data')


FAMILIES = {
    'v3-statement': statement, 'v3-demographic-record': demographic_record,
    'v3-multicolumn-form': multicolumn_form, 'v3-label-above': label_above,
    'v3-right-aligned-summary': right_aligned_summary, 'v3-adjacent-numbers': adjacent_numbers,
    'v3-other-persons': other_persons, 'v3-sidebar': sidebar,
    'v3-borderless-table': borderless_table, 'v3-ruled-table': ruled_table, 'v3-dense-table': dense_table,
    'v3-empty-cells': empty_cells, 'v3-right-aligned-table': right_aligned_table,
    'v3-history-statement': history_statement, 'v3-grouped-table': grouped_table,
}


def plan():
    fams = list(FAMILIES)
    sup = [('supported', f, l) for f in fams for l in LEVELS]
    # 15 families and 9 levels: k%15, k%9 gives 45 distinct pairs.
    uns = [('unseen', fams[k % 15], LEVELS[k % 9]) for k in range(45)]
    return sup + uns


def check_layout(d, name):
    w, h = d.img.size
    for i, a in enumerate(d.boxes):
        assert a[0] >= 0 and a[1] >= 0 and a[2] <= w and a[3] <= h, (name, 'outside', a)
        for b in d.boxes[i + 1:]:
            assert not (a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]), (name, 'overlap', a, b)
    if d.subset == 'unseen':
        joined = '\n'.join(d.strings).lower()
        assert not any(s in joined for s in BANNED), (name, 'supported wording in unseen document')


def build(out):
    os.makedirs(out, exist_ok=True)
    assert not os.listdir(out), 'output directory is not empty'
    manifest = {'split': SPLIT, 'generator': 'tools/ocrbench/generate_v3.py', 'documents': [], 'associations': 0}
    for i, (subset, fam, lvl) in enumerate(plan()):
        seed = SEED_BASE + i; rng = Rng(seed); name = f'v3-{i:03d}'
        d = Doc(rng, subset); d.places = rng.r.choice([1, 1, 2])
        FAMILIES[fam](d)
        check_layout(d, name)
        # degrade() transforms valueRect/labelRect of page.truth; every drawn box
        # rides along so that clipping of any text is detected.
        shadows = [{'valueRect': list(b), 'labelRect': None} for b in d.boxes]
        d.truth = d.items + shadows
        img, quality, rot = degrade(d, lvl, rng)
        w, h = img.size
        for s in shadows:
            b = s['valueRect']
            assert b[0] >= 0 and b[1] >= 0 and b[2] <= w and b[3] <= h, (name, 'clipped', b)
        for t in d.items:
            for k in ('valueRect', 'labelRect'):
                if t[k] is not None: t[k] = [round(v, 1) for v in t[k]]
        keys = [(t['field'], t['ordinal']) for t in d.items]
        assert len(keys) == len(set(keys)), (name, 'duplicate key')
        truth = {'document': name, 'family': fam, 'degradation': lvl, 'rotation': rot, 'seed': seed,
                 'width': w, 'height': h, 'subset': subset}
        if subset == 'supported':
            truth['associations'] = [{k: t[k] for k in ('field', 'section', 'ordinal', 'value', 'valueRect', 'labelRect')}
                                     | {'critical': True} for t in d.items]
        else:
            truth['associations'] = []
            truth['unseen'] = [{'label': t['_label'].rstrip(':'), 'value': t['value'], 'valueRect': t['valueRect']}
                               for t in d.items if t['value'] is not None]
        path = os.path.join(out, name + '.jpg'); img.save(path, 'JPEG', quality=quality, optimize=False)
        tpath = os.path.join(out, name + '.truth.json')
        with open(tpath, 'w') as fh: json.dump(truth, fh, indent=1)
        n = len(truth['associations'])
        manifest['documents'].append({'document': name, 'family': fam, 'degradation': lvl, 'subset': subset,
            'image': name + '.jpg', 'sha256': sha(path), 'truthSha256': sha(tpath), 'associations': n})
        manifest['associations'] += n
    with open(os.path.join(out, 'manifest.json'), 'w') as fh: json.dump(manifest, fh, indent=1)
    print(SPLIT, len(manifest['documents']), 'documents', manifest['associations'], 'associations')


def sha(path):
    with open(path, 'rb') as fh: return hashlib.sha256(fh.read()).hexdigest()


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('out')
    build(ap.parse_args().out)
