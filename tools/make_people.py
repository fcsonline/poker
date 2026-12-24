"""Builds the nine players in people/ from MakeHuman's CC0 data (makehumancommunity.org).

Only needed to change the people. Usage: python3 tools/make_people.py MAKEHUMAN_DIR ASSETS_DIR
  MAKEHUMAN_DIR  unpacked github.com/makehumancommunity/makehuman
  ASSETS_DIR     public/data of the npm package makehuman-data (clothes, hair, skins)
Each person is dressed, seated with both hands on the table and saved as one small file:
  gzip( uint32 header length, JSON header, binary arrays ) plus a colour and a hair texture.
"""
import sys, json, gzip, struct, pathlib, colorsys
import numpy as np
from PIL import Image, ImageDraw
MH, AS = map(pathlib.Path, sys.argv[1:3]); D = MH / 'makehuman/data'; OUT = pathlib.Path(__file__).parent.parent / 'people'; OUT.mkdir(exist_ok=True)
SCALE = .235                                   # MakeHuman decimetres to table units
# tone = the skin, brow = [height, arch, thickness] of the drawn eyebrows, eyes = how much bigger than real ones
P = [ # skin, hair and clothes of the nine people
 dict(sex='male', race='caucasian', age=.0, weight=.1, skin='young_caucasian_male/textures/young_lightskinned_male_diffuse', tone='#f0b795', hair='short02', hairc='#6b4426', cloth='male_casualsuit03', shoes='shoes04', brow=[0, .05, 1.2], eye='#7a4a22', face={'chin/chin-width-incr': .3, 'head/head-square': .2}),
 dict(sex='female', race='asian', age=.0, weight=.05, skin='young_asian_female/textures/young_lightskinned_female_diffuse3', tone='#f4c3a0', hair='long01', hairc='#3a241c', cloth='female_casualsuit01', shoes='shoes05', brow=[.01, .045, .8], eye='#5a3319', lips='#d4606a', face={'head/head-oval': .4}),
 dict(sex='male', race='african', age=.1, weight=.3, skin='middleage_african_male/textures/middleage_darkskinned_male_diffuse', tone='#a8755a', hair=None, hairc='#2a1d17', cloth='male_elegantsuit01', shoes='shoes03', brow=[0, .05, 1.25], eye='#4a2a16', beard=.6, whiskers='Full_beard', face={'head/head-oval': .3}),
 dict(sex='female', race='caucasian', age=.0, weight=.05, skin='young_caucasian_female/textures/young_lightskinned_female_diffuse', tone='#f8cbb0', hair='ponytail01', hairc='#c4552a', cloth='female_elegantsuit01', shoes='shoes03', brow=[.01, .05, .75], browc='#a04a26', eye='#3f8f5a', lips='#d9575c', freckles=1, face={'nose/nose-scale-vert-decr': .3}),
 dict(sex='male', race='african', age=.0, weight=.0, skin='young_african_male/textures/young_darkskinned_male_diffuse', tone='#956650', hair='short01', hairc='#3a2820', cloth='male_casualsuit02', shoes='shoes06', brow=[0, .05, 1.15], eye='#4a2a16', face={}),
 dict(sex='male', race='caucasian', age=.45, weight=.5, skin='old_caucasian_male/textures/old_lightskinned_male_diffuse', tone='#f0b597', hair='short04', hairc='#d9d6cf', cloth='male_casualsuit05', shoes='shoes01', brow=[0, .045, 1.35], browc='#e6e2da', eye='#4f8fc0', beard=.5, whiskers='Full_beard', glasses=1, face={'head/head-round': .4}),
 dict(sex='female', race='african', age=.0, weight=.15, skin='young_african_female/textures/young_darkskinned_female_diffuse', tone='#b27d60', hair='Braid01', hairc='#3b2620', cloth='female_casualsuit01', shoes='shoes05', brow=[.01, .05, .85], eye='#7a4a22', lips='#b84a55', glasses=1, face={'head/head-round': .4}),
 dict(sex='male', race='asian', age=.0, weight=.15, skin='young_asian_male/textures/young_lightskinned_male_diffuse3', tone='#eebb93', hair='short04', hairc='#2f211c', cloth='male_casualsuit06', shoes='shoes06', brow=[0, .045, 1.15], eye='#4a2a16', hat='fedora', face={}),
 dict(sex='female', race='caucasian', age=.0, weight=.0, skin='young_caucasian_female/textures/young_lightskinned_female_diffuse2', tone='#f6c6a4', hair='blondwithheadband', hairc='#e0b264', cloth='female_casualsuit01', shoes='shoes05', brow=[.01, .05, .8], browc='#a9793e', eye='#3f86c4', lips='#d9636a', face={})]
