const fs=require('fs'),vm=require('vm'),A=require('assert');
vm.runInThisContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8'));
const {best,Table,cleanCfg,DEFAULTS}=Holdem;
const C=s=>s.split(' ').map(x=>'23456789TJQKA'.indexOf(x[0])*4+'shdc'.indexOf(x[1]));
const nm=s=>best(C(s)).name, sc=s=>best(C(s)).score;
A.equal(nm('As Ks Qs Js Ts 2h 3d'),'Royal flush');
A.equal(nm('As 2s 3s 4s 5s Kh Kd'),'Straight flush, Five high');
A.equal(nm('Ah 2s 3s 4d 5s Kh Kd'),'Straight, Five high');
A.equal(nm('Kh Ks Kd Qs Qd Qh 2c'),'Full house, Kings over Queens');
A.equal(nm('6h 6s 6d 6c Qd Qh 2c'),'Four Sixes');
A.equal(nm('Kh Ks Qd Qs Jd Jh Ac'),'Two pair, Kings and Queens');
A(sc('Kh Ks Qd Qs Jd Jh Ac')>sc('Kh Ks Qd Qs Jd Jh 2c'));
A(sc('2h 3s 4d 5s 6d')>sc('Ah 2s 3d 4s 5d')); A.equal(sc('Ah Ks Qd Js 9d 3c 2c'),sc('Ad Kc Qh Jc 9s 4c 2h'));
A.equal(nm('Qh Ks Ad 2s 3d'),'Ace high');
// independent category frequencies: 7-card straight/flush etc. against known probabilities
{const cnt=Array(9).fill(0),N=200000;for(let i=0;i<N;i++){const d=[];while(d.length<7){const c=Math.random()*52|0;if(!d.includes(c))d.push(c)}cnt[best(d).cat]++}
 const known=[.1741,.4382,.2350,.0483,.0462,.0303,.0260,.00168,.00031];
 known.forEach((k,i)=>A(Math.abs(cnt[i]/N-k)<.004,`cat ${i} ${cnt[i]/N} vs ${k}`));}
// harness with fake clock
let T=1e6;const mk=(chips,cfg={})=>{const seen={};const t=new Table('T',(c,m)=>{if(m.t==='view')seen[c]=JSON.parse(JSON.stringify(m.v))},null,()=>T);
 t.S.cfg=cleanCfg({chips:1000,...cfg},DEFAULTS);chips.forEach((c,i)=>t.handle('c'+i,{t:'join',name:'P'+i,token:'token-000'+i}));t.seen=seen;
 t.go=()=>{t.handle('c0',{t:'start'});t.S.players.forEach((p,i)=>{})};return t};
const run=(t,ms)=>{for(let i=0;i<ms;i+=100){T+=100;t.tick()}};
const until=(t,f,max=60000)=>{for(let i=0;i<max;i+=100){if(f())return;T+=100;t.tick()}throw Error('stuck '+t.S.phase)};
const act=(t,seat,a,to)=>{until(t,()=>t.S.phase==='bet');A.equal(t.S.turn,seat,'turn');t.handle('c'+seat,{t:'act',a,to,turnId:t.S.turnId})};
const rig=(t,stacks,btn,cfg)=>{t.go();t.S.players.forEach((p,i)=>p.chips=stacks[i]);t.S.button=(btn-1+stacks.length)%stacks.length;t.S.sbSeat=t.S.bbSeat=-1;t.S.hand=0;t.newHand();A.equal(t.S.button,btn)};
// heads-up: button is small blind and acts first preflop, last after
{const t=mk([1,1]);rig(t,[1000,1000],0);A.equal(t.S.sbSeat,0);act(t,0,'call');A.equal(t.S.phase,'bet');act(t,1,'check');act(t,1,'check');act(t,0,'check');A.equal(t.S.board.length,3)}
// min raise + short all-in does not reopen
{const t=mk([1,1,1]);rig(t,[1000,150,1000],0); // btn0 sb1 bb2
 act(t,0,'raise',100);act(t,1,'raise',150);A.equal(t.S.bet,150);until(t,()=>t.S.turn===2);A.equal(t.legal(t.at(2)).min,240);act(t,2,'call');
 A.equal(t.S.turn,0);A.equal(t.legal(t.at(0)).raise,false);act(t,0,'raise',400);A.equal(t.S.turn,0);act(t,0,'call');A.notEqual(t.S.phase,'bet')}
// two short all-ins that add up to a full raise do reopen
{const t=mk([1,1,1,1]);rig(t,[1000,160,210,1000],3);// btn3 sb0 bb1 utg2
 t.at(2).chips=1000;t.at(1).chips=160-10;t.at(3).chips=210;act(t,2,'raise',100);act(t,3,'raise',210);A.equal(t.S.minRaise,110)}
