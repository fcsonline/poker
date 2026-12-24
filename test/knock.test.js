// Knock detector with made-up sensor signals: how often it finds two knocks, and how often it is fooled.
const fs=require('fs'),vm=require('vm'),A=require('assert');vm.runInThisContext(fs.readFileSync(__dirname+'/../src/knock.js','utf8')+';globalThis.KnockFinder=KnockFinder;globalThis.KNOCK_LEVELS=KNOCK_LEVELS');
const R=(a,b)=>a+Math.random()*(b-a),G=()=>Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(6.283*Math.random());
// Motion: 60 readings a second, rounded to 0.1 m/s² like some browsers do, seen after removing gravity the same way as the game
function motion(signal,ms,level='normal'){const f=new KnockFinder({min:KNOCK_LEVELS.motion[level],ratio:3,ring:200});let base=null,n=0;const ph=R(0,16);for(let t=ph;t<ms;t+=16.7+G()*.8){const a=[G()*.02,G()*.02,9.81+G()*.03].map((x,i)=>Math.round((x+signal(t,i))*10)/10);base||=a;const d=a.map((x,i)=>x-base[i]);base=base.map((x,i)=>x+Math.max(-.15,Math.min(.15,d[i]*.1)));if(f.feed(t,Math.hypot(...d))==='double')n++}return n}
const bump=(t0,amp,tau=R(12,28),hz=R(18,45))=>(t,i)=>t<t0?0:amp*Math.exp(-(t-t0)/tau)*Math.cos((t-t0)*hz*.00628)*[.3,.25,1][i],sum=(...f)=>(t,i)=>f.reduce((s,g)=>s+g(t,i),0);
const two=amp=>{const t=R(1500,1800),g=R(180,450);return sum(bump(t,amp*R(.75,1.3)),bump(t+g,amp*R(.75,1.3)))},N=400,rate=f=>{let k=0;for(let i=0;i<N;i++)k+=f()===1;return Math.round(k/N*100)},fooled=f=>{let k=0;for(let i=0;i<N;i++)k+=f()>0;return Math.round(k/N*100)};
const out={};for(const amp of[.5,1,2,4])out['two knocks '+amp+' m/s²']=['high','normal','low'].map(l=>l+' '+rate(()=>motion(two(amp),4000,l))+'%').join(', ');
const bad={still:()=>motion(()=>0,60000),'one bump':()=>motion(bump(1500,R(.5,4)),4000),'four bumps':()=>motion(sum(...[0,1,2,3].map(i=>bump(1500+i*260,2))),5000),
 'picked up':()=>{const k=[R(2,5),R(1,4),R(1,3)];return motion((t,i)=>t<1500?0:t<3500?k[i]*Math.sin((t-1500)*.004*(i+1))+G()*.4:k[i],7000)},'put down':()=>motion((t,i)=>(t<2000?[3,2,-2][i]*Math.cos(t*.005)+G()*.3:0)+bump(2000,3)(t,i),5000),'glass put on the table':()=>motion(sum(bump(1500,1.5),bump(1500+R(20,60),.8)),4000)};
for(const[k,f]of Object.entries(bad))out['fooled by '+k]=fooled(f)+'%';
console.log(out);A(rate(()=>motion(two(2),4000))>=85);for(const k of['still','one bump','four bumps','picked up','put down'])A(fooled(bad[k])<=(k==="four bumps"?20:5),k);console.log('knock tests passed');
