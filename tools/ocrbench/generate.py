#!/usr/bin/env python3
"""Synthetic spatial-association benchmark generator (development tool only).

Ground truth is written by the DRAWING code from authored layout positions.
It never calls, imports or reads any extraction code (src/*). Output is
committed; CI and the acceptance runner need no Python.

Usage: generate.py OUT_DIR --split dev|dev2|acceptance|dev3|acceptance-v3|dev4|dev5
"""
import argparse, hashlib, json, math, os, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter

FONT_DIR = os.environ.get('OCRBENCH_FONT_DIR', '/usr/share/fonts/truetype/liberation/').rstrip('/\\') + '/'
FONTS = {'sans': 'LiberationSans-Regular.ttf', 'bold': 'LiberationSans-Bold.ttf',
         'serif': 'LiberationSerif-Regular.ttf', 'mono': 'LiberationMono-Regular.ttf'}
W = 1100
CRITICAL = {'participant_id', 'date_of_birth', 'retirement_date', 'monthly_benefit'}
LABELS = {
    'participant_id': ['Participant ID', 'Participant No.', 'Member ID'],
    'date_of_birth': ['Date of Birth', 'Birth Date', 'DOB'],
    'retirement_date': ['Retirement Date', 'Benefit Start Date', 'Commencement Date'],
    'monthly_benefit': ['Monthly Benefit', 'Benefit Amount', 'Monthly Amount'],
    'hire_date': ['Hire Date', 'Date of Hire'],
    'service_years': ['Credited Service', 'Service Years'],
    'normal_retirement_age': ['Normal Retirement Age', 'NRA'],
    'status': ['Status', 'Participant Status'],
}
SECTIONS = ['Single Life Annuity', 'Joint and Survivor Annuity', 'Accrued Benefit', 'Lump Sum Option']

# Extra wordings, drawn only by VARIANT_SPLITS (together with LABELS).
VARIANT_LABELS = {
    'participant_id': ['Participant Number', 'Member Number', 'Member No.', 'Employee ID'],
    'date_of_birth': ['Birthdate', 'D.O.B.', 'Member DOB'],
    'retirement_date': ['Date of Retirement', 'Pension Start Date', 'Annuity Start Date', 'Ret. Date'],
    'monthly_benefit': ['Monthly Pension', 'Monthly Annuity', 'Monthly Payment', 'Pension Amount'],
    'hire_date': ['Date Hired', 'Employment Date', 'Original Hire Date'],
    'service_years': ['Years of Service', 'Benefit Service', 'Pensionable Service'],
    'normal_retirement_age': ['Normal Ret. Age', 'Normal Pension Age', 'NR Age'],
    'status': ['Member Status', 'Plan Status', 'Employment Status'],
}
VARIANT_SPLITS = {'dev3'}
# Held-out splits draw wordings ONLY from heldout/<split>.json (pools are disjoint).
HELDOUT_SPLITS = {'dev4', 'dev5', 'acceptance-v3'}
HELDOUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'heldout')

def label_pool(split):
    """Wordings for a split (None: LABELS only) and the held-out file hash."""
    if split in HELDOUT_SPLITS:
        data = open(os.path.join(HELDOUT_DIR, split + '.json'), 'rb').read()
        return json.loads(data), hashlib.sha256(data).hexdigest()
    if split in VARIANT_SPLITS:
        return {k: LABELS[k] + VARIANT_LABELS[k] for k in LABELS}, None
    return None, None

def font(kind, size):
    return ImageFont.truetype(FONT_DIR + FONTS[kind], size)