// side pots, refund, winners
{const t=mk([1,1,1]);rig(t,[100,300,1000],0);t.at(0).cards=C('As Ah');t.at(1).cards=C('Ks Kh');t.at(2).cards=C('Qs Qh');
 t.S.deck=C('2c 3d 4c 9h 8c Jd 7h 7c');// popped from the end
 act(t,0,'raise',1000);act(t,1,'raise',1000);act(t,2,'raise',1000);A.equal(t.S.turn,2);act(t,2,'call');A.equal(t.S.turn,-1);until(t,()=>t.S.phase==='over');
 A.deepEqual([0,1,2].map(i=>t.at(i).chips),[300,400,700])}
// odd chip goes left of the button
{const t=mk([1,1,1]);rig(t,[500,500,500],0);t.at(0).cards=C('2s 3h');t.at(1).cards=C('2h 3s');t.at(2).cards=C('2d 3c');
 t.S.players.forEach(p=>{p.bet=0;p.total=0});t.at(0).total=5;t.at(1).total=5;t.at(2).total=5;t.at(1).folded=true;t.S.board=C('As Ks Qd Jd 9c');t.S.players.forEach(p=>p.chips=0);t.showdown();
 A.deepEqual([0,1,2].map(i=>t.at(i).chips),[7,0,8])}
// pot limit maximum preflop = 3.5 big blinds
{const t=mk([1,1,1],{betting:'pl'});rig(t,[1000,1000,1000],0);until(t,()=>t.S.turn===0);A.equal(t.legal(t.at(0)).max,35)}
// fixed limit sizes and cap
{const t=mk([1,1,1],{betting:'fl'});rig(t,[1000,1000,1000],0);act(t,0,'raise',500);A.equal(t.S.bet,20);act(t,1,'raise');A.equal(t.S.turn,1);act(t,1,'raise',30);act(t,2,'raise',40);until(t,()=>t.S.turn===0);A.equal(t.legal(t.at(0)).raise,false)}
// big blind gets the option; timer uses bank, then checks; other cards never leak
{const t=mk([1,1,1]);rig(t,[1000,1000,1000],0);act(t,0,'call');act(t,1,'call');A.equal(t.S.turn,2);A(t.legal(t.at(2)).raise);
 for(let v=0;v<3;v++)for(const p of t.seen['c'+v].players)A.equal(!!p.cards,p.seat===v);A(!JSON.stringify(t.seen).includes('token-'));
 run(t,30100);A(t.S.inBank);run(t,29000);A.equal(t.S.turn,2);run(t,2500);A.notEqual(t.S.turn,2);A.equal(t.at(2).bank,0);A(!t.at(2).folded)}
// stale or foreign actions are ignored
{const t=mk([1,1]);rig(t,[1000,1000],0);until(t,()=>t.S.phase==='bet');const id=t.S.turnId;t.handle('c1',{t:'act',a:'fold',turnId:id});t.handle('c0',{t:'act',a:'fold',turnId:id-1});t.handle('c0',{t:'act',a:'raise',to:'x',turnId:id});t.handle('c0',{t:'act',a:'raise',to:NaN,turnId:id});A.equal(t.S.turnId,id);t.handle('c1',{t:'kick',seat:0});A.equal(t.S.players.length,2)}
// voice messages only pass between two people in the voice chat, and never to others
{const got=[];const t=new Table('V',(c,m)=>{if(m.t==='rtc')got.push([c,m])},null,()=>T);for(const c of 'abc')t.handle(c,{t:'join',name:c,token:'token-voice'+c});t.handle('a',{t:'rtc',to:1,d:{x:1}});A.equal(got.length,0);t.handle('a',{t:'voice',on:true,id:'aaa'});t.handle('b',{t:'voice',on:true,id:'bbb'});t.handle('a',{t:'rtc',to:1,d:{x:1}});A.deepEqual(got,[['b',{t:'rtc',from:0,id:'aaa',d:{x:1}}]]);t.handle('a',{t:'rtc',to:2,d:{x:1}});t.handle('a',{t:'rtc',to:1,d:'x'.repeat(20000)});A.equal(got.length,1);A.equal(t.view('token-voicec').players[0].voice.id,'aaa');t.drop('a');A.equal(t.at(0).voice,null)}
// a wheel (A-2-3-4-5) beats three of a kind and loses to a six-high straight in a real showdown; blinds stay marked
{const t=mk([1,1,1]);rig(t,[500,500,500],0);t.at(0).cards=C('As 2h');t.at(1).cards=C('9h 9s');t.at(2).cards=C('6d 2c');t.S.deck=C('Kd 2d 9c 2s 5d Ts 4c 3h 9d Jh');t.S.deck=C('9c Kh Qc Jh 5d 4c 3h Ts');
 act(t,0,'call');act(t,1,'call');act(t,2,'check');const v=t.view('token-0000');A.equal(v.sbSeat,1);A.equal(v.bbSeat,2);for(let i=0;i<3;i++){act(t,1,'check');act(t,2,'check');act(t,0,'check')}until(t,()=>t.S.phase==='over');A.deepEqual(t.S.board,C('3h 4c 5d Qc 9c'));A.equal(t.S.results[0].seat,2);A.equal(t.S.results[0].hand,'Straight, Six high');
 t.at(2).cards=C('Kd Ks');t.S.results=null;t.S.players.forEach(p=>{p.total=10;p.folded=false});t.showdown();A.equal(t.S.results.length,1);A.equal(t.S.results[0].seat,0);A.equal(t.S.results[0].hand,'Straight, Five high')}
