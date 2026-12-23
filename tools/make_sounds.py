"""Builds src/sounds.js: card and chip recordings from Kenney's Casino Audio (CC0, kenney.nl) plus a few soft wooden notes.
Usage: python3 tools/make_sounds.py CASINO_AUDIO_DIR      (needs ffmpeg, numpy, scipy)
"""
import sys, subprocess, base64, json, pathlib, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; SRC = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(__file__).parent.parent / 'src/sounds.js'; rng = np.random.default_rng(5)
def load(n): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(SRC / (n + '.ogg')), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
def loud(x): w = int(.03 * SR); e = np.convolve(x * x, np.ones(w) / w); return np.sqrt(e.max())
def finish(x, level, fade=.012): # same loudness for every take, no clipping
    x = x * level / loud(x); x = np.tanh(x * 1.15) / 1.15; n = int(fade * SR); x[-n:] *= np.linspace(1, 0, n) ** 2; return x
def clean(n, level, most=.7, dark=6500):
    x = load(n); e = np.abs(x); a = max(0, np.argmax(e > .06 * e.max()) - 60); b = len(x) - np.argmax(e[::-1] > .012 * e.max()); x = x[a:min(b, a + int(most * SR))].copy()
    x = sosfilt(butter(2, 90, 'high', fs=SR, output='sos'), x); soft = sosfilt(butter(1, dark, 'low', fs=SR, output='sos'), x); x = .35 * x + .65 * soft   # take the edge off
    x[:20] *= np.linspace(0, 1, 20); return finish(np.r_[x, np.zeros(200)], level, .02)
def note(f, d=.9, v=1.): # a marimba bar: a few partials, each fading faster than the one below, and a felt mallet
    t = np.arange(int(d * SR)) / SR; x = sum(a * np.exp(-t / (tau * d)) * np.sin(2 * np.pi * f * r * t) for r, a, tau in ((1, 1, .3), (2.001, .1, .2), (3.93, .22, .07), (9.2, .05, .025))); m = rng.normal(size=len(t)) * np.exp(-t / .004); x += .12 * sosfilt(butter(2, [300, 2500], 'band', fs=SR, output='sos'), m); x[:40] *= np.linspace(0, 1, 40); return x * v
def mix(*l): n = max(int(a * SR) + len(x) for a, x in l); o = np.zeros(n); [o.__setitem__(slice(int(a * SR), int(a * SR) + len(x)), o[int(a * SR):int(a * SR) + len(x)] + x) for a, x in l]; return o
def knock(k): # a knuckle on a padded wooden table
    t = np.arange(int(.22 * SR)) / SR; q = 1 + .04 * k; x = sum(a * np.exp(-t / tau) * np.sin(2 * np.pi * f * q * t) for f, a, tau in ((148, 1, .034), (262, .75, .026), (431, .42, .016), (742, .2, .009), (1260, .1, .005))); x += .5 * sosfilt(butter(2, [250, 1900], 'band', fs=SR, output='sos'), rng.normal(size=len(t)) * np.exp(-t / .0035)); return x
hz = lambda n: 440 * 2 ** (n / 12)
S = {
 'slide': [clean(f'card-slide-{i}', .085, .24) for i in (2, 3, 4, 5, 6, 7, 8)], 'place': [clean(f'card-place-{i}', .13, .26) for i in (1, 2, 3, 4)], 'shove': [clean(f'card-shove-{i}', .1, .5) for i in (1, 3, 4)],
 'shuffle': [finish(clean('card-shuffle', .06, 1.7), .06, .35)],
 'chip': [clean(n, .1, .16) for n in ('chip-lay-1', 'chip-lay-2', 'chips-collide-1', 'chips-collide-2', 'chips-collide-3', 'chips-collide-4', 'chips-stack-1', 'chips-stack-2', 'chips-stack-4', 'chips-stack-5', 'chips-stack-6')],
 'rake': [clean(f'chips-handle-{i}', .1, .85) for i in (2, 4, 5, 6)], 'stack': [clean('chips-stack-3', .12, .3), clean('chips-handle-3', .12, .3), clean('chip-lay-3', .12, .3)],
 'knock': [finish(knock(k), .2) for k in (0, 1, 2)],
 'turn': [finish(mix((0, note(hz(-5), .7)), (.13, note(hz(0), 1.1))), .13, .2)], 'low': [finish(note(hz(-5), .16), .07, .05)], 'bank': [finish(mix((0, note(hz(0), .5)), (.15, note(hz(-5), .8))), .11, .15)],
 'win': [finish(mix(*[(i * .085, note(hz(n), 1.3, v)) for i, (n, v) in enumerate(((-9, .8), (-5, .8), (-2, .85), (3, 1), (7, .7)))]), .15, .4)],
 'join': [finish(mix((0, note(hz(-9), .4)), (.09, note(hz(-2), .7))), .09, .15)], 'leave': [finish(mix((0, note(hz(-2), .4)), (.09, note(hz(-9), .7))), .08, .15)], 'pop': [finish(note(hz(7), .22, 1), .06, .06)] }
def mp3(x): return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
D = {k: [base64.b64encode(mp3(x)).decode() for x in v] for k, v in S.items()}
OUT.write_text("/* Made by tools/make_sounds.py. Card and chip recordings: Kenney, Casino Audio (kenney.nl), CC0. Notes and knocks are generated. MP3, base64. */\nconst SOUNDS = " + json.dumps(D, separators=(',', ':')) + ';\n'); print({k: len(v) for k, v in S.items()}, OUT.stat().st_size // 1024, 'KB')
if len(sys.argv) > 2: # a short preview of one hand
    P = lambda k, i=0: S[k][i % len(S[k])]; ev = [(0, P('shuffle'))]; t = 2.; ev += [(t + i * .09, P('slide', i)) for i in range(10)]; t = 3.6; ev += [(t + i * .055, P('chip', i * 3)) for i in range(4)]; ev += [(4.9, P('knock')), (5.18, P('knock', 1))]; ev += [(6., P('shove', 1))]; ev += [(6.9 + i * .16, P('place', i)) for i in range(3)]; ev += [(8., P('turn'))]; ev += [(9.5, P('stack')), (9.5, P('rake', 1))] + [(9.55 + i * .045, P('chip', i * 5)) for i in range(9)]; ev += [(11, P('rake', 2)), (11.25, P('win'))] + [(11.4 + i * .06, P('chip', i * 7)) for i in range(8)]
    x = mix(*ev, (14, np.zeros(10))); t = np.arange(int(.4 * SR)) / SR; room = rng.normal(size=len(t)) * np.exp(-t / .07); room = sosfilt(butter(1, 3200, 'low', fs=SR, output='sos'), room); room /= np.sqrt((room ** 2).sum()); x = x + .16 * fftconvolve(x, room)[:len(x)]; x = x / np.abs(x).max() * .85
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '128k', sys.argv[2]], input=x.astype(np.float32).tobytes(), check=True)
