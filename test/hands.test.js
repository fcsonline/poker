// Compares the game's hand ranking with a second one written in a different way.
const fs=require('fs'),vm=require('vm'),A=require('assert');vm.runInThisContext(fs.readFileSync(__dirname+'/../src/engine.js','utf8'));
const C=s=>s.split(' ').map(x=>'23456789TJQKA'.indexOf(x[0])*4+'shdc'.indexOf(x[1]));
function five(c){ // rank five cards by counting, ace low handled as a special list
  const r=c.map(x=>x>>2).sort((a,b)=>b-a),n={};r.forEach(x=>n[x]=(n[x]||0)+1);const g=Object.entries(n).map(([k,v])=>[v,+k]).sort((a,b)=>b[0]-a[0]||b[1]-a[1]),shape=g.map(x=>x[0]).join(''),fl=c.every(x=>(x&3)===(c[0]&3)),key=r.join(),wheel=key==='12,3,2,1,0',st=shape==='11111'&&(wheel||r[0]-r[4]===4);
  const cat=st&&fl?8:shape==='41'?7:shape==='32'?6:fl?5:st?4:shape==='311'?3:shape==='221'?2:shape==='2111'?1:0,t=st?[wheel?3:r[0]]:g.map(x=>x[1]);return [cat,t.reduce((s,x)=>s*13+x,0)*13**(5-t.length)+cat*1e8]}
// 1. every one of the 2,598,960 five-card hands: same category, and the same order between hands
const seen=new Map(),count=Array(9).fill(0);let wheels=0;
for(let a=0;a<48;a++)for(let b=a+1;b<49;b++)for(let c=b+1;c<50;c++)for(let d=c+1;d<51;d++)for(let e=d+1;e<52;e++){const h=[a,b,c,d,e],[cat,v]=five(h),x=Holdem.best(h,false).score;count[cat]++;const o=seen.get(v);if(o===undefined)seen.set(v,x);else if(o!==x)A.fail('tie differs '+h);if(a<4&&b<8&&b>3&&c<12&&c>7&&d<16&&d>11&&e>47)wheels++}
A.deepEqual(count,[1302540,1098240,123552,54912,10200,5108,3744,624,40]);A.equal(seen.size,7462);A.equal(wheels,1024);
const order=[...seen].sort((p,q)=>p[0]-q[0]);for(let i=1;i<order.length;i++)A(order[i][1]>order[i-1][1],'order');
// 2. seven cards: the best of the 21 choices, and the five cards shown must be that hand
const best7=h=>{let m=-1,k;for(let i=0;i<7;i++)for(let j=i+1;j<7;j++){const f=five(h.filter((_,n)=>n!==i&&n!==j));if(f[1]>m){m=f[1];k=f}}return k};
for(let i=0;i<150000;i++){const h=i%3?[]:[Math.random()*4|0,4+(Math.random()*4|0),8+(Math.random()*4|0),12+(Math.random()*4|0),48+(Math.random()*4|0)];while(h.length<7){const c=Math.random()*52|0;if(!h.includes(c))h.push(c)}h.sort(()=>Math.random()-.5);const b=Holdem.best(h),t=best7(h);A.equal(b.cat,t[0],h+' '+b.name);A.equal(five(b.cards)[1],t[1],h+' '+b.name)}
// 3. ace-low straights by name
const n=s=>Holdem.best(C(s)).name;A.equal(n('As 2h 3d 4c 5s'),'Straight, Five high');A.equal(n('As 2h 3d 4c 5s 6h Kd'),'Straight, Six high');A.equal(n('As Ah 2h 3d 4c 5s 5d'),'Straight, Five high');A.equal(n('Qs Ks As 2h 3d 4c 9s'),'Ace high');A.equal(n('As 2h 3d 4c 9s 9d Kd'),'Pair of Nines');
console.log('hand ranking ok: all 2,598,960 five-card hands and 150,000 seven-card hands');