// planned length: blinds rise by themselves, buy-ins and new players stop halfway, a pause does not count
{const t=mk([1,1,1],{total:60,rebuys:'unlimited',time:0});t.go();const S=t.S,v=()=>t.view('token-0000');A.equal(S.sb,5);A(Math.abs(v().gameLeft-3600000)<2000);const first=v().levelLeft;A(first>3*60000&&first<15*60000);t.at(1).chips=0;t.at(1).inHand=false;A(t.canRebuy(t.at(1)));t.handle('c0',{t:'pause'});run(t,600000);t.handle('c0',{t:'pause'});A(Math.abs(v().gameLeft-3600000)<3000);A.equal(Math.round(v().levelLeft/1000),Math.round(first/1000));T+=31*60000;t.last=T;A(!t.canRebuy(t.at(1)));t.handle('new',{t:'join',name:'n',token:'token-new00'});A.equal(S.players.length,3);S.players.forEach(p=>p.chips=500);t.newHand();A(S.sb>5);A.equal(cleanCfg({total:0}).total,0);A.equal(cleanCfg({total:9999}).total,720)}
// bot names fit their bodies, with no repeated names or bodies, also when people join or bots are replaced
{const W=['Laia','Núria','Mireia','Berta','Aina','Queralt'],women=[1,3,6,8];for(let g=0;g<400;g++){const t=new Table('B',()=>{},null,()=>T);t.handle('a',{t:'join',name:g%2?'Pau':'Ana',look:g%9,token:'token-hostA'});for(let i=0;i<3+g%6;i++)t.handle('a',{t:'bot',lang:'ca'});if(g%3===0){t.handle('a',{t:'kick',seat:t.S.players.find(p=>p.bot).seat});t.handle('b',{t:'join',name:'Bea',look:g%7,token:'token-guest'});t.handle('a',{t:'bot',lang:'ca'})}
 const P=t.S.players;A.equal(new Set(P.map(p=>p.look)).size,P.length);A.equal(new Set(P.map(p=>p.name)).size,P.length);A.equal(P[0].look,g%9);for(const p of P)if(p.bot)A.equal(W.includes(p.name),women.includes(p.look),p.name+' '+p.look)}}
// the host's language decides the bot names; changing it renames them only before the game
{const t=new Table('N',()=>{},null,()=>T);t.handle('a',{t:'join',name:'Nuria',token:'token-hostA'});t.handle('b',{t:'join',name:'Bea',token:'token-guest'});for(let i=0;i<7;i++)t.handle('a',{t:'bot',lang:'ca'});const names=()=>t.S.players.filter(p=>p.bot).map(p=>p.name).join();A(!names().includes('Núria')&&!names().includes('Bot'));const ca=names();t.handle('b',{t:'botlang',lang:'it'});A.equal(names(),ca);for(const l of ['it','es','fr','en','xx','constructor']){t.handle('a',{t:'botlang',lang:l});const n=names().split(',');A.equal(new Set(n).size,7);A(!n.includes('Bot'));A(!n.includes(''))}
 t.handle('a',{t:'start'});const now=names();t.handle('a',{t:'botlang',lang:'ca'});A.equal(names(),now)}