# What makes all of them friendly: soft round faces, small noses and corners of the mouth that point up.
SOFT = {'nose/nose-scale-depth-decr': .5, 'nose/nose-scale-vert-decr': .25, 'head/head-fat-incr': .2, 'head/head-age-decr': .8, 'cheek/l-cheek-volume-incr': .15, 'cheek/r-cheek-volume-incr': .15, 'mouth/mouth-angles-up': .7, 'mouth/mouth-scale-horiz-incr': .3, 'expression/units/caucasian/mouth-corner-puller': .8, 'eyes/l-eye-height2-incr': .9, 'eyes/r-eye-height2-incr': .9, 'eyes/l-eye-height1-incr': .5, 'eyes/r-eye-height1-incr': .5, 'eyes/l-eye-height3-incr': .5, 'eyes/r-eye-height3-incr': .5, 'eyes/l-eye-bag-decr': 1, 'eyes/r-eye-bag-decr': 1, 'eyes/l-eye-bag-in': .6, 'eyes/r-eye-bag-in': .6}
SOFT_M = {'nose/nose-scale-horiz-decr': .35, 'forehead/forehead-nubian-decr': .4}

# ---------- MakeHuman files
def load_obj():
    v, vt, f, inner = [], [], [], {'helper-upper-teeth': []}; g = ''
    for l in open(D / '3dobjs/base.obj'):
        a = l.split()
        if not a: continue
        if a[0] == 'v': v.append([float(x) for x in a[1:4]])
        elif a[0] == 'vt': vt.append([float(x) for x in a[1:3]])
        elif a[0] == 'g': g = a[1]
        elif a[0] == 'f' and g == 'body': f.append([[int(y) - 1 for y in x.split('/')[:2]] for x in a[1:]])
        elif a[0] == 'f' and g in inner: inner[g].append([[int(y) - 1 for y in x.split('/')[:2]] for x in a[1:]])
    return np.array(v), np.array(vt), f, inner
BASE, BUV, BF, INNER = load_obj(); NV = len(BASE)
def target(name, cache={}):
    if name not in cache:
        o = np.zeros((NV, 3))
        for l in open(D / 'targets' / (name + '.target')):
            if l[0] != '#' and l.strip(): a = l.split(); o[int(a[0])] = [float(x) for x in a[1:4]]
        cache[name] = o
    return cache[name].copy()
RIG = json.load(open(D / 'rigs/default.mhskel')); BONES = RIG['bones']; NAMES = []
def walk(p):
    for n, b in BONES.items():
        if b['parent'] == p: NAMES.append(n); walk(n)
walk(None); BI = {n: i for i, n in enumerate(NAMES)}; PAR = [BI.get(BONES[n]['parent'], -1) for n in NAMES]
WB = np.zeros((NV, len(NAMES)), np.float32)
for n, l in json.load(open(D / 'rigs/default_weights.mhw'))['weights'].items():
    for i, w in l: WB[i, BI[n]] = w
WB[WB.sum(1) == 0, 0] = 1; WB /= WB.sum(1, keepdims=True)
def under(*roots): s = {BI[r] for r in roots}; return [i for i in range(len(NAMES)) if i in s or any(a in s for a in up(i))]
def up(i):
    while PAR[i] >= 0: i = PAR[i]; yield i

def proxy(kind, name, cache={}):
    k = kind + '/' + name
    if k in cache: return cache[k]
    d = AS / 'proxies' / kind; folder = next(x for x in d.iterdir() if x.name.lower() == name.lower() and not (x.name == 'Eyelashes_01')); j = json.load(open(next(x for x in folder.glob('*.json')))); m = j['metadata']
    fs, p, F = j['faces'], 0, []
    while p < len(fs):                          # three.js JSON format 3
        t = fs[p]; p += 1; n = 4 if t & 1 else 3; vi = fs[p:p + n]; p += n
        if t & 2: p += 1
        ui = None
        if t & 8: ui = fs[p:p + n]; p += n
        if t & 16: p += 1
        if t & 32: p += n
        if t & 64: p += 1
        if t & 128: p += n
        F.append([[a, b] for a, b in zip(vi, ui)])
    cache[k] = dict(ref=np.array(j['ref_vIdxs']), w=np.array(j['weights']), off=np.array(j['offsets']), uv=np.array(j['uvs'][0]).reshape(-1, 2), F=F, hide=np.array(m['deleteVerts'], bool), dir=folder); return cache[k]
fit = lambda p, v: np.einsum('ij,ijk->ik', p['w'], v[p['ref']]) + p['off']
def fitw(p): w = np.einsum('ij,ijk->ik', np.clip(p['w'], 0, None), WB[p['ref']]); return w / w.sum(1, keepdims=True)

# ---------- posing
rot = lambda ax, a: (lambda x, y, z, c, s: np.array([[c + x*x*(1-c), x*y*(1-c) - z*s, x*z*(1-c) + y*s], [y*x*(1-c) + z*s, c + y*y*(1-c), y*z*(1-c) - x*s], [z*x*(1-c) - y*s, z*y*(1-c) + x*s, c + z*z*(1-c)]]))(*(np.array(ax, float) / np.linalg.norm(ax)), np.cos(a), np.sin(a))
unit = lambda v: v / np.linalg.norm(v)
def between(a, b):
    a, b = unit(a), unit(b); c = np.cross(a, b); d = a @ b
    return np.eye(3) if np.linalg.norm(c) < 1e-8 else rot(c, np.arctan2(np.linalg.norm(c), d))
