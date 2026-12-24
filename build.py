# Joins src/ into one index.html
import pathlib
d=pathlib.Path(__file__).parent; r=lambda n:(d/'src'/n).read_text()
o=r('shell.html')
for k,f in(('/*ENGINE*/','engine.js'),('/*I18N*/','i18n.js'),('/*HUMANS*/','humans.js'),('/*PEOPLE*/','people.js'),('/*SCENE*/','scene.js'),('/*SOUNDS*/','sounds.js'),('/*SOUND*/','sound.js'),('/*VOICE*/','voice.js'),('/*KNOCK*/','knock.js'),('/*APP*/','app.js')): o=o.replace(k,r(f).strip())
(d/'index.html').write_text(o); print(len(o))