// statistics: whole games, checked against what the hands paid
for(let g=0;g<25;g++){let now=1e6;const t=new Table('S',()=>{},null,()=>now);t.handle('a',{t:'join',name:'Ana',token:'token-hostA'});t.handle('a',{t:'cfg',cfg:{chips:500,sb:5,pause:1,rebuys:g%2?'unlimited':'none'}});for(let i=0;i<4;i++)t.handle('a',{t:'bot'});t.handle('a',{t:'start'});
 const won={},dealt={},big={};let last=0;for(let i=0;i<4000&&t.S.phase!=='gameover'&&t.S.hand<40;i++){now+=400;const was=t.S.phase;t.tick();const me=t.S.players.find(p=>!p.bot);if(t.S.phase==='bet'&&t.S.turn===me?.seat)t.handle('a',{t:'act',turnId:t.S.turnId,a:['call','call','fold','raise'][i%4],to:60});
  if(t.S.hand!==last&&t.S.phase!=='gameover'){last=t.S.hand;for(const p of t.S.players)if(p.inHand)dealt[p.seat]=(dealt[p.seat]||0)+1}
  if(t.S.phase==='over'&&was!=='over'){for(const s of new Set(t.S.results.map(r=>r.seat))){const a=t.S.results.filter(r=>r.seat===s).reduce((x,r)=>x+r.amt,0);won[s]=(won[s]||0)+1;big[s]=Math.max(big[s]||0,a)}}
  const v=t.view('token-hostA');A.equal(v.players.reduce((x,p)=>x+p.st.up,0)+t.potAll()*(t.S.phase!=='over'),0,'nothing is won or lost overall')}
 for(const p of t.view('token-hostA').players){const s=p.st;A.equal(s.hands,dealt[p.seat]||0);A.equal(s.won,won[p.seat]||0);A.equal(s.big,big[p.seat]||0);A(s.joined<=s.hands&&s.seenWon<=s.seen&&s.seen<=s.hands&&s.seenWon<=s.won)}
 A(!JSON.stringify(t.view('x').players.map(p=>p.st)).includes('paid'));t.handle('a',{t:'start'});if(t.S.hand===1)A(t.S.players.every(p=>p.st.hands===(p.inHand?1:0)))}
// connection health: measured by each guest, judged by the table
{let now=1e6;const got=[],t=new Table('H',(c,m)=>got.push([c,m]),null,()=>now);t.keepHost=true;t.handle('a',{t:'join',name:'Ana',token:'token-hostA'});t.handle('b',{t:'join',name:'Bea',token:'token-guest'});t.handle('a',{t:'bot'});const H=()=>t.view('token-hostA').players.map(p=>p.net);
 A.deepEqual(H(),[0,null,null]);const ping=rtt=>t.handle('b',{t:'ping',n:7,rtt});ping();A.deepEqual(got.at(-1),['b',{t:'pong',n:7}]);A.equal(H()[1],0);for(const[r,k]of[[80,0],[500,1],[1500,2],[60,0]]){ping(r);A.equal(H()[1],k)}for(const x of['x',-5,null,Infinity,{}]){ping(x);A.equal(t.S.players[1].rtt,60)}
 now+=8000;A.equal(H()[1],1);now+=4000;A.equal(H()[1],2);got.length=0;t.tick();A(got.some(([c,m])=>c==='a'&&m.t==='view'&&m.v.players[1].net===2),'the others are told');got.length=0;now+=1500;t.tick();A.equal(got.length,0,'only when it changes');ping(60);A.equal(H()[1],0);t.drop('b');A.equal(H()[1],2)}
// the kicker: the side card that broke a tie, and only when it did
{const K=(a,b,board)=>{const k=Holdem.kicker(best(C(a+' '+board)),best(C(b+' '+board)));return k===null?null:'23456789TJQKA'[k>>2]};
 A.equal(K('As Kh','Ad Qh','Ac 7s 5d 3h 2c'),'K');A.equal(K('As 4h','Ad 3d','Ac Ks Qd Jh 2c'),null,'same five cards');A.equal(K('Ks Kh','Qs Qh','Ac 7s 5d 3h 2c'),null,'higher pair');A.equal(K('As Kh','Ad Kd','Ac 7s 5d 3h 2c'),null);A.equal(K('Ks 9h','Qs 9d','9c 9s 4d 3h 2c'),'K');A.equal(K('As 2h','Ks 3h','Qc Qs 9d 9h 4c'),'A');A.equal(K('As 7h','As 6h','Kc Jd 5s 3h 2c'),'7','ace high for both');A.equal(K('As 7h','Qs 6h','Kc Jd 5s 3h 2c'),null,'ace high beats king high');A.equal(K('As Kh','7s 7h','Ac 7d 5d 3h 2c'),null);
 for(const [c0,c1,want] of [['As Kh','Ad Qh','K'],['As Ah','Ks Kh',null]]){const t=mk([1,1],{showAll:true});rig(t,[500,500],0);t.S.cfg.showAll=true;t.at(0).cards=C(c0);t.at(1).cards=C(c1);t.S.deck=[...C('9d 2c 9h 3h 9s 5d 7s Ac 9c')];act(t,0,'call');act(t,1,'check');for(let i=0;i<3;i++){act(t,1,'check');act(t,0,'check')}until(t,()=>t.S.phase==='over');const r=t.S.results[0];A.equal(r.seat,0);A.equal(r.kick===undefined?null:'23456789TJQKA'[r.kick>>2],want)}}