class Rng:
    def __init__(self, seed, pool=None): self.r = random.Random(seed); self.pool = pool; self.variants = pool is not None
    def label(self, field, page, fnt, room, fixed=None, suffix=''):
        # Earlier splits: same wording and same random-stream use as before.
        if not self.variants:
            return (self.r.choice(LABELS[field]) if fixed is None else LABELS[field][fixed]) + suffix
        # Variant and held-out splits: any wording that fits the layout slot without overlap.
        pool = [s + suffix for s in self.pool[field]]
        return self.r.choice([s for s in pool if page.d.textlength(s, font=fnt) <= room])
    def pid(self): return 'PN' + ''.join(self.r.choice('0123456789') for _ in range(6))
    def date(self, lo, hi):
        y = self.r.randint(lo, hi); m = self.r.randint(1, 12); d = self.r.randint(1, 28)
        return f'{m:02d}/{d:02d}/{y}'
    def amount(self): return '${:,.2f}'.format(self.r.randint(150, 9800) + self.r.randint(0, 99) / 100)
    def service(self): return '{:.1f}'.format(self.r.randint(30, 400) / 10)
    def nra(self): return str(self.r.choice([60, 62, 65, 66, 67]))
    def status(self): return self.r.choice(['Active', 'Retired', 'Vested', 'Beneficiary'])
    def value(self, field):
        return {'participant_id': self.pid, 'date_of_birth': lambda: self.date(1938, 1990),
                'retirement_date': lambda: self.date(2020, 2040), 'monthly_benefit': self.amount,
                'hire_date': lambda: self.date(1975, 2015), 'service_years': self.service,
                'normal_retirement_age': self.nra, 'status': self.status}[field]()

class Page:
    def __init__(self, height, bg=255):
        self.img = Image.new('L', (W, height), bg); self.d = ImageDraw.Draw(self.img)
        self.truth = []; self.height = height
    def text(self, xy, s, f, anchor='l'):
        x, y = xy
        w = self.d.textlength(s, font=f)
        if anchor == 'r': x = x - w
        self.d.text((x, y), s, font=f, fill=20)
        b = self.d.textbbox((x, y), s, font=f)
        return [b[0], b[1], b[2], b[3]]
    def add(self, **kw): self.truth.append(kw)

def kv_inline(rng, p, n, fnt, x_label=60, x_value=480, y=150, fields=None, section=None, ordinals=None):
    for field in fields:
        lab = rng.label(field, p, fnt, x_value - x_label - 12, suffix=':'); val = rng.value(field)
        lr = p.text((x_label, y), lab, fnt)
        vr = p.text((x_value, y), val, fnt)
        p.add(field=field, section=section, ordinal=(ordinals or {}).get(field, 0), value=val,
              valueRect=vr, labelRect=lr, critical=field in CRITICAL)
        y += 58
    return y

def doc_kv_inline(rng, seed):
    p = Page(620); f = font(rng.r.choice(['sans', 'serif']), 27)
    p.text((60, 50), 'FICTIONAL PENSION STATEMENT', font('bold', 34))
    fields = rng.r.sample(list(LABELS), 7)
    for must in ['participant_id']:
        if must not in fields: fields[0] = must
    kv_inline(rng, p, 0, f, fields=fields)
    return p

def doc_kv_stacked(rng, seed):
    p = Page(520); f = font('sans', 25); fb = font('bold', 25)
    p.text((60, 50), 'FICTIONAL MEMBER SUMMARY', font('bold', 34))
    fields = ['participant_id', 'date_of_birth', 'retirement_date', 'monthly_benefit']
    xs = [60, 300, 560, 830]
    for field, x in zip(fields, xs):
        lab = rng.label(field, p, fb, 228 if x < 830 else 250); val = rng.value(field)
        lr = p.text((x, 170), lab, fb); vr = p.text((x, 230), val, f)
        p.add(field=field, section=None, ordinal=0, value=val, valueRect=vr, labelRect=lr, critical=True)
    fields2 = ['hire_date', 'service_years', 'status']
    for field, x in zip(fields2, xs):
        lab = rng.label(field, p, fb, 228); val = rng.value(field)
        lr = p.text((x, 340), lab, fb); vr = p.text((x, 400), val, f)
        p.add(field=field, section=None, ordinal=0, value=val, valueRect=vr, labelRect=lr, critical=False)
    return p

def doc_two_column(rng, seed):
    p = Page(560); f = font('sans', 24)
    p.text((60, 50), 'FICTIONAL DEMOGRAPHIC RECORD', font('bold', 34))
    left = ['participant_id', 'date_of_birth', 'hire_date', 'status']
    right = ['retirement_date', 'monthly_benefit', 'service_years', 'normal_retirement_age']
    y = 150
    for a, b in zip(left, right):
        for field, xl, xv in ((a, 50, 250), (b, 580, 850)):
            lab = rng.label(field, p, f, xv - xl - 8 if rng.variants else 0, suffix=':'); val = rng.value(field)
            lr = p.text((xl, y), lab, f)
            vr = p.text((xv, y), val, f)
            p.add(field=field, section=None, ordinal=0, value=val, valueRect=vr, labelRect=lr, critical=field in CRITICAL)
        y += 70
    return p

