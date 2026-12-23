// Plays whole games between bots at human speed and compares how long they last with the planned length.
const fs=require('fs'),vm=require('vm'),A=require('assert');vm.runInThisContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8'));
const N=+process.argv[2]||12,rows=[];let all=[];
for(const [n,chips,sb,total,rebuys] of [[3,1000,5,30,'none'],[5,1000,5,60,'none'],[5,1000,5,60,'unlimited'],[8,1000,5,60,'none'],[6,5000,25,120,'none'],[4,2000,10,90,'none'],[9,10000,25,180,'none'],[2,1000,10,30,'none']]){
 const r=[];for(let g=0;g<N;g++){let T=1e9;const t=new Holdem.Table('L',()=>{},null,()=>T);t.handle('h',{t:'join',name:'h',token:'token-host1'});for(let i=0;i<n;i++)t.handle('h',{t:'bot'});
  t.S.players=t.S.players.filter(p=>p.bot);const h={id:'token-host1'};t.S.cfg=Holdem.cleanCfg({chips,sb,total,rebuys});t.start('h');const t0=T;let turn=-1;
  while(t.S.phase!=='gameover'&&T-t0<total*60000*4){T+=1000;if(t.S.phase==='bet'&&t.S.turnId!==turn){turn=t.S.turnId;t.S.wake=T+3000+Math.random()*9000}t.last=T-1000;t.tick()}
  r.push((T-t0)/60000/total)}
 r.sort((a,b)=>a-b);all.push(...r);rows.push([n+' players',chips+' chips',sb+'/'+sb*2,rebuys==='none'?'no buy-ins':'buy-ins','planned '+total,'typical '+Math.round(r[N>>1]*total),'range '+Math.round(r[Math.floor(N*.1)]*total)+'-'+Math.round(r[Math.ceil(N*.9)-1]*total),'level '+Holdem.minutesPerLevel({chips,sb,total},n).toFixed(1)+' min'])}
console.log(rows.map(r=>r.join(', ')).join('\n'));all.sort((a,b)=>a-b);const m=all[all.length>>1];console.log('middle of all games: '+Math.round(m*100)+'% of the planned time');A(m>.75&&m<1.25,'planned length is off');A(all[Math.floor(all.length*.95)]<1.8,'some games run far too long');