// the host ends the game: after the current hand, or at once when nobody is playing
{const t=mk([1,1,1]);rig(t,[1000,1000,1000],0);t.handle('c1',{t:'finish'});A(!t.S.last,'only the host');act(t,0,'raise',200);t.handle('c0',{t:'finish'});A.equal(t.S.phase,'bet');act(t,1,'fold');act(t,2,'fold');until(t,()=>t.S.phase==='gameover');A.equal(t.S.champion,0);A.equal(t.S.hand,1);t.handle('c0',{t:'start'});A.equal(t.S.hand,1);A(!t.S.last);
 const u=mk([1,1]);rig(u,[1000,1000],0);act(u,0,'raise',1000);act(u,1,'call');until(u,()=>u.S.phase==='wait'||u.S.phase==='over'&&u.S.players.every(p=>p.chips));if(u.S.phase==='wait'){u.handle('c0',{t:'finish'});A.equal(u.S.phase,'gameover');A.equal(u.at(u.S.champion).chips,2000)}}
// somebody leaves mid-hand, then somebody who was not playing leaves too: the bets stay in the pot
{const t=mk([1,1,1,1]);rig(t,[1000,1000,1000,1000],0);const out=t.at(3);act(t,3,'fold');act(t,0,'raise',300);act(t,1,'call');act(t,2,'call');until(t,()=>t.S.street===1);const pot=t.potAll();A(pot>=900);t.remove(t.at(1));out.inHand=false;t.remove(out);A.equal(t.potAll(),pot);until(t,()=>t.S.phase==='bet');act(t,2,'fold');until(t,()=>t.S.phase==='over');A.equal(t.S.finalPot,pot)}
// the summary of a whole game
{let now=1e6;const got={},t=new Table('R',(c,m)=>{got[c]=m},null,()=>now);t.handle('a',{t:'join',name:'Ana',token:'token-hostA'});t.handle('a',{t:'cfg',cfg:{chips:300,sb:25,pause:3,rebuys:'one'}});for(let i=0;i<4;i++)t.handle('a',{t:'bot'});t.handle('b',{t:'join',name:'Bea',token:'token-guest'});t.handle('a',{t:'start'});let left=0;
 for(let i=0;i<40000&&t.S.phase!=='gameover';i++){now+=500;t.tick();const S=t.S;for(const c of['a','b'])if(t.view(c==='a'?'token-hostA':'token-guest').canRebuy)t.handle(c,{t:'rebuy'});if(S.phase==='bet'&&!t.at(S.turn).bot)t.handle(S.players.find(p=>p.seat===S.turn).id==='token-hostA'?'a':'b',{t:'act',turnId:S.turnId,a:i%3?'call':'raise',to:1e6});if(!left&&S.hand===4){left=1;t.handle('b',{t:'leave'})}}
 A.equal(t.S.phase,'gameover');t.handle('a',{t:'report'});const R=got.a.r,time=R.time;A.equal(got.a.t,'report');A(R.over&&R.hands===t.S.hand&&R.time>0);A.equal(R.players[0].seat,t.S.champion);A.equal(R.players.length,6);A.equal(R.players.filter(p=>p.gone).length,1);A.equal(R.players.at(-1).name,'Bea');A.equal(R.players.reduce((s,p)=>s+p.up,0),0,'what some won, others lost');
 A(R.big.amt>=Math.max(...R.players.map(p=>p.big)));A.equal(R.track[0][0],0);A.equal(R.track.at(-1)[0],R.hands);A(R.track.length<=121);A.equal(new Set(R.players.map(p=>p.id)).size,6);A(R.players.slice(1).filter(p=>!p.gone).every(p=>p.chips===0));A(R.players.reduce((s,p)=>s+p.kos,0)>=4);now+=60000;t.handle('a',{t:'report'});A.equal(got.a.r.time,time,'the clock stops at the end');
 got.z=null;t.handle('z',{t:'report'});A.equal(got.z,null,'only for people in the room');t.handle('a',{t:'start'});t.handle('a',{t:'report'});A.equal(got.a.r.hands,1);A(got.a.r.players.every(p=>!p.gone&&p.buys===0))}