TABLE_COLS = ['participant_id', 'date_of_birth', 'retirement_date', 'monthly_benefit']

def doc_table(rng, seed, blanks=False, rows=None, ruled=False):
    rows = rows or rng.r.randint(5, 9)
    p = Page(260 + rows * 54); f = font('sans', 24); fb = font('bold', 24)
    p.text((60, 50), 'FICTIONAL PARTICIPANT LISTING', font('bold', 34))
    xs = [60, 290, 540, 830]; hy = 150
    labs = {}
    for field, x in zip(TABLE_COLS, xs):
        labs[field] = p.text((x, hy), rng.label(field, p, fb, 218 if x < 830 else 250), fb)
    if ruled:
        p.d.line([(50, hy + 40), (1040, hy + 40)], fill=120, width=2)
    y = hy + 62
    for r in range(rows):
        for field, x in zip(TABLE_COLS, xs):
            val = rng.value(field)
            if blanks and field != 'participant_id' and rng.r.random() < 0.22:
                p.add(field=field, section=None, ordinal=r, value=None, valueRect=None,
                      labelRect=labs[field], critical=field in CRITICAL)
                continue
            vr = p.text((x, y), val, f)
            p.add(field=field, section=None, ordinal=r, value=val, valueRect=vr,
                  labelRect=labs[field], critical=field in CRITICAL)
        y += 54
    return p

def doc_actuarial(rng, seed):
    rows = rng.r.randint(10, 14)
    p = Page(250 + rows * 44); f = font('mono', 22); fb = font('bold', 22)
    p.text((60, 40), 'FICTIONAL MORTALITY TABLE', font('bold', 32))
    cols = [('age', 'Age', 60), ('qx', 'qx', 220), ('lx', 'lx', 420), ('dx', 'dx', 640), ('ex', 'ex', 840)]
    labs = {}
    for key, lab, x in cols: labs[key] = p.text((x, 130), lab, fb)
    lx = 100000.0; y = 180; age0 = rng.r.randint(40, 55)
    for r in range(rows):
        qx = 0.002 + 0.0008 * (r + age0 - 40) * rng.r.uniform(0.9, 1.1)
        dx = lx * qx; ex = 40 - 0.6 * r
        vals = {'age': str(age0 + r), 'qx': f'{qx:.5f}', 'lx': f'{lx:,.0f}', 'dx': f'{dx:,.0f}', 'ex': f'{ex:.2f}'}
        for key, lab, x in cols:
            vr = p.text((x, y), vals[key], f)
            p.add(field=key, section=None, ordinal=r, value=vals[key], valueRect=vr, labelRect=labs[key], critical=False)
        lx -= dx; y += 44
    return p

def doc_repeated(rng, seed):
    p = Page(720); f = font('sans', 25); fb = font('bold', 28)
    p.text((60, 40), 'FICTIONAL OPTION COMPARISON', font('bold', 34))
    p.add_secs = []
    y = 130
    pid = rng.pid(); head = rng.label('participant_id', p, f, 348, fixed=0, suffix=':'); lr = p.text((60, y), head, f); vr = p.text((420, y), pid, f)
    p.add(field='participant_id', section=None, ordinal=0, value=pid, valueRect=vr, labelRect=lr, critical=True)
    y = 210
    for sec in rng.r.sample(SECTIONS, 2):
        p.text((60, y), sec, fb); y += 56
        for field in ['monthly_benefit', 'retirement_date']:
            lab = rng.label(field, p, f, 328, fixed=0, suffix=':')
            val = rng.value(field)
            lr = p.text((80, y), lab, f); vr = p.text((420, y), val, f)
            p.add(field=field, section=sec, ordinal=0, value=val, valueRect=vr, labelRect=lr, critical=True)
            y += 56
        y += 40
    return p

