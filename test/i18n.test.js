const fs=require('fs'),vm=require('vm'),A=require('assert'),src=n=>fs.readFileSync(__dirname+'/../src/'+n,'utf8');
globalThis.window={};globalThis.document={documentElement:{}};
vm.runInThisContext(src('engine.js'));vm.runInThisContext(src('i18n.js')+';Object.assign(globalThis,{TEXTS,LANGS,setLang,tr,trHand,trMessage,I18N})');
const langs=Object.keys(LANGS),keys=new Set();
for(const r of TEXTS){A.equal(r.length,langs.length,'columns: '+r[0]);A(!keys.has(r[0]),'twice: '+r[0]);keys.add(r[0]);const h=s=>(s.match(/\{\d\}/g)||[]).sort().join();for(const t of r){A(t&&t.trim(),'empty: '+r[0]);A.equal(h(t),h(r[0]),'placeholders: '+t)}}
// every possible hand name is translated in every language
const C=s=>s.split(' ').map(x=>'23456789TJQKA'.indexOf(x[0])*4+'shdc'.indexOf(x[1]));
const names=new Set();for(let i=0;i<60000;i++){const d=[];while(d.length<(i%2?7:5)){const c=Math.random()*52|0;if(!d.includes(c))d.push(c)}names.add(Holdem.best(d).name)}
for(let a=0;a<13;a++){names.add(Holdem.best([a*4,a*4+1,a*4+2,a*4+3]).name);names.add(Holdem.best([a*4]).name);for(let b=0;b<13;b++)if(a!==b)names.add(Holdem.best([a*4,a*4+1,a*4+2,b*4,b*4+1]).name);if(a>=3){const s=[];for(let k=0;k<5;k++)s.push(((a-k+13)%13)*4);names.add(Holdem.best(s).name)}}
for(const l of langs.slice(1)){setLang(l);for(const n of names){const t=trHand(n);A(t&&!/[{}]|undefined/.test(t),n);A(t!==n,`${l}: ${n}`)}}
setLang('fr');A.equal(trHand('Pair of Aces'),"Paire d'as");A.equal(trHand('Straight, Queen high'),'Quinte à la dame');setLang('ca');A.equal(trHand('Full house, Aces over Eights'),'Full de asos i vuits'.replace('de a','d\'a'));setLang('it');A.equal(trHand('Straight, Eight high'),"Scala all'otto");setLang('es');A.equal(trHand('Two pair, Kings and Tens'),'Doble pareja, reyes y dieces');
A.equal(trMessage('No open room called FRIDAY-7. Check the ID, or create it.'),'No hay ninguna sala abierta llamada FRIDAY-7. Revisa el ID o créala.');A.equal(I18N.numbers.format(1500),'1.500');
// messages the engine and server send exist in the table
for(const f of ['src/engine.js','server.js']){const s=fs.readFileSync(__dirname+'/../'+f,'utf8');for(const m of s.matchAll(/(?:\bm: |error: |'info', [^,]+, |act = |\? )'([A-Za-z][^']{3,})'/g)){if(/^(gone|women|men|bad request|over|bet|call|check|fold|raise|allin|watch:|each|none|wait)$/.test(m[1])||/ $|^Bet|^Call|^Side|^Main/.test(m[1]))continue;A(keys.has(m[1]),f+' text without translation: '+m[1])}}
vm.runInThisContext(src('news.js')+';globalThis.NEWS=NEWS');for(const[d,...l]of NEWS){A(/^\d{4}-\d\d-\d\d$/.test(d));for(const t of l){A.equal(t.length,langs.length,t[0]);A(t.every(x=>x.trim()))}}
console.log('languages ok:',TEXTS.length,'texts,',names.size,'hand names');