// showing your cards after a hand gives everybody 10 seconds more to look
{const end=shows=>{const t=mk([1,1,1]);rig(t,[1000,1000,1000],0,{});t.S.cfg.pause=6;act(t,0,'raise',100);act(t,1,'fold');act(t,2,'fold');until(t,()=>t.S.phase==='over');const from=T;for(const[c,at]of shows){while(T<from+at){T+=100;t.tick()}t.handle(c,{t:'show'})}while(t.S.phase==='over'){T+=100;t.tick()}return Math.round((T-from)/1000)};
 A.equal(end([]),6);A.equal(end([['c0',1000]]),16);A.equal(end([['c0',1000],['c0',2000],['c0',3000]]),16,'only once each');A.equal(end([['c0',1000],['c1',2000]]),16);A.equal(end([['c0',1000],['c1',12000]]),22,'the last one also gets 10 seconds')}
// choosing another player: only one that nobody else has
{const t=new Table('L',()=>{},null,()=>T);t.handle('a',{t:'join',name:'Ana',look:1,token:'token-hostA'});t.handle('b',{t:'join',name:'Bea',look:3,token:'token-guest'});const L=()=>t.S.players.map(p=>p.look).join();t.handle('a',{t:'look',look:3});A.equal(L(),'1,3');for(const x of[-1,9,1.5,'2',null])t.handle('a',{t:'look',look:x});A.equal(L(),'1,3');t.handle('a',{t:'look',look:5});A.equal(L(),'5,3')}
// pause keeps the clock
{const t=mk([1,1]);rig(t,[1000,1000],0);until(t,()=>t.S.phase==='bet');const l=t.view('token-0000').left;t.handle('c0',{t:'pause'});run(t,99000);t.handle('c0',{t:'pause'});A(Math.abs(t.view('token-0000').left-l)<300)}
// save/restore mid-hand
{const t=mk([1,1]);rig(t,[1000,1000],0);until(t,()=>t.S.phase==='bet');const u=new Table('T',()=>{},JSON.parse(JSON.stringify(t.S)),()=>T);u.handle('z',{t:'join',name:'P0',token:'token-0000'});u.handle('z',{t:'act',a:'call',turnId:u.S.turnId});A.equal(u.S.turn,1)}
// ---------- table rules written in README.md
// all in and then gone (leaving, removed, or the host handing over the table): the cards play on and the chips stay with that player
for(const how of['leave','kick','handOver']){const t=mk([1,1,1],{rebuys:'none'});rig(t,[1000,1000,1000],0);const k=how==='handOver'?0:1;act(t,0,'raise',1000);act(t,1,'call');act(t,2,'fold');t.at(k).cards=C('As Ah');t.at(1-k).cards=C('7s 2h');t.S.deck=C('3c 4d 9h 8c Jd Kh Qs 7c');
 if(how==='leave')t.handle('c1',{t:'leave'});else if(how==='kick')t.handle('c0',{t:'kick',seat:1});else t.handOver(t.at(1));A(!t.at(k).folded);until(t,()=>t.S.phase==='over');A.equal(t.S.board.length,5);A.equal(t.at(k).chips,2010);until(t,()=>t.S.phase!=='over');A.equal(t.S.left['token-000'+k].chips,2010)}