def doc_statement(rng, seed):
    p = Page(900); f = font('sans', 24); fb = font('bold', 24); fh = font('bold', 28)
    p.text((60, 40), 'FICTIONAL BENEFIT STATEMENT', font('bold', 34))
    y = 120
    for field in ['participant_id', 'date_of_birth', 'normal_retirement_age']:
        lab = rng.label(field, p, f, 348, fixed=0, suffix=':'); val = rng.value(field)
        lr = p.text((60, y), lab, f); vr = p.text((420, y), val, f)
        p.add(field=field, section=None, ordinal=0, value=val, valueRect=vr, labelRect=lr, critical=field in CRITICAL)
        y += 54
    y += 30
    p.text((60, y), 'Accrued Benefit', fh); y += 56
    for field in ['retirement_date', 'monthly_benefit']:
        lab = rng.label(field, p, f, 328, fixed=0, suffix=':'); val = rng.value(field)
        lr = p.text((80, y), lab, f); vr = p.text((420, y), val, f)
        p.add(field=field, section='Accrued Benefit', ordinal=0, value=val, valueRect=vr, labelRect=lr, critical=True)
        y += 54
    y += 30
    p.text((60, y), 'Projection', fh); y += 56
    labs = {}
    xs = {'retirement_date': 80, 'monthly_benefit': 420}
    for field, x in xs.items(): labs[field] = p.text((x, y), rng.label(field, p, fb, 320, fixed=2 if field == 'retirement_date' else 1), fb)
    y += 56
    for r in range(3):
        for field, x in xs.items():
            val = rng.value(field); vr = p.text((x, y), val, f)
            p.add(field=field, section='Projection', ordinal=r, value=val, valueRect=vr, labelRect=labs[field], critical=True)
        y += 50
    return p

def doc_adjacent(rng, seed):
    # adjacent numeric values: amounts and service years in tight columns
    p = Page(520); f = font('sans', 24); fb = font('bold', 24)
    p.text((60, 40), 'FICTIONAL SERVICE AND PAY RECORD', font('bold', 34))
    xs = [('service_years', 80), ('normal_retirement_age', 340), ('monthly_benefit', 520)]
    labs = {}
    for field, x in xs:
        room = {80: 245, 340: 165, 520: 400}[x]
        labs[field] = p.text((x, 130), rng.label(field, p, fb, room, fixed=1 if field == 'normal_retirement_age' else 0), fb)
    y = 190
    for r in range(rng.r.randint(5, 7)):
        for field, x in xs:
            val = rng.value(field); vr = p.text((x, y), val, f)
            p.add(field=field, section=None, ordinal=r, value=val, valueRect=vr, labelRect=labs[field], critical=field in CRITICAL)
        y += 50
    return p

FAMILIES = {'kv-inline': doc_kv_inline, 'kv-stacked': doc_kv_stacked, 'two-column': doc_two_column,
            'borderless-table': doc_table, 'dense-actuarial': doc_actuarial, 'repeated-labels': doc_repeated,
            'pension-statement': doc_statement, 'adjacent-numerics': doc_adjacent,
            'empty-cells': lambda r, s: doc_table(r, s, blanks=True), 'ruled-table': lambda r, s: doc_table(r, s, ruled=True)}