class Pose:
    def __init__(s, v): s.J = {n: (v[RIG['joints'][b['head']]].mean(0), v[RIG['joints'][b['tail']]].mean(0)) for n, b in BONES.items()}; s.M = np.tile(np.eye(4), (len(NAMES), 1, 1))
    def at(s, n, e=0): return (s.M[BI[n]] @ np.append(s.J[n][e], 1))[:3]
    def turn(s, R, pivot, *bones):              # rotates bones and everything attached to them
        T = np.eye(4); T[:3, :3] = R; T[:3, 3] = pivot - R @ pivot
        for i in under(*bones): s.M[i] = T @ s.M[i]
    def skin(s, v, w): h = np.c_[v, np.ones(len(v))]; return np.einsum('ij,jkl,il->ik', w, s.M, h)[:, :3]
RAIL_Z, RAIL_Y = .74, 1.735                     # where the wrists rest, in table units
def sit(v, knees):
    p = Pose(v)
    for s in 'LR':
        sx = 1 if s == 'L' else -1
        p.turn(rot([0, 1, 0], sx * knees) @ rot([1, 0, 0], -1.46), p.at('upperleg01.' + s), 'upperleg01.' + s); p.turn(rot([1, 0, 0], 1.5), p.at('lowerleg01.' + s), 'lowerleg01.' + s)
    p.turn(rot([1, 0, 0], .05), p.at('spine05'), 'spine05'); p.turn(rot([1, 0, 0], .05), p.at('spine02'), 'spine02'); p.turn(rot([1, 0, 0], -.03), p.at('neck01'), 'neck01')
    hip = (p.at('upperleg01.L') + p.at('upperleg01.R')) / 2; base = np.array([0, 1.13, -.2]) / SCALE - hip; p.M[:, :3, 3] += base
    for s in 'LR':
        sx = 1 if s == 'L' else -1; U, E, W = 'upperarm01.' + s, 'lowerarm01.' + s, 'wrist.' + s
        a, b, c = p.at(U), p.at(E), p.at(W); goal = np.array([sx * .24, RAIL_Y, RAIL_Z]) / SCALE; la, lb = np.linalg.norm(b - a), np.linalg.norm(c - b)
        t = goal - a; L = min(np.linalg.norm(t), (la + lb) * .985); t = unit(t); pole = np.array([sx * .75, -1, -.25]); pole = unit(pole - t * (pole @ t)); x = (la*la + L*L - lb*lb) / (2 * L); el = a + t * x + pole * np.sqrt(max(0, la*la - x*x))
        p.turn(between(b - a, el - a), a, U); b, c = p.at(E), p.at(W); p.turn(between(c - b, a + t * L - b), b, E)
        # palm down, fingers forward and a little inwards
        w = p.at(W); f = p.at('finger3-1.' + s) - w; side = p.at('finger2-1.' + s) - p.at('finger5-1.' + s); fr = lambda f, q: np.stack([unit(f), unit(q - f * (q @ f) / (f @ f)), np.cross(unit(f), unit(q - f * (q @ f) / (f @ f)))], 1)
        tf, tq = np.array([-sx * .5, -.06, 1.]), np.array([-sx * 1., -.05, -.5]); R = fr(tf, tq) @ fr(f, side).T
        ax = unit(w - p.at(E)); q = lambda R: np.arctan2(ax @ np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]]) / 1, np.trace(R) - 1 + 1e-9); tw = q(R)
        p.turn(rot(ax, tw * .5), p.at('lowerarm02.' + s), 'lowerarm02.' + s); f = p.at('finger3-1.' + s) - p.at(W); side = p.at('finger2-1.' + s) - p.at('finger5-1.' + s); p.turn(fr(tf, tq) @ fr(f, side).T, p.at(W), W)
        curl = unit(np.cross([0, 1, 0], unit(tf)))
        for n in '2345':
            for k, an in ((1, .10 + .04 * int(n)), (2, .32), (3, .22)): b = f'finger{n}-{k}.{s}'; p.turn(rot(curl, an), p.at(b), b)
    return p

# ---------- textures
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
def tex(path, size): im = Image.open(path).convert('RGBA'); return np.asarray(im.resize((size, size), Image.LANCZOS), float) / 255
def recolor(t, c, gain=1.): l = t[..., :3] @ [.3, .59, .11]; a = t[..., 3] > .3; l = l / max(.02, np.percentile(l[a], 85)); t = t.copy(); t[..., :3] = np.clip(l[..., None] * hexc(c) * gain, 0, 1); return t
def raster(uvs, vals, size):                    # paints per-corner values into texture space
    acc = np.full((size, size), 0.); im = Image.new('F', (size, size), 0); d = ImageDraw.Draw(im)
    for uv, a in zip(uvs, vals): d.polygon([(x * size, (1 - y) * size) for x, y in uv], fill=float(np.mean(a)))
    return np.asarray(im)
def blur(a, r): from PIL import ImageFilter; return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)), float) / 255