// the only one at the table wins the hand, also when they leave before it is their turn
{const t=mk([1,1,1]);rig(t,[1000,1000,1000],0);for(const c of['c1','c2'])t.handle(c,{t:'sit',v:true});act(t,0,'fold');act(t,1,'fold');until(t,()=>t.S.phase==='deal');A.equal(t.live().length,1);t.handle('c0',{t:'leave'});until(t,()=>t.S.phase==='over');A.equal(t.S.results[0].seat,0);A.equal(t.S.players.reduce((s,p)=>s+p.chips,0),3000)}
// the only one at the table never has to wait for the big blind to be dealt in
for(const k of['wait','fresh'])for(let seat=0;seat<4;seat++){const t=mk([1,1,1,1]);rig(t,[1000,1000,1000,1000],0);t.S.players.forEach(p=>{p.sit=p.seat!==seat;p[k]=!p.sit});t.S.players.forEach(p=>{p.chips+=p.total;p.total=0});t.newHand();A.deepEqual(t.live().map(p=>p.seat),[seat])}
// but with a decision left, leaving is folding
{const t=mk([1,1,1]);rig(t,[1000,1000,1000],0);act(t,0,'raise',100);act(t,1,'call');t.handle('c1',{t:'leave'});A(t.at(1).folded)}
// somebody who left all in and won everything is the winner of the game
{const t=mk([1,1],{rebuys:'none'});rig(t,[1000,1000],0);act(t,0,'raise',1000);act(t,1,'call');t.at(1).cards=C('As Ah');t.at(0).cards=C('7s 2h');t.S.deck=C('3c 4d 9h 8c Jd Kh Qs 7c');t.handle('c1',{t:'leave'});until(t,()=>t.S.phase==='gameover');A.equal(t.S.champion,1);A.equal(t.report().players[0].name,'P1');t.handle('c0',{t:'start'});A.equal(t.S.phase,'gameover','one player is not enough')}
// dead button: the big blind moves one player at a time, also when others drop out, join, sit out or come back
{const t=mk([1,1,1,1],{rebuys:'none'});rig(t,[1000,1000,1000,1000],0);const pos=()=>[t.S.button,t.S.sbSeat,t.S.bbSeat],next=()=>{const h=t.S.hand;while(t.S.phase==='bet'||t.S.phase==='deal'){until(t,()=>t.S.phase!=='deal');if(t.S.phase==='bet')t.act(t.at(t.S.turn),'fold')}until(t,()=>t.S.hand>h)};A.deepEqual(pos(),[0,1,2]);
 t.handle('c2',{t:'leave'});next();A.deepEqual(pos(),[1,2,3]);A.equal(t.view('token-0000').sbSeat,-1,'no small blind');A.equal(t.S.log.findLast(l=>l.k==='hand').blinds.length,1);A.equal(t.potAll(),10);next();A.deepEqual(pos(),[2,3,0]);A.equal(t.at(2),undefined,'the button is at an empty seat');until(t,()=>t.S.phase==='bet');A.equal(t.S.turn,1);next();A.deepEqual(pos(),[3,0,1]);
 t.handle('c0',{t:'leave'});next();A.deepEqual(pos(),[1,1,3],'two players: nobody is the big blind twice');next();A.deepEqual(pos(),[3,3,1])}
// from three players to two, whoever drops out
for(let out=0;out<3;out++){const t=mk([1,1,1],{rebuys:'none'});rig(t,[1000,1000,1000],0);const was=t.S.bbSeat;t.handle('c'+out,{t:'leave'});until(t,()=>t.S.phase==='bet'||t.S.hand===2);while(t.S.hand===1){until(t,()=>t.S.phase==='bet'||t.S.hand===2);if(t.S.phase==='bet'&&t.S.hand===1)t.act(t.at(t.S.turn),'fold')}A.notEqual(t.S.bbSeat,was);A.equal(t.S.sbSeat,t.S.button)}
// sitting out costs the blinds; so does leaving and coming back
{const t=mk([1,1,1,1],{rebuys:'none'});rig(t,[1000,1000,1000,1000],0);let hands=0,paid=0;t.handle('c3',{t:'sit',v:true});while(hands<20){until(t,()=>t.S.phase==='bet');hands++;const p=t.at(3);if(hands>1)A(p.inHand&&p.folded);if(t.S.bbSeat===3){paid++;A.equal(p.total,10)}const h=t.S.hand;while(t.S.hand===h){if(t.S.phase==='bet')t.act(t.at(t.S.turn),'fold');T+=100;t.tick()}}A.equal(paid,5);
 t.handle('c3',{t:'leave'});until(t,()=>{if(t.S.phase==='bet')t.act(t.at(t.S.turn),'fold');return !t.at(3)},1e5);t.handle('c3',{t:'join',name:'P3',token:'token-0003'});A(t.at(3).chips<1000);for(let i=0;i<9;i++){const h=t.S.hand;until(t,()=>{if(t.S.phase==='bet')t.act(t.at(t.S.turn),'fold');return t.S.hand>h},1e5);if(t.at(3).inHand)break}A(t.at(3).inHand);A.equal(t.S.bbSeat,3,'starts again by paying the big blind')}
