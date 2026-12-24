"""Draws the title "Hold'em Night" as one vector shape: python3 tools/make_title.py Alcazar.ttf > src/title.svg
The font (Alcazar, (c) 2023 Vladimir Nikolic, all rights reserved) is not part of this repository. It has no apostrophe, so one is drawn here."""
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
font = TTFont(sys.argv[1]); glyphs, cmap, adv = font.getGlyphSet(), font.getBestCmap(), font['hmtx']
def bounds(ch):
    b = BoundsPen(glyphs); glyphs[cmap[ord(ch)]].draw(b); return b.bounds
top = bounds('D')[3]; pen = SVGPathPen(glyphs, ntos=lambda v: str(round(v))); x = 0
def poly(points):
    pen.moveTo(points[0]); [pen.lineTo(p) for p in points[1:]]; pen.closePath()
for ch in "HOLD'EM NIGHT":
    if ch == "'":  # a wedge with the same shade to the lower right as the letters
        w, h, t = 120, 250, -top
        poly([(x + 10, t + 14), (x + 10 + w, t + 14), (x + 10 + w * .72, t + h), (x + 10 + w * .28, t + h)])
        poly([(x + 22 + w, t + 26), (x + 50 + w, t + 54), (x + 50 + w * .74, t + h + 44), (x + 38 + w * .3, t + h + 44), (x + 14 + w * .3, t + h + 16), (x + 18 + w * .74, t + h + 16)])
        x += w + 62; continue
    if ch == ' ': x += 260; continue
    glyphs[cmap[ord(ch)]].draw(TransformPen(pen, (1, 0, 0, -1, x, 0))); x += adv[cmap[ord(ch)]][0]
low = min(bounds(c)[1] for c in 'HOLDEMNIGT')
print(f'<svg viewBox="0 {-round(top) - 6} {round(x)} {round(top - low) + 12}" aria-hidden="true"><defs><linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff0b8"/><stop offset=".45" stop-color="#ffc64a"/><stop offset="1" stop-color="#d98a1f"/></linearGradient></defs><path fill="url(#gold)" d="{pen.getCommands()}"/></svg>')