def transform_rect(rect, fn):
    if rect is None: return None
    x0, y0, x1, y1 = rect
    pts = [fn(x, y) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    xs = [q[0] for q in pts]; ys = [q[1] for q in pts]
    return [min(xs), min(ys), max(xs), max(ys)]

def degrade(page, level, rng):
    img = page.img; w, h = img.size; truth = page.truth
    def apply(fn):
        for t in truth:
            t['valueRect'] = transform_rect(t['valueRect'], fn); t['labelRect'] = transform_rect(t['labelRect'], fn)
    quality = 92; rot = 0
    if level == 'clean': pass
    elif level == 'scan':
        img = Image.eval(img, lambda v: int(v * 0.93 + 8))
        px = img.load()
        for _ in range(w * h // 90):
            x = rng.r.randrange(w); y = rng.r.randrange(h); px[x, y] = max(0, px[x, y] - rng.r.randint(10, 60))
        img = img.filter(ImageFilter.GaussianBlur(0.6)); quality = 75
    elif level == 'lowres':
        s = 0.6
        img = img.resize((int(w * s), int(h * s)), Image.BILINEAR); quality = 60
        apply(lambda x, y: (x * s, y * s))
    elif level in ('skew+', 'skew-'):
        ang = 1.5 if level == 'skew+' else -1.5
        cx, cy = w / 2, h / 2
        img = img.rotate(ang, resample=Image.BICUBIC, fillcolor=255, center=(cx, cy))
        a = math.radians(-ang)  # PIL rotates counter-clockwise for positive angles
        apply(lambda x, y: (cx + (x - cx) * math.cos(a) - (y - cy) * math.sin(a),
                            cy + (x - cx) * math.sin(a) + (y - cy) * math.cos(a)))
        quality = 85
    elif level.startswith('rot'):
        rot = int(level[3:])
        if rot == 90:
            img = img.transpose(Image.ROTATE_270); apply(lambda x, y: (h - y, x))
        elif rot == 180:
            img = img.transpose(Image.ROTATE_180); apply(lambda x, y: (w - x, h - y))
        elif rot == 270:
            img = img.transpose(Image.ROTATE_90); apply(lambda x, y: (y, w - x))
        quality = 85
    elif level == 'photocopy':
        img = Image.eval(img, lambda v: int(v * 0.85 + 20))
        px = img.load()
        for _ in range(w * h // 40):
            x = rng.r.randrange(w); y = rng.r.randrange(h); px[x, y] = max(0, px[x, y] - rng.r.randint(20, 110))
        for _ in range(14):
            x = rng.r.randrange(w); y = rng.r.randrange(h); r = rng.r.randint(3, 8)
            ImageDraw.Draw(img).ellipse([x, y, x + r, y + r], fill=rng.r.randint(60, 140))
        img = img.filter(ImageFilter.GaussianBlur(0.9)); ang = 0.7
        cx, cy = w / 2, h / 2
        img = img.rotate(ang, resample=Image.BICUBIC, fillcolor=240, center=(cx, cy)); a = math.radians(-ang)
        apply(lambda x, y: (cx + (x - cx) * math.cos(a) - (y - cy) * math.sin(a),
                            cy + (x - cx) * math.sin(a) + (y - cy) * math.cos(a)))
        quality = 55
    else: raise ValueError(level)
    return img, quality, rot

PLAN_DEV = [(fam, lvl) for fam in FAMILIES for lvl in ['clean', 'scan', 'skew+', 'rot90', 'lowres', 'photocopy']][:60]
def plan_acceptance():
    levels = ['clean', 'scan', 'lowres', 'skew+', 'skew-', 'rot90', 'rot180', 'rot270', 'photocopy', 'scan']
    plan = []
    for i, fam in enumerate(FAMILIES):
        for j, lvl in enumerate(levels): plan.append((fam, lvl))
    return plan

SEED_BASE = {'dev': 1000, 'dev2': 5000, 'acceptance': 9000, 'dev3': 12000, 'acceptance-v3': 13000,
             'dev4': 15000, 'dev5': 16000}

def build(out, split):
    plan = PLAN_DEV if split == 'dev' else plan_acceptance()
    base = SEED_BASE[split]
    os.makedirs(out, exist_ok=True)
    manifest = {'split': split, 'generator': 'tools/ocrbench/generate.py', 'documents': [], 'associations': 0}
    pool, pool_sha = label_pool(split)
    if pool_sha: manifest['labelPoolSha256'] = pool_sha
    for i, (fam, lvl) in enumerate(plan):
        seed = base + i; rng = Rng(seed, pool)
        page = FAMILIES[fam](rng, seed)
        img, quality, rot = degrade(page, lvl, rng)
        name = f'{split}-{i:03d}'
        path = os.path.join(out, name + '.jpg'); img.save(path, 'JPEG', quality=quality, optimize=False)
        w, h = img.size
        for t in page.truth:
            for k in ('valueRect', 'labelRect'):
                if t[k] is not None: t[k] = [round(v, 1) for v in t[k]]
        truth = {'document': name, 'family': fam, 'degradation': lvl, 'rotation': rot, 'seed': seed,
                 'width': w, 'height': h, 'associations': page.truth}
        with open(os.path.join(out, name + '.truth.json'), 'w') as fh: json.dump(truth, fh, indent=1)
        data = open(path, 'rb').read()
        manifest['documents'].append({'document': name, 'family': fam, 'degradation': lvl,
            'image': name + '.jpg', 'sha256': hashlib.sha256(data).hexdigest(),
            'truthSha256': hashlib.sha256(open(os.path.join(out, name + '.truth.json'), 'rb').read()).hexdigest(),
            'associations': len(page.truth)})
        manifest['associations'] += len(page.truth)
    with open(os.path.join(out, 'manifest.json'), 'w') as fh: json.dump(manifest, fh, indent=1)
    print(split, len(plan), 'documents', manifest['associations'], 'associations')

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('out'); ap.add_argument('--split', required=True, choices=list(SEED_BASE))
    a = ap.parse_args(); build(a.out, a.split)
