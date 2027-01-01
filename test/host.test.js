/* Moving the table to another browser, and the odds shown when everybody is all in. */
const fs=require('fs'),vm=require('vm'),A=require('assert'),crypto=require('crypto');
vm.runInThisContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8'));
const {Table,odds,sha,hide,cleanCfg,DEFAULTS}=Holdem,C=s=>s.split(' ').map(x=>'23456789TJQKA'.indexOf(x[0])*4+'shdc'.indexOf(x[1]));
for(const t of['','abc','ñandú','x'.repeat(200),'a'.repeat(55),'a'.repeat(56),'a'.repeat(64)])A.equal(sha(t),crypto.createHash('sha256').update(t).digest('hex'));
// known chances
const near=(a,b,e=4)=>a.forEach((x,i)=>A(Math.abs(x-b[i])<=e,a+' vs '+b));
near(odds([C('As Ah'),C('Ks Kh')],[]),[82,18]);near(odds([C('As Ks'),C('Qh Qd')],[]),[46,54]);
A.deepEqual(odds([C('As Ah'),C('Ks Kh')],C('2c 7d 9h 4s')),[95,5]);A.deepEqual(odds([C('As Kd'),C('Ah Kc')],C('2c 7d 9h Js')),[50,50]);A.deepEqual(odds([C('As Ah'),C('2s 3h')],C('Ac Ad 9h 4s')),[100,0]);
near(odds([C('As Ks'),C('7h 7d')],C('7s 2s 9h')),[25,75],2);
let T=1e6;const out={};const mk=(saved)=>new Table('T',(c,m)=>{(out[c]||=[]).push(JSON.parse(JSON.stringify(m)))},saved,()=>T);
const tok=i=>'secret-token-'+i,join=(t,i,cid='c'+i)=>t.handle(cid,{t:'join',name:'P'+i,token:tok(i),pc:i===2}),run=(t,ms)=>{for(let i=0;i<ms;i+=100){T+=100;t.tick()}},until=(t,f)=>{for(let i=0;i<90000;i+=100){if(f())return;T+=100;t.tick()}throw Error('stuck '+t.S.phase)};
const step=t=>{const p=t.at(t.S.turn),L=t.legal(p),r=Math.random();t.act(p,r<.12&&L.raise?'raise':L.check?'check':r<.75?'call':'fold',L.min)},chips=t=>t.S.players.reduce((s,p)=>s+p.chips+p.total,0)+t.S.dead+Object.values(t.S.left).reduce((s,p)=>s+p.chips,0);
// at any moment of many games: the copy has no secrets and every chip is back, and another browser can go on with it
for(let g=0;g<120;g++){const t=mk();for(let i=0;i<4;i++)join(t,i);t.handle('c0',{t:'cfg',cfg:{chips:300,ante:['none','each','bb'][g%3],total:g%2?60:0}});t.handle('c0',{t:'start'});const stop=Math.random()*60;
 for(let k=0;k<stop&&t.S.phase!=='gameover';k++){until(t,()=>['bet','over','gameover'].includes(t.S.phase));if(t.S.phase==='bet')step(t);else run(t,900);}
 const b=JSON.parse(JSON.stringify(t.backup())),all=t.S.players.reduce((s,p)=>s+p.chips+p.total,0)+t.S.dead,txt=JSON.stringify(b);
 A(!txt.includes('secret-token'));A.equal(b.S.deck.length,0);A(b.S.players.every(p=>!p.cards.length&&!p.best));A.equal(b.S.players.reduce((s,p)=>s+p.chips,0),all,'chips '+t.S.phase);A.deepEqual(b.next,[hide(tok(2)),hide(tok(1)),hide(tok(3))]);A(b.S.players.every(p=>p.st.hands>=0&&p.st.joined>=0&&p.st.allin>=0));
 T+=16000;const copy=JSON.parse(JSON.stringify(b.S)),n=mk(b.S);n.keepHost=true;n.S.host=b.next[0];n.adopt({shift:16000,seats:[1,2,3]});join(n,2,'me');A.equal(n.S.host,tok(2));A.equal(n.S.players.length,4,'same seat again');A.equal(n.at(2).name,'P2');
 if(b.S.phase==='wait'){const h=n.S.hand;run(n,3000);A.equal(n.S.phase,'wait','waits for the others');join(n,1);join(n,3);run(n,2500);if(n.S.phase!=='gameover'&&n.S.phase!=='wait'){A.equal(n.S.hand,h+1);A(n.at(0).inHand&&n.at(0).folded,'the old host pays the blinds, without playing');A.equal(chips(n),all)}
  T+=1000;join(n,0);A.equal(n.S.players.filter(p=>p.name==='P0').length,1,'the old host finds the same seat');A.equal(n.S.host,tok(2))}
 // somebody who knows the copy can't sit in another player's place with it
 const x=mk(copy);A(/^#[0-9a-f]{64}$/.test(copy.players[1].id));x.handle('z',{t:'join',name:'Thief',token:copy.players[1].id});A(!x.S.players.some(p=>p.name==='Thief'))}
// the host leaves on purpose in the middle of a hand: cards, bets and turn go along
for(let g=0;g<60;g++){const t=mk();for(let i=0;i<4;i++)join(t,i);t.handle('c0',{t:'start'});until(t,()=>t.S.phase==='bet');for(let k=0;k<g%9&&t.S.phase==='bet';k++){step(t);until(t,()=>['bet','over'].includes(t.S.phase))}
 const total=chips(t),mine=[...t.at(1).cards],S=JSON.parse(JSON.stringify(t.handOver(t.at(1))));A.equal(S.host,tok(1));T+=3000;const n=mk(S);n.keepHost=true;n.adopt({shift:3000,seats:[1,2,3]});const left=n.S.deadline-T;join(n,1,'me');run(n,2000);if(n.S.phase==='bet'){A.equal(n.S.deadline-T,left,'the clock waits')}join(n,2);join(n,3);if(n.S.players.some(p=>p.seat===1&&p.inHand))A.deepEqual(n.at(1).cards,mine);A.equal(chips(n),total);
 for(let k=0;k<200&&n.S.hand<4&&n.S.phase!=='gameover';k++){until(n,()=>['bet','over','gameover'].includes(n.S.phase));if(n.S.phase==='bet')step(n);else run(n,1000)}A.equal(chips(n),total);A.equal(n.S.players.find(p=>p.seat===0),undefined)}
// watching: no seat, no secrets, no say in the game, and a seat when they want one
{const t=mk();for(let i=0;i<3;i++)join(t,i);t.handle('w',{t:'join',name:'Eye',token:'watch-token-1',watch:true});A.equal(t.S.players.length,3);t.handle('c0',{t:'start'});until(t,()=>t.S.phase==='bet');
 const last=()=>out.w.filter(m=>m.t==='view').at(-1).v;t.push();A.equal(last().you,-1);A(last().players.every(p=>p.cards===null));A(!JSON.stringify(out.w).includes('secret-token'));A.equal(last().legal,null);A.deepEqual(last().watching.map(g=>g.name),['Eye']);
 const was=JSON.stringify([t.S.turn,t.S.paused,t.S.phase,t.S.players.length]);for(const m of[{t:'act',a:'fold',turnId:t.S.turnId},{t:'pause'},{t:'bot'},{t:'finish'},{t:'kick',seat:0},{t:'cfg',cfg:{chips:50}},{t:'rebuy'},{t:'kick',guest:1}])t.handle('w',m);A.equal(JSON.stringify([t.S.turn,t.S.paused,t.S.phase,t.S.players.length]),was);
 t.handle('w',{t:'chat',m:'hi'});A.deepEqual([t.S.log.at(-1).name,t.S.log.at(-1).m,t.S.log.at(-1).seat],['Eye','hi',-1]);A(!JSON.stringify(t.backup()).includes('watch-token'));
 A(last().canSit);t.handle('w',{t:'join',name:'Eye',token:'watch-token-1'});A.equal(t.S.players.length,4);A.equal(last().you,3);A.equal(last().watching.length,0);
 t.handle('x',{t:'join',name:'Bad',token:'watch-token-2',watch:true});t.handle('c0',{t:'kick',guest:t.guests.get('x').n});A.equal(t.guests.size,0);A(out.x.at(-1).fatal);t.handle('x',{t:'join',name:'Bad',token:'watch-token-2',watch:true});A.equal(t.guests.size,0);
 for(let i=0;i<14;i++)t.handle('g'+i,{t:'join',name:'G'+i,token:'guest-token-'+i,watch:true});A.equal(t.guests.size,12);t.drop('g0');A.equal(t.guests.size,11)}
// a TV screen runs the table: no seat, no cards, and the first player gets the host's buttons
{const t=mk(),tv='tv-token-000001',V=c=>out[c].filter(m=>m.t==='view').at(-1).v;t.keepHost=true;t.handle('me',{t:'join',token:tv,as:'new'});A.equal(V('me').role,'new');A(V('me').isHost);A.equal(V('me').watching.length,0);
 t.handle('me',{t:'join',token:tv,as:'tv'});A.equal(V('me').role,'tv');A(V('me').isHost&&V('me').tv&&V('me').tvHost);run(t,40000);A.equal(t.S.host,'watch:'+tv);
 t.handle('c1',{t:'join',token:'door-token-1',as:'new'});A(!V('c1').isHost);join(t,1);join(t,2);A.equal(t.S.host,'watch:'+tv);A.equal(t.guests.size,1);t.push();A(V('c1').isHost);A(!V('c2').isHost);
 t.handle('c2',{t:'start'});A.equal(t.S.phase,'lobby');t.handle('c1',{t:'start'});until(t,()=>t.S.phase==='bet');A(V('me').players.every(p=>!p.cards));A.equal(V('me').legal,null);
 t.handle('c2',{t:'pause'});A(!t.S.paused);t.handle('c1',{t:'pause'});A(t.S.paused);t.handle('me',{t:'pause'});A(!t.S.paused);t.handle('c1',{t:'kick',guest:1});A.equal(t.guests.size,1);
 t.drop('c1');A(t.view(tok(2)).isHost,'the next phone takes over the buttons');join(t,1);A(t.view(tok(1)).isHost);
 // the page on the TV reloads: same token, still the host; then it goes for good and a player continues
 t.drop('me');run(t,30000);A.equal(t.S.host,'watch:'+tv);t.handle('me',{t:'join',token:tv,as:'tv'});A(V('me').isHost);
 const b=JSON.parse(JSON.stringify(t.backup()));A(!JSON.stringify(b).includes(tv));A.deepEqual(b.next.length,2);b.S.host=b.next[0];const n=mk(b.S);n.keepHost=true;n.adopt({shift:0,seats:[0,1]});join(n,b.next[0]===hide(tok(1))?1:2,'me');A(n.view(n.S.host).isHost);A(!n.view(n.S.host).tvHost);
 // the same screen without the page running the table (server.js): it may be away for 20 seconds
 t.keepHost=false;t.drop('me');run(t,15000);A.equal(t.S.host,'watch:'+tv);run(t,8000);A.equal(t.S.host,tok(1));
 // the person who opened the room picks a seat, or changes their mind after a reload
 const q=mk();q.handle('me',{t:'join',token:'door-token-2',as:'new'});join(q,3,'c3');A(!q.view(tok(3)).isHost);q.handle('me',{t:'join',token:tok(0),name:'P0'});A.equal(q.S.host,tok(0));q.drop('me');q.handle('me',{t:'join',token:'door-token-3',as:'new'});A.equal(q.S.host,tok(0));q.handle('me',{t:'join',token:'door-token-3',as:'watch',name:'P0'});A.equal(q.S.host,'watch:door-token-3')}
// everybody all in: the same odds for all, only while cards are still to come
{const t=mk();for(let i=0;i<3;i++)join(t,i);t.handle('c0',{t:'start'});until(t,()=>t.S.phase==='bet');A.equal(t.view(tok(0)).odds,null);while(t.S.phase==='bet'){const p=t.at(t.S.turn),L=t.legal(p);t.act(p,L.raise?'raise':'call',1e9);if(t.S.phase!=='bet')break}
 const v=t.view(tok(0));A(v.run);A.equal(Object.keys(v.odds).length,3);A.deepEqual(v.odds,t.view(tok(1)).odds);let seen=new Set();until(t,()=>{seen.add(t.S.board.length+':'+!!t.view(tok(0)).odds);return t.S.phase==='over'});A.deepEqual([...seen],['0:true','3:true','4:true','5:false']);}
{const a=Date.now();for(let i=0;i<10;i++)odds([C('As Ah'),C('Ks Kh'),C('Qs Qh'),C('Js Jh')],[]);console.log('host tests passed; odds of four hands take',(Date.now()-a)/10,'ms')}
