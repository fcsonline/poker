# Joins src/ into one index.html
import pathlib
d=pathlib.Path(__file__).parent; r=lambda n:(d/'src'/n).read_text()
o=r('shell.html')
for k,f in(('/*ENGINE*/','engine.js'),('/*I18N*/','i18n.js'),('/*HUMANS*/','humans.js'),('/*PEOPLE*/','people.js'),('/*ROOMS*/','rooms.js'),('/*SCENE*/','scene.js'),('/*SOUNDS*/','sounds.js'),('/*SOUND*/','sound.js'),('/*VOICE*/','voice.js'),('/*KNOCK*/','knock.js'),('/*NEWS*/','news.js'),('/*QR*/','qr.js'),('/*APP*/','app.js')): o=o.replace(k,r(f).strip())
o=o.replace('<!--TITLE-->',(d/'src/title.svg').read_text().strip())
import hashlib
# shapes and pictures of the people must belong together, so their address changes when any of them does
o=o.replace('PEOPLEV',hashlib.sha256(b''.join(f.read_bytes() for f in sorted((d/'people').iterdir()))).hexdigest()[:7])
b=hashlib.sha256(o.encode()).hexdigest()[:7]; o=o.replace('/*BUILD*/',b); (d/'index.html').write_text(o)
# GitHub Pages fills in the published commit (Jekyll); the game compares "build" with its own to notice a newer version
(d/'version.json').write_text('---\n---\n{"commit":"{{ site.github.build_revision }}","time":"{{ site.time | date: \'%s\' }}","build":"'+b+'"}\n'); print(len(o))