class Cartoon:                                   # like in animated films: a bigger head with much bigger eyes
    def __init__(s, v, c):
        j = lambda n: v[RIG['joints'][BONES[n]['head']]].mean(0); s.eyes = [j('eye.L'), j('eye.R')]; s.neck = j('neck03') if 'neck03' in BONES else j('head'); s.big = c.get('eyes', 1.38)
    def __call__(s, v):
        out = v.copy(); near = np.abs(v[:, 0]) < 2.5
        for e in s.eyes:
            d = v - e; r = np.linalg.norm(d * [1, 1, .75], axis=1); t = np.clip((r - .2) / .62, 0, 1); w = 1 - t * t * (3 - 2 * t); out += d * ((s.big - 1) * w)[:, None] + np.array([np.sign(e[0]) * .02, .0, .0]) * w[:, None]
        t = np.clip((out[:, 1] - s.neck[1] + .1) / .75, 0, 1) * near; g = 1 + .25 * (t * t * (3 - 2 * t)); return s.neck + (out - s.neck) * g[:, None]
def spread(uvs, vals, size):                    # like raster(), but blends the corner values (for example positions)
    out = np.full((size, size, 3), np.nan)
    for uv, a in zip(uvs, vals):
        for i in range(1, len(uv) - 1):
            p = np.array([uv[0], uv[i], uv[i + 1]]) * [size, -size] + [0, size]; q = np.array([a[0], a[i], a[i + 1]]); x0, y0 = np.floor(p.min(0)).astype(int); x1, y1 = np.ceil(p.max(0)).astype(int) + 1; X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); (ax, ay), (bx, by), (cx, cy) = p; det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
            if abs(det) < 1e-9: continue
            u = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / det; w = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / det; k = 1 - u - w; m = (u > -.12) & (w > -.12) & (k > -.12) & (X >= 0) & (Y >= 0) & (X < size) & (Y < size); out[Y[m], X[m]] = (u[..., None] * q[0] + w[..., None] * q[1] + k[..., None] * q[2])[m]
    return out
def eyeball(colour, size=256):                  # white, big iris, big pupil and two reflections; the picture holds both eyes
    y, x = np.mgrid[0:size, 0:size] / size; im = np.ones((size, size, 3)) * hexc('#fbf6f0'); c = hexc(colour); soft = lambda d, r, e=.006: np.clip((r - d) / e + .5, 0, 1)[..., None]
    for cx, cy in EYES:
        d = np.hypot(x - cx, y - cy); low = np.clip((y - cy) / .16 + .35, 0, 1)[..., None]; iris = c * .75 + (np.clip(c * 1.5 + .16, 0, 1) - c * .75) * low
        for r_, col in ((.15, c * .28), (.135, iris), (.072, np.array([.04, .03, .035]))): m = soft(d, r_); im = im * (1 - m) + col * m
        for ox, oy, r_, a in ((-.047, -.054, .036, 1), (.046, .05, .017, .75)): m = soft(np.hypot(x - cx - ox, y - cy - oy), r_) * a; im = im * (1 - m) + m
    return im
EYES = (.7, .3), (.3, .7)

