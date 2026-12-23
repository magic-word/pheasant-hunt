// The hunt itself: the guide's decisions, the dogs' work and where the birds go.
// One phone (the "lead") runs this; the others show what it sends. See net.js.
import { height } from './world.js';

export const PH={walk:0,birdy:1,point:2,flush:3,fetch:4,end:5};
export const COVEYS=10, DOG=['Duke','Belle'], GUIDE='Hank';
const rand=s=>()=>{ s|=0; s=s+0x6D2B79F5|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
const pick=a=>a[Math.floor(Math.random()*a.length)], r2=v=>Math.round(v*100)/100, r3=v=>Math.round(v*1000)/1000;
export const angle=(a,b)=>{ let d=(b-a)%(Math.PI*2); if (d>Math.PI) d-=Math.PI*2; if (d<-Math.PI) d+=Math.PI*2; return d; };

function covey(r,i){ const q=rand(r*977+i*131+5); return {x:(q()-.5)*26, z:-42-i*35.5-q()*7, q}; }
export const newHunt=(r,e)=>({e,r,T:0,ph:0,pt:0,L:3,cx:0,ci:0,g:[.9,1,Math.PI],d:[[-3,-3,Math.PI,0,0],[3,-4,Math.PI,0,0]],b:[],sc:{},n:0,s:'',sp:[0,0]});

// where a bird is at time t (every phone works this out the same way)
export function birdAt(b,t,o={}){
  const dead=b.th>0&&t>b.th, u=Math.max(0,(dead?b.th:t)-b.t0), v=b.v;
  const D=v*(u-1.0*(1-Math.exp(-u/1.0))), sp=v*(1-Math.exp(-u/1.0)), up=8.2*(1-Math.exp(-u/1.7)), vy=8.2/1.7*Math.exp(-u/1.7), c=b.c*D*D*.004, h=b.h+Math.atan(b.c*D*.008);
  o.x=b.x+Math.sin(b.h)*D+Math.cos(b.h)*c; o.z=b.z+Math.cos(b.h)*D-Math.sin(b.h)*c; o.y=height(b.x,b.z)*Math.exp(-D*.08)+height(o.x,o.z)*(1-Math.exp(-D*.08))+.35+up+.25*Math.sin(u*2.3+b.id); o.h=h; o.sp=sp; o.climb=vy; o.dead=dead; o.down=false;
  if (dead){ const s=t-b.th, y0=o.y; let k=s; const gy=height(o.x,o.z)+.12; const T=(vy*.5+Math.sqrt(Math.max(0,vy*vy*.25+19.6*(y0-gy))))/9.8; if (k>=T){ k=T; o.down=true; } const f=sp*.62*k; o.x+=Math.sin(h)*f; o.z+=Math.cos(h)*f; o.y=o.down?height(o.x,o.z)+.14:y0+vy*.5*k-4.9*k*k; o.fall=k; }
  return o;
}
export const pack=w=>({e:w.e,r:w.r,ph:w.ph,pt:r3(w.pt),ci:w.ci,sc:w.sc,n:w.n,s:w.s,T:r3(w.T),L:r2(w.L),cx:r2(w.cx),g:w.g.map(r2),d:w.d.map(a=>a.map(r2)),b:w.b.map(b=>[b.id,r2(b.x),r2(b.z),r3(b.h),r3(b.t0),b.ro,r3(b.th),b.by||'',r2(b.v),r2(b.c),b.st])});
const N=v=>typeof v==='number'&&isFinite(v)&&Math.abs(v)<1e7, arr=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(N);
export function unpack(w){ // other phones' data is checked before use
  try{ if (!w||![w.e,w.r,w.T,w.ph,w.pt,w.L,w.cx,w.ci,w.n].every(N)||!arr(w.g,3)||w.d.length!==2||!w.d.every(a=>arr(a,5))||!Array.isArray(w.b)||w.b.length>12) return null;
    const sc={}; for (const [k,v] of Object.entries(w.sc||{}).slice(0,12)) if (N(v)) sc[String(k).slice(0,40)]=v;
    const b=w.b.map(a=>{ if (![0,1,2,3,4,5,6,8,9,10].every(i=>N(a[i]))) throw 0; return {id:a[0],x:a[1],z:a[2],h:a[3],t0:a[4],ro:a[5],th:a[6],by:String(a[7]).slice(0,40),v:a[8],c:a[9],st:a[10]}; });
    return {e:w.e,r:w.r,T:w.T,ph:w.ph,pt:w.pt,L:w.L,cx:w.cx,ci:w.ci,g:w.g,d:w.d,b,sc,n:w.n,s:String(w.s||'').slice(0,160),sp:[0,0]}; }catch{ return null; } }

const LINES={
  go:['Dogs are out. Nice and easy, walk with me.','Hunt ’em up! Stay in line with me.'],
  on:['On we go. Load up and stay in line.','Alright, let’s push on through.','Good dogs. Hunt ’em up!','More birds up ahead. Keep walking.'],
  birdy:n=>pick([`${n}’s getting birdy. Get ready.`,`Look at ${n}’s tail. There’s a bird in here.`,`${n}’s on scent. Get ready, now.`]),
  point:n=>pick([`${n}’s on point! Walk up slow.`,`Point! ${n}’s got one pinned.`,`Whoa, ${n}. That’s a solid point. Move up.`]),
  flush:['Get ’em up!','Here we go. Flush ’em!','Get in there! Birds!'], rooster:['Rooster! Rooster!','Rooster! Take him!'], hen:['Hen! Hold your fire.','That’s a hen. Let her go.'], mix:['Roosters and hens! Pick your bird!','Rooster’s in there! Watch for the hen!'],
  hit:n=>pick([`Bird down! Good shot, ${n}!`,`${n} folded him! Nice shooting!`,`Got him! Beautiful shot, ${n}!`]), fetch:n=>pick([`${n}, fetch it up!`,`Dead bird, ${n}. Bring it here.`]), got:n=>pick([`Good dog, ${n}!`,`${n}’s got him. Good dog!`]),
  away:['They got away. There’ll be more.','That’s hunting. Next one’s ours.','Shake it off. Plenty more birds.'], hens:['Good discipline. Hens fly free.','Just hens. Good eyes, everybody.']};
export const say=(w,s)=>{ w.s=s; w.n++; };

function run(w,i,tx,tz,max,dt,stop=.35){ const d=w.d[i], dx=tx-d[0], dz=tz-d[1], L=Math.hypot(dx,dz); const want=L<stop?0:Math.min(max,L*2.2+.4); w.sp[i]+=(want-w.sp[i])*Math.min(1,dt*4); if (L>stop){ d[2]+=angle(d[2],Math.atan2(dx,dz))*Math.min(1,dt*6); const m=Math.min(L,w.sp[i]*dt); d[0]+=dx/L*m*.55+Math.sin(d[2])*m*.45; d[1]+=dz/L*m*.55+Math.cos(d[2])*m*.45; } return L; }
const face=(w,i,x,z,dt)=>{ const d=w.d[i]; d[2]+=angle(d[2],Math.atan2(x-d[0],z-d[1]))*Math.min(1,dt*5); };
const to=(w,p)=>{ w.ph=p; w.pt=w.T; };

// one tick of the guide's thinking. players: [{peer,name,x,z}], claims: [{peer,name,id,r,th}]
export function think(w,dt,players,claims){
  w.T+=dt; const t=w.T-w.pt, c=covey(w.r,w.ci), lead=w.ci%2, o=1-lead, D=w.d; let walk=0;
  for (const k of claims){ const b=w.b.find(b=>b.id===k.id); if (!b||k.r!==w.r||b.th>0||!(k.th>b.t0)||k.th>w.T+1.5||k.th<w.T-4) continue; b.th=k.th; b.by=k.peer; if (b.ro){ w.sc[k.peer]=(w.sc[k.peer]||0)+1; say(w,LINES.hit(k.name)); } else say(w,`Whoa, ${k.name}, that was a hen. Roosters only.`); }
  if (w.ph===PH.walk||w.ph===PH.birdy){ walk=w.ph?1.05:1.55;
    if (w.ph===PH.walk){ if (w.n===0&&w.T>.6) say(w,`Welcome, ${players.map(p=>p.name).join(' and ')||'friend'}! I’m ${GUIDE}. That’s ${DOG[0]} and ${DOG[1]}.`); if (w.n===1&&w.T>7) say(w,LINES.go[0]);
      for (const i of [0,1]){ const a=w.T*.52+i*Math.PI; run(w,i,w.cx+Math.sin(a)*13,w.L-11-3.5*Math.sin(w.T*.8+i*2),5.2,dt); D[i][3]=0; }
      if (w.ci<COVEYS&&w.L-c.z<27){ to(w,PH.birdy); say(w,LINES.birdy(DOG[lead])); } if (w.L<-418) finish(w); }
    else { const gx=c.x+(D[lead][0]>c.x?1.6:-1.6), gz=c.z+2.6, near=Math.hypot(D[lead][0]-gx,D[lead][1]-gz)<1;
      if (t<2.6) run(w,lead,c.x+Math.sin(w.T*2.1)*3.4,c.z+5.5+Math.cos(w.T*1.7)*2.2,3,dt); else run(w,lead,gx,gz,1.9,dt,.25); D[lead][3]=1;
      run(w,o,c.x-(gx>c.x?5:-5),c.z+8,4,dt); D[o][3]=0; if (t>3&&near||t>8){ to(w,PH.point); say(w,LINES.point(DOG[lead])); } } }
  else if (w.ph===PH.point){ D[lead][3]=2; w.sp[lead]=0; face(w,lead,c.x,c.z,dt); if (run(w,o,c.x+(D[lead][0]>c.x?-3.6:3.6),c.z+6,3.2,dt)<.6){ D[o][3]=2; face(w,o,c.x,c.z,dt); } else D[o][3]=0;
    walk=w.L-c.z>11.5?1.35:0; if (!walk&&t>3.4){ const set=players.every(p=>Math.hypot(p.x-c.x,p.z-c.z)<34); if (set||t>12){ to(w,PH.flush); say(w,pick(LINES.flush)); const q=c.q, n=Math.min(5,1+Math.floor(q()*2.5)+(q()<.45?1:0)+(players.length>1?1:0)+(players.length>2&&q()<.7?1:0)); w.b=[];
      for (let i=0;i<n;i++) w.b.push({id:w.ci*10+i,x:c.x+(q()-.5)*3,z:c.z+(q()-.5)*3,h:Math.PI+(q()-.5)*1.9,t0:w.T+.75+i*(.45+q()*.55),ro:i===0?(w.ci%5===3?0:1):(q()<.62?1:0),th:0,by:'',v:8+q()*1.8,c:(q()-.5)*1.6,st:0}); w.told=0; } } }
  else if (w.ph===PH.flush){ for (const i of [0,1]) { if (t<1.6) run(w,i,c.x+(i?.8:-.8),c.z-.6,6.5,dt); else run(w,i,c.x+(i?3:-3),c.z-5,2.5,dt); D[i][3]=0; }
    if (!w.told&&t>.95){ w.told=1; const R=w.b.filter(b=>b.ro).length; say(w,pick(R===w.b.length?LINES.rooster:R?LINES.mix:LINES.hen)); }
    const last=Math.max(...w.b.map(b=>b.t0)); const all=w.b.every(b=>b.th>0||!b.ro&&w.T-b.t0>4.5||w.T-b.t0>7.2); if (all&&w.T>last+1.4&&w.b.every(b=>!b.th||birdAt(b,w.T).down)){ to(w,PH.fetch); const k=w.b.filter(b=>b.th).length; if (!k) say(w,pick(w.b.some(b=>b.ro)?LINES.away:LINES.hens)); else w.told=0; } }
  else if (w.ph===PH.fetch){ const left=w.b.filter(b=>b.th&&b.st<3); if (left.length&&!w.told&&t>1.6){ w.told=1; say(w,LINES.fetch(DOG[lead])); }
    for (const i of [lead,o]){ let b=left.find(b=>b.st===i+1); if (b){ D[i][3]=3; if (run(w,i,w.g[0]+(i?.7:-.7),w.g[1]-1,4.6,dt,.5)<.7){ b.st=3; D[i][3]=0; say(w,LINES.got(DOG[i])); } }
      else { D[i][3]=0; const free=left.filter(b=>!b.st), p=free.map(b=>[b,birdAt(b,w.T)]).sort((a,b)=>Math.hypot(a[1].x-D[i][0],a[1].z-D[i][1])-Math.hypot(b[1].x-D[i][0],b[1].z-D[i][1])), g=i===lead?p[0]:p[1]; if (g){ if (run(w,i,g[1].x,g[1].z,7.2,dt,.3)<.75) g[0].st=i+1; } else run(w,i,w.cx+(i?6:-6),w.L-7,3,dt); } }
    if (!left.length&&t>2.2||t>26){ w.b=[]; w.ci++; to(w,PH.walk); if (w.ci>=COVEYS) finish(w); else queueLine(w); } }
  else for (const i of [0,1]) run(w,i,w.g[0]+(i?1.1:-1.1),w.g[1]-1.3,2.5,dt,.5);
  if (w.later&&w.T>w.later){ w.later=0; if (w.ph===PH.walk) say(w,pick(LINES.on)); }
  w.L-=walk*dt; const cx=w.ph===PH.walk?0:c.x*.55; w.cx+=(cx-w.cx)*Math.min(1,dt*.35);
  const gx=w.cx+.7, gz=w.L-3.1, dx=gx-w.g[0], dz=gz-w.g[1], L=Math.hypot(dx,dz); if (L>.05){ const m=Math.min(L,2.1*dt); w.g[0]+=dx/L*m; w.g[1]+=dz/L*m; }
  const look=w.ph===PH.end?0:w.ph===PH.walk?Math.PI:Math.atan2(c.x-w.g[0],c.z-w.g[1]); w.g[2]+=angle(w.g[2],look)*Math.min(1,dt*3);
}
const queueLine=w=>{ w.later=w.T+2.6; };
function finish(w){ to(w,PH.end); const n=Object.values(w.sc).reduce((a,b)=>a+b,0); say(w,n?`That’s the end of the field. ${n} rooster${n>1?'s':''} in the bag. Fine hunting today!`:'That’s the end of the field. Birds won today. Let’s go again!'); }
export function restart(w){ const n=newHunt(w.r+1,w.e); for (const k in n) w[k]=n[k]; w.told=w.later=0; }