// a game without buy-ins ends although the last rival is away; with nobody connected no blinds are taken
for(const how of['drop','sit']){const t=mk([1,1],{rebuys:'none',time:0});rig(t,[1000,1000],0);how==='drop'?t.drop('c1'):t.handle('c1',{t:'sit',v:true});act(t,0,'fold');until(t,()=>t.S.phase==='gameover',36e5);A.equal(t.S.champion,0);A.equal(t.at(0).chips,2000)}
{const t=mk([1,1,1]);rig(t,[1000,1000,1000],0);for(const c of['c0','c1','c2'])t.drop(c);until(t,()=>t.S.phase==='wait',3e5);const h=t.S.hand;run(t,60000);A.equal(t.S.hand,h)}
// fixed limit: short all-ins complete the bet or count as a raise, and the cap stays when somebody folds
for(const[all,to,again]of[[13,20,false],[15,30,true],[17,30,true]]){const t=mk([1,1,1,1,1],{betting:'fl'});rig(t,[1000,1000,1000,1000,all],0);act(t,3,'call');act(t,4,'raise',999);A.equal(t.S.bet,all);until(t,()=>t.S.turn===0);A.equal(t.legal(t.at(0)).min,to);act(t,0,'call');act(t,1,'call');act(t,2,'call');A.equal(t.S.turn,3);A.equal(t.legal(t.at(3)).raise,again)}
{const t=mk([1,1,1],{betting:'fl'});rig(t,[1000,1000,1000],0);act(t,0,'raise',20);act(t,1,'raise',30);act(t,2,'raise',40);act(t,0,'fold');A(!t.legal(t.at(1)).raise);const u=mk([1,1],{betting:'fl'});rig(u,[1000,1000],0);for(let i=0;i<6;i++)act(u,i%2,'raise',1);A.equal(u.S.bet,70,'no cap with two players')}
// the amount to call is what somebody can match
{const t=mk([1,1],{sb:50});rig(t,[1000,60],0);act(t,0,'call');A.equal(t.S.log.at(-1).m,'Call 10');A.equal(t.at(0).total,60)}
// a knockout is for the winner of the last pot that player was in
{const t=mk([1,1,1]);rig(t,[400,500,500],0);t.at(0).cards=C('As Ah');t.at(1).cards=C('Ks Kh');t.at(2).cards=C('Qs Qh');t.S.deck=C('2c 3d 4c 9h 8c Jd 7h 7c');act(t,0,'raise',400);act(t,1,'raise',500);act(t,2,'call');until(t,()=>t.S.phase==='over');A.deepEqual(t.S.players.map(p=>p.st.kos),[0,1,0])}
// chaos: random legal/illegal actions, leavers, dropouts, every betting mode; chips must balance on every tick
let hands=0;for(let g=0;g<400;g++){
 const n=2+g%8,cfg={betting:['nl','pl','fl'][g%3],ante:['none','each','bb'][(g/3|0)%3],rebuys:'none',levelMin:g%4?0:1,showAll:g%2===0,sb:[1,5,25][g%3],time:g%5?30:0};
 const t=mk(Array(n).fill(1),cfg);t.out=()=>{};/* the views are made, but nobody keeps them */t.go();t.S.players.forEach(p=>p.chips=20+Math.random()*1500|0);let total=t.S.players.reduce((s,p)=>s+p.chips,0)+t.potAll();let prevHand=0;
 // chips were overwritten after blinds, so recount from here
 for(let k=0;k<2500&&t.S.phase!=='gameover';k++){T+=700;const S=t.S;
  if(S.phase==='bet'&&Math.random()<.95){const p=t.at(S.turn),L=t.legal(p),r=Math.random();A(p.chips>0&&!p.folded);if(L.raise)A(L.max>=L.min&&L.max<=p.chips+p.bet&&L.max>S.bet);
   const c='c'+p.id.slice(-1);t.handle(c,{t:'act',turnId:S.turnId,a:r<.15?'fold':r<.6?(L.check?'check':'call'):'raise',to:r<.7?L.max:L.min+Math.random()*(L.max-L.min)})}
  if(Math.random()<.004){const c='c'+(Math.random()*n|0);t.drop(c)} if(Math.random()<.004){const i=Math.random()*n|0;t.handle('c'+i,{t:'join',name:'x',token:'token-000'+i})}
  const lv=t.S.players.filter(p=>!p.gone);if(Math.random()<.001&&lv.length>2){const p=lv[lv.length-1];if(p.id!==t.S.host){t.remove(p)}}
  t.tick();
  const sum=t.S.players.reduce((s,p)=>s+p.chips,0)+t.potAll()+Object.values(t.S.left).reduce((s,p)=>s+p.chips,0);
  A.equal(sum,total,`game ${g} step ${k} ${t.S.phase}`);A(t.S.players.every(p=>p.chips>=0&&Number.isInteger(p.chips)));
 } hands+=t.S.hand;}
// bots play a table to the end
{const t=mk([1]);for(let i=0;i<5;i++)t.handle('c0',{t:'bot'});t.S.cfg.rebuys='none';t.go();t.handle('c0',{t:'sit',v:true});let k=0;while(t.S.phase!=='gameover'&&k++<200000&&t.S.players.filter(p=>p.bot&&p.chips>0).length>1){T+=500;t.tick()}
 A(t.S.hand>5);console.log('bots played',t.S.hand,'hands')}
console.log('all engine tests passed,',hands,'random hands');