def build(k, c):
    v = BASE.copy(); s, r, ag = c['sex'], c['race'], c['age']
    for a, w in (('young', 1 - ag), ('old', ag)):
        v += w * target(f'macrodetails/{r}-{s}-{a}'); hv = c['weight']; mus = 'averagemuscle'
        v += w * (1 - abs(hv)) * target(f'macrodetails/universal-{s}-{a}-{mus}-averageweight')
        if hv: v += w * abs(hv) * target(f'macrodetails/universal-{s}-{a}-{mus}-' + ('maxweight' if hv > 0 else 'minweight'))
    for n, w in c['face'].items(): v += w * target(n)
    for n, w in {**SOFT, **(SOFT_M if s == 'male' else {})}.items(): v += w * target(n)
    moves = {'blink': [('eye-left-closure', 1), ('eye-right-closure', 1)], 'smile': [('mouth-corner-puller', .6), ('mouth-open', .32), ('mouth-parling', .5), ('eyebrows-left-up', .5), ('eyebrows-right-up', .5), ('eye-left-slit', .35), ('eye-right-slit', .35)], 'sad': [('mouth-depression', .7), ('eyebrows-left-inner-up', .6), ('eyebrows-right-inner-up', .6)], 'talk': [('mouth-open', .5), ('mouth-part-later', .2)]}
    moves = {m: v + sum(w * target('expression/units/caucasian/' + n) for n, w in l) for m, l in moves.items()}
    cartoon = Cartoon(v, c); v = cartoon(v); moves = {m: cartoon(q) for m, q in moves.items()}
    pose = sit(v, .02 if s == 'male' else -.16); hide = np.zeros(NV, bool)
    items = [('clothes', c['cloth']), ('clothes', c['shoes'])] + ([('clothes', c['hat'])] if c.get('hat') else [])
    for kind, n in items: hide |= proxy(kind, n)['hide']
    open_ = lambda q: abs(q[0]) < .75 and q[2] > .1        # skin that shows inside an open collar
    if c['cloth'] != 'male_elegantsuit01':
        neck = v[RIG['joints'][BONES['neck01']['head']]].mean(0); lift = np.array([hide[i] and i < 13380 and open_(v[i]) and neck[1] - 1.75 < v[i][1] for i in range(NV)]); hide[lift] = False; v2 = v.copy(); v[lift, 2] -= .07; v[lift, 1] -= .02
        for m in moves.values(): m[lift] = v[lift]
    if c['cloth'] != 'female_elegantsuit01': hide |= (np.arange(NV) < 13380) & (v[:, 1] < v[RIG['joints'][BONES['lowerleg01.L']['head']]].mean(0)[1] + 1)
    # one colour picture for everything solid (2 x 2 tiles), one see-through picture for hair, brows and lashes
    S = 512; atlas = np.ones((2 * S, 2 * S, 3)) * .5; soft = np.zeros((2 * S, S, 4)); T = 2048
    solid, seeth = [], []
    skinf = [f for f in BF if not any(hide[a] for a, _ in f)]
    sk = tex(AS / 'skins' / (c['skin'] + '.png'), T)[..., :3]; 
    headf = [f for f in skinf if WB[f[0][0], under('head')].sum() > .5 and all(BUV[b][0] > .64 and .14 < BUV[b][1] < .88 for _, b in f)]; eyey = v[RIG['joints'][BONES['eye.L']['head']]].mean(0)[1]; nose = max((v[a] for f in headf for a, _ in f if eyey - 1 < v[a][1] < eyey - .2 and abs(v[a][0]) < .1), key=lambda q: q[2]); chin = min(v[a][1] for f in headf for a, _ in f if v[a][2] > nose[2] - .75)
    lipm = np.zeros(NV, bool); lipm[np.abs(target('mouth/mouth-upperlip-volume-incr')).sum(1) + np.abs(target('mouth/mouth-lowerlip-volume-incr')).sum(1) > .012] = True
    fuv = lambda fs, uv: [[uv[b] for _, b in f] for f in fs]
    # skin: one clean warm tone with only a little of the photograph left, then everything else is painted by position on the face
    from PIL import ImageFilter; mix = lambda a, b, m: a * (1 - m[..., None]) + b * m[..., None]; tone = hexc(c['tone']); sk = np.stack([blur(sk[..., i], 11) for i in range(3)], -1); mean = np.median(np.array([sk[min(T - 1, int((1 - BUV[b][1]) * T)), min(T - 1, int(BUV[b][0] * T))] for f in headf for _, b in f]), 0); sk = np.clip(tone * (1 + (sk / mean - 1) * .15), 0, 1)
    at = spread(fuv(headf, BUV), [[v[a] for a, _ in f] for f in headf], T); bad = np.isnan(at[..., 0]); at[bad] = 99; ex, ey_, ez = v[RIG['joints'][BONES['eye.L']['head']]].mean(0); X, Y, Z = np.abs(at[..., 0]), at[..., 1], at[..., 2]; front = np.clip((Z - (nose[2] - 1.0)) / .3, 0, 1) * ~bad
    bump = lambda x, y, rx, ry: np.exp(-(((X - x) / rx) ** 2 + ((Y - y) / ry) ** 2)) * front; dark = mean.mean() * 0 + tone.mean() < .5; my = v[lipm][:, 1].mean()
    blush = tone * [1.06, .66, .62]; sk = mix(sk, blush, .28 * bump(ex * 1.5, nose[1] + .1, .26, .19)); sk = mix(sk, blush, .2 * bump(0, nose[1], .15, .13)); sk = mix(sk, tone * [1.0, .72, .68], .45 * np.clip((X - .92) / .1, 0, 1) * (np.abs(Y - ey_) < .6))
    sk = mix(sk, tone * .8, .35 * bump(ex, ey_ + .27, .3, .08))
    hairc = hexc(c.get('browc', c['hairc']))
    if c.get('beard') or c.get('stubble'):
        top = my - .06 + np.clip(X - .36, 0, None) * 1.3; low = np.clip((top - Y) / .07, 0, 1); chin_ = np.clip((Y - (chin - .42)) / .12, 0, 1); tash = np.clip((.36 - X) / .12, 0, 1) * np.clip((nose[1] - .25 - Y) / .06, 0, 1) * (Y > my - .05)
        m = np.maximum(low * chin_, tash * (not c.get('whiskers'))) * (Z > v[RIG['joints'][BONES['head']['head']]].mean(0)[2] - .25) * ~bad; rng = np.random.default_rng(k); m = blur(m, 6) * (.86 + .28 * (blur(rng.random((T, T)), 2.2) - .5) * 4); sk = mix(sk, hairc * .9, np.clip(m * (c.get('beard') or c['stubble'] * .4), 0, 1))
    lips = blur(raster(fuv(headf, BUV), [[float(lipm[a]) for a, _ in f] for f in headf], T), 5); sk = mix(sk, hexc(c['lips']) if c.get('lips') else tone * [.93, .62, .58], lips * (.8 if c.get('lips') else .6))
    if c.get('freckles'):
        rng = np.random.default_rng(3); dots = blur((rng.random((T, T)) > .9965) * 1., 2.4) * 16; sk = mix(sk, tone * [.78, .55, .42], np.clip(dots, 0, 1) * .75 * np.clip(bump(ex * 1.1, nose[1] + .16, .42, .15) * 1.6, 0, 1))
    # eyebrows, drawn as one soft stroke: a friendly arch, thin at the outer end
    lift, arch, thick = c['brow']; t = (X - ex * .5) / (ex * 1.2); u = np.clip(t, 0, 1); line = ey_ + .44 + lift + arch * 1.9 * np.sin(u * 2.5) - .075 * u ** 2; half = .043 * thick * np.clip(.8 + .5 * np.sin(u * 2.2) - .75 * u, .2, 1.2) * np.clip((t + .05) / .2, .3, 1); m = np.clip((half - np.abs(Y - line)) / .02 + .5, 0, 1) * (t > -.06) * np.clip((1.06 - t) / .08, 0, 1) * front; rng = np.random.default_rng(9); sk = mix(sk, hairc * (.82 if hairc.mean() > .3 else 1), blur(m, 2) * .92)
    # keep the head at full detail: it gets its own tile cropped from the skin picture
    hu = np.array([BUV[b] for f in headf for _, b in f]); bx = [hu[:, 0].min(), hu[:, 1].min(), hu[:, 0].max(), hu[:, 1].max()]
    crop = Image.fromarray((np.clip(sk, 0, 1) * 255).astype('uint8')).crop([int(bx[0] * T) - 2, int((1 - bx[3]) * T) - 2, int(bx[2] * T) + 2, int((1 - bx[1]) * T) + 2]).resize((S, S), Image.LANCZOS)
    put = lambda im, x, y: atlas.__setitem__((slice(y * S, y * S + S), slice(x * S, x * S + S)), im)
    put(np.asarray(crop, float) / 255, 0, 0); bodyim = np.asarray(Image.fromarray((np.clip(sk, 0, 1) * 255).astype('uint8')).resize((S // 2, S // 2), Image.LANCZOS), float) / 255
    atlas[S:S + S // 2, S:S + S // 2] = bodyim
    e = 2 / T; tileh = lambda u: [(u[0] - bx[0] + e) / (bx[2] - bx[0] + 2 * e) * .5, 1 - (1 - (u[1] - bx[1] + e) / (bx[3] - bx[1] + 2 * e)) * .5]
    quarter = lambda x, y, z=.25: (lambda u: [x + u[0] % 1.0001 * z, 1 - (y + (1 - u[1] % 1.0001) * z)])
    hs = {id(f) for f in headf}; parts = []
    morph = lambda fn: {m: fn(q) for m, q in moves.items()}
    swatch = {}                                 # plain colours for the inside of the mouth
    for i, (n, col) in enumerate({'white': '#fdf8f0', 'mouth': '#6b2426', 'tongue': '#d9737a', 'skin': c['tone']}.items()): atlas[S:S + 64, i * 64:i * 64 + 64] = hexc(col); swatch[n] = ((i * 64 + 32) / (2 * S), 1 - (S + 32) / (2 * S))
    def skinuv(f, b):
        if id(f) in hs: return tileh(BUV[b])
        x, y = BUV[f[0][1]]
        return swatch['mouth'] if x > .755 and y < .145 else swatch['skin'] if x < .16 and .54 < y < .64 else quarter(.5, .5)(BUV[b])
    parts.append((pose.skin(v, WB), WB, [[(a, skinuv(f, b)) for a, b in f] for f in skinf], 0, {m: pose.skin(q, WB) for m, q in moves.items()}, None, 1))
    for q in (v, *moves.values()): idx = np.unique([a for n in INNER for f in INNER[n] for a, _ in f]); mid = q[idx].mean(0); q[idx] = mid + (q[idx] - mid) * [.92, 1.1, 1] - [0, .05, .005]  # well behind the lips
    parts.append((pose.skin(v, WB), WB, [[(a, swatch['white' if 'teeth' in n else 'tongue']) for a, _ in f] for n in INNER for f in INNER[n]], 0, {m: pose.skin(q, WB) for m, q in moves.items()}, None, 0))
    def add(kind, n, im, place, soft_=0, tint=None, moving=False, only=None):
        p = proxy(kind, n); w = fitw(p); q = fit(p, v); F = [f for f in p['F'] if not only or all(only(q[a]) for a, _ in f)]; parts.append((pose.skin(q, w), w, [[(a, place(p['uv'][b])) for a, b in f] for f in F], soft_, {m: pose.skin(fit(p, x), w) for m, x in moves.items()} if moving else None, tint(q) if tint else None, 0)); return p, q
    # clothes: the top half takes the player's colour, so it is made light grey here
    p = proxy('clothes', c['cloth']); im = tex(next(p['dir'].glob('textures/*_diffuse.png')), S)[..., :3]; ao = next(p['dir'].glob('textures/*_ao.png'), None)
    ao = tex(ao, S)[..., 0] if ao else np.ones((S, S))
    if c['cloth'] in ('male_casualsuit02', 'female_casualsuit01'):   # remove the print from the shirt
        import cv2; mask = cv2.morphologyEx(((im[..., 0] > im[..., 2] + .02) * 255).astype('uint8'), cv2.MORPH_CLOSE, np.ones((41, 41))); mask = cv2.dilate(mask, np.ones((13, 13)))
        im = cv2.inpaint((im * 255).astype('uint8'), mask, 5, cv2.INPAINT_TELEA) / 255.; ao = cv2.inpaint((ao * 255).astype('uint8'), mask, 5, cv2.INPAINT_TELEA) / 255.
    im = im * (.35 + .65 * ao[..., None])
    q = fit(p, v); waist = v[RIG['joints'][BONES['spine04']['head']]].mean(0)[1] - .05; suit = c['cloth'] == 'male_elegantsuit01'
    # the shirt is the connected piece of cloth that reaches the shoulders
    root = list(range(len(q)))
    def find(a):
        while root[a] != a: root[a] = root[root[a]]; a = root[a]
        return a
    for f in p['F']:
        for a, _ in f[1:]: root[find(a)] = find(f[0][0])
    comp = np.array([find(a) for a in range(len(q))]); reach = {a: q[comp == a, 1].max() for a in set(comp)}; low_ = {a: q[comp == a, 1].min() for a in set(comp)}; whole = suit or c['cloth'] == 'male_worksuit01'
    up_ = np.array([(reach[a] > waist + 1.2 and (low_[a] > waist - 3.2 or y > waist)) for a, y in zip(comp, q[:, 1])]) | whole
    top = raster([[p['uv'][b] for _, b in f] for f in p['F']], [[float(up_[a]) for a, _ in f] for f in p['F']], S) > .5
    l = im @ [.3, .59, .11]; ref = np.percentile(l[top], 60); r_ = l / ref; r_ = 1 + (r_ - 1) * {'male_casualsuit03': .42, 'female_elegantsuit01': .42, 'male_casualsuit05': .8}.get(c['cloth'], .22)  # a low number also hides prints
    r_ = r_ * (.55 + .45 * ao)
    grey = np.clip(r_ * .72, 0, 1)
    if suit:                                    # keep the suit dark, colour only the shirt and tie
        lum = {a: np.mean([l[min(S - 1, int((1 - p['uv'][b][1]) * S)), min(S - 1, int(p['uv'][b][0] * S))] for f in p['F'] for x, b in f if comp[x] == a]) for a in set(comp)}; print('   suit parts', sorted(round(float(x), 2) for x in lum.values())); up_ = np.array([lum[a] > .18 for a in comp]); top = raster([[p['uv'][b] for _, b in f] for f in p['F']], [[float(up_[a]) for a, _ in f] for f in p['F']], S) > .5; grey = np.clip(l * .95, 0, 1); im = np.clip(im * 1.5 + np.array([.02, .025, .035]), 0, 1)
    im = np.where(top[..., None], grey[..., None], im); put(im, 1, 0)
    add('clothes', c['cloth'], im, lambda u: [.5 + u[0] * .5, 1 - (1 - u[1]) * .5], tint=lambda q: up_.astype(float))
    p = proxy('clothes', c['shoes']); atlas[S:S + 256, S + 256:] = tex(next(p['dir'].glob('textures/*_diffuse.png')), 256)[..., :3]; add('clothes', c['shoes'], None, quarter(.75, .5))
    p = proxy('eyes', 'Low-Poly'); atlas[S + 256:, S:S + 256] = eyeball(c['eye']); add('eyes', 'Low-Poly', None, quarter(.5, .75))
    if c.get('hat'): p = proxy('clothes', c['hat']); atlas[S + 256:, S + 256:] = np.clip((tex(p['dir'] / 'textures/fedora_texture_grey.png', 256)[..., :3] @ [.3, .59, .11])[..., None] ** .7 * hexc('#c99a62') * 1.9, 0, 1); _, q = add('clothes', c['hat'], None, quarter(.75, .75)); rim = np.percentile(q[:, 1], 15)
    if c['hair']: p = proxy('hair', c['hair']); soft[:S] = recolor(tex(next(p['dir'].glob('textures/*.png')), S), c['hairc'], 1.15); add('hair', c['hair'], None, lambda u: [u[0], 1 - (1 - u[1]) * .5], 1, only=(lambda q: q[1] < rim + .02) if c.get('hat') else None)
    p = proxy('eyelashes', 'eyelashes02'); soft[S:S + 256, 256:] = recolor(tex(next(p['dir'].glob('textures/*.png')), 256), '#14100e'); add('eyelashes', 'eyelashes02', None, lambda u: [.5 + u[0] * .5, 1 - (.5 + (1 - u[1]) * .25)], 1, moving=True, only=lambda q: q[1] > eyey)
    if c.get('whiskers'): p = proxy('hair', c['whiskers']); soft[S:S + 256, :256] = recolor(tex(next(p['dir'].glob('textures/*.png')), 256), c.get('browc', c['hairc']), 1.1); add('hair', c['whiskers'], None, lambda u: [u[0] * .5, 1 - (.5 + (1 - u[1]) * .25)], 1, moving=True)
    # ---------- the game only needs a few joints
    keep = ['root', 'spine05', 'neck01', 'head', 'eye.L', 'eye.R'] + [b + '.' + s for s in 'LR' for b in ('clavicle', 'upperarm01', 'lowerarm01', 'wrist')]; near = [next((keep.index(NAMES[j]) for j in [i, *up(i)] if NAMES[j] in keep), 0) for i in range(len(NAMES))]
    near = np.array(near); near[[BI[n] for n in NAMES if n.startswith(('neck02', 'neck03'))]] = keep.index('neck01')
    joints = [[round(float(x) * SCALE, 5) for x in pose.at(n)] for n in keep]; parent = [-1, 0, 1, 2, 3, 3, 1, 6, 7, 8, 1, 10, 11, 12]
    V, N, UV, SI, SW, TI, MO, F = [], [], [], [], [], [], {m: [] for m in moves}, [[], []]
    for pos, w, faces, so, mo, tint, isskin in parts:
        n = np.zeros_like(pos)
        for f in faces: a = [x[0] for x in f]; nn = np.cross(pos[a[1]] - pos[a[0]], pos[a[2]] - pos[a[0]]); n[a] += nn
        n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
        if isskin:                              # light falls on the face as if it were rounder, without hard shadows in every fold
            ball = v - [0, ey_ - .15, .25]; ball = ball * [1, .8, 1.1]; ball /= np.linalg.norm(ball, axis=1, keepdims=True); b = np.zeros(len(v)); b[[a for f in headf for a, _ in f]] = 1; b *= .62 * np.clip((v[:, 1] - chin - .02) / .4, 0, 1) * np.clip((.95 - np.abs(v[:, 0])) / .2, 0, 1); n = n * (1 - b[:, None]) + ball * b[:, None]; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
        W = np.zeros((len(pos), len(keep)))
        for i in range(len(NAMES)): W[:, near[i]] += w[:, i]
        order = np.argsort(-W, 1)[:, :4]; ww = np.take_along_axis(W, order, 1); ww /= ww.sum(1, keepdims=True); seen = {}
        for f in faces:
            ids = []
            for a, u in f:
                key = (a, round(u[0], 5), round(u[1], 5))
                if key not in seen:
                    seen[key] = len(V); V.append(pos[a] * SCALE); N.append(n[a]); UV.append(u); SI.append(order[a]); SW.append(ww[a]); TI.append(tint[a] if tint is not None else 0)
                    for m in moves: MO[m].append((mo[m][a] - pos[a]) * SCALE if mo else [0, 0, 0])
                ids.append(seen[key])
            for i in range(1, len(ids) - 1): F[so] += [ids[0], ids[i], ids[i + 1]]
    V = np.array(V); lo, hi = V.min(0), V.max(0); nv = len(V); blobs, head = [], dict(verts=nv, solid=len(F[0]), soft=len(F[1]), lo=lo.tolist(), size=(hi - lo).tolist(), joints=joints, parent=parent, names=keep, glasses=bool(c.get('glasses')), eyes=[joints[4], joints[5]], morphs={})
    blobs.append(np.array(F[0] + F[1], np.uint16)); blobs.append(np.round((V - lo) / (hi - lo) * 65535).astype(np.uint16)); blobs.append(np.clip(np.round(np.array(UV) * 65535), 0, 65535).astype(np.uint16))
    for m, a in MO.items(): a = np.array(a); i = np.where(np.abs(a).max(1) > 4e-4)[0]; head['morphs'][m] = len(i); blobs += [i.astype(np.uint16), np.round(a[i] * 1e5).clip(-32767, 32767).astype(np.int16)]
    blobs.append(np.round(np.array(N) * 127).astype(np.int8)); blobs.append(np.array(SI, np.uint8)); w8 = np.round(np.array(SW) * 255).astype(int); w8[:, 0] += 255 - w8.sum(1); blobs.append(w8.astype(np.uint8)); blobs.append((np.array(TI) * 255).astype(np.uint8))
    assert nv < 65536; j = json.dumps(head).encode(); j += b' ' * (-(4 + len(j)) % 4); raw = struct.pack('<I', len(j)) + j + b''.join(b.tobytes() for b in blobs)
    (OUT / f'{k}.bin').write_bytes(gzip.compress(raw, 9, mtime=0))
    Image.fromarray((np.clip(atlas, 0, 1) * 255).astype('uint8')).save(OUT / f'{k}.webp', quality=86, method=6)
    # let the hair colour bleed under transparent pixels, so edges do not turn dark
    al = soft[..., 3:]; col = soft[..., :3]; b = np.stack([blur(col[..., i] * al[..., 0], 6) for i in range(3)], -1) / np.maximum(blur(al[..., 0], 6)[..., None], .02); soft[..., :3] = np.where(al > .5, col, np.clip(b, 0, 1)); Image.fromarray((np.clip(soft, 0, 1) * 255).astype('uint8'), 'RGBA').save(OUT / f'{k}-hair.webp', quality=82, method=6, exact=True)
    print(k, c['cloth'], 'verts', nv, 'triangles', (len(F[0]) + len(F[1])) // 3, 'KB', [round(x.stat().st_size / 1024) for x in (OUT / f'{k}.bin', OUT / f'{k}.webp', OUT / f'{k}-hair.webp')])
for k, c in enumerate(P):
    if len(sys.argv) < 4 or str(k) in sys.argv[3].split(','): build(k, c)
