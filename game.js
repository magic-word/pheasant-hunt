// Drawing, controls and the on-screen display. The hunt's rules are in hunt.js.
import * as THREE from 'three';
import { World, height } from './world.js';
import { Hunter, Dog, Pheasant } from './models.js';
import { PH, DOG, COVEYS, newHunt, think, restart, pack, unpack, birdAt, angle } from './hunt.js';
import { Net } from './net.js';
import * as A from './audio.js';
import { Voice } from './voice.js';

const $=i=>document.getElementById(i), clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), ease=(r,dt)=>1-Math.exp(-r*dt), TAU=Math.PI*2;
const save=(k,v)=>{ try{ localStorage.setItem('pheasant.'+k,v); }catch{} }, load=(k,d)=>{ try{ return localStorage.getItem('pheasant.'+k)??d; }catch{ return d; } };
const SITE=window.HUNT; // set only in the website version, where phones connect directly
const COLOR=['#ff7a1f','#ffd23f','#7cc4ff'];

/* ---------- scene ---------- */
const view=$('view'); let renderer;
try{ renderer=new THREE.WebGLRenderer({canvas:view,antialias:true,powerPreference:'high-performance'}); }catch{ $('loadtext').textContent='This phone’s browser can’t show 3D right now. Try closing other apps or opening the link in Safari or Chrome.'; throw new Error('no webgl'); }
renderer.toneMapping=THREE.AgXToneMapping; renderer.toneMappingExposure=1.3; renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(), cam=new THREE.PerspectiveCamera(50,1,.12,1500);
const STEPS=[[1.75,1],[1.4,.85],[1.15,.7],[.95,.5],[.75,.35]]; let q=0, slow=0, fast=0;
function size(){ const w=innerWidth,h=innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio||1,STEPS[q][0])); renderer.setSize(w,h,false); cam.aspect=w/h; }
addEventListener('resize',size);

const pause=()=>new Promise(r=>setTimeout(r,20)); let world, hunters=[], dogs=[], roosters=[], hens=[];
const net=new Net(), voice=new Voice(net); net.connect();
async function build(){
  const say=async(t,p)=>{ $('loadtext').textContent=t; $('bar').style.width=p+'%'; await pause(); };
  size(); await say('Growing the grass…',12); world=new World(scene,renderer);
  for (let i=0;i<4;i++){ await say(i<3?'Loading up the hunters…':'Waking up the guide…',25+i*13); const h=new Hunter(i); h.look=i*2; h.root.visible=false; scene.add(h.root); hunters.push(h); }
  for (let i=0;i<2;i++){ await say(`Letting ${DOG[i]} out of the truck…`,76+i*9); const d=new Dog(i); d.vis={x:0,z:0,h:0,sp:0}; scene.add(d.root); dogs.push(d); }
  await say('Hiding the birds…',95); for (let i=0;i<5;i++){ for (const [a,r] of [[roosters,true],[hens,false]]){ const b=new Pheasant(r); b.root.visible=false; scene.add(b.root); a.push(b); } }
  renderer.compile(scene,cam); $('loading').hidden=true; $('start').hidden=false; document.body.classList.add('ready'); requestAnimationFrame(loop);
}

/* ---------- small effects ---------- */
const dot=(()=>{ const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.4,'rgba(255,255,255,.45)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=g; x.fillRect(0,0,64,64); return new THREE.CanvasTexture(c); })();
const puffs=Array.from({length:26},()=>{ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:dot,transparent:true,depthWrite:false,opacity:0})); s.visible=false; s.v=new THREE.Vector3(); s.life=0; scene.add(s); return s; }); let pi=0;
function puff(p,v,col,size,life,op,grow,add){ const s=puffs[pi++%puffs.length]; s.position.copy(p); s.v.copy(v); s.material.color.set(col); s.material.blending=add?THREE.AdditiveBlending:THREE.NormalBlending; s.scale.setScalar(size); s.max=s.life=life; s.op=op; s.grow=grow; s.visible=true; }
const FN=110, feathers=new THREE.InstancedMesh(new THREE.PlaneGeometry(.035,.1),new THREE.MeshLambertMaterial({side:THREE.DoubleSide}),FN), fp=Array.from({length:FN},()=>({t:9,p:new THREE.Vector3(),v:new THREE.Vector3(),r:0})); feathers.frustumCulled=false; scene.add(feathers); let fi=0; const o3=new THREE.Object3D(), fc=new THREE.Color();
for (let i=0;i<FN;i++) feathers.setColorAt(i,fc.set(['#a4562a','#d3a868','#4b2d1a','#e9dcc4'][i%4]));
function burst(p,n){ for (let i=0;i<n;i++){ const f=fp[fi++%FN]; f.t=0; f.p.copy(p); f.v.set((Math.random()-.5)*5,Math.random()*3,(Math.random()-.5)*5); f.r=Math.random()*6; } }
function effects(dt){
  for (const s of puffs) if (s.visible){ s.life-=dt; if (s.life<=0){ s.visible=false; continue; } const k=s.life/s.max; s.position.addScaledVector(s.v,dt); s.v.multiplyScalar(1-dt*2); s.scale.addScalar(s.grow*dt); s.material.opacity=s.op*k; }
  fp.forEach((f,i)=>{ f.t+=dt; if (f.t<3.2){ f.v.multiplyScalar(Math.exp(-dt*2.6)); f.v.y-=dt*1.6; f.p.addScaledVector(f.v,dt); f.p.x+=Math.sin(f.t*5+f.r)*dt*.3; o3.position.copy(f.p); o3.rotation.set(f.r+f.t*3,f.r*2+f.t*2,f.t*4); o3.scale.setScalar(Math.min(1,(3.2-f.t)*2)); } else { o3.scale.setScalar(0); o3.position.set(0,-50,0); } o3.updateMatrix(); feathers.setMatrixAt(i,o3.matrix); }); feathers.instanceMatrix.needsUpdate=true;
}

/* ---------- state ---------- */
let W=newHunt(1,0), playing=false, easy=load('help','easy')==='easy', name=load('name','');
const me={x:-4.4,z:4,yaw:Math.PI,body:Math.PI,pitch:-.05,sp:0,aim:0,shells:2,reload:0,shots:0,s:0,idle:9,stick:9,again:0,hot:-9}, claims=new Map(), remote=new Map(), SLOT=[-4.4,6,-11.5];
let clock=0,lastPkt=null,sayN=-1,sayT=-99,localSay=null,tipT=-99,air=[],zoom=0,wasEnd=false,stepPh=0,seenDrag=load('drag','')==='1',seenFire=load('fired','')==='1',bellT=0,round=1;
const tmp=new THREE.Vector3(), tmp2=new THREE.Vector3(), dir=new THREE.Vector3(), eye=new THREE.Vector3();
const aimDir=(o=dir)=>o.set(Math.sin(me.yaw)*Math.cos(me.pitch),Math.sin(me.pitch),Math.cos(me.yaw)*Math.cos(me.pitch));
const T0=()=>W.T;

/* ---------- controls ---------- */
const ptr=new Map(), keys={}, stick={x:0,y:0};
const look=(dx,dy)=>{ const k=(zoom>.5?.0031:.0045)*(cam.aspect<1?1.15:1); me.yaw-=dx*k; me.pitch=clamp(me.pitch-dy*k,-.5,1.1); me.idle=0; if (!seenDrag&&Math.abs(dx)>3){ seenDrag=true; save('drag','1'); } };
const down=(e,kind)=>{ if (!playing) return; e.preventDefault(); A.wake(); ptr.set(e.pointerId,{kind,x:e.clientX,y:e.clientY}); try{ e.currentTarget.setPointerCapture(e.pointerId); }catch{} };
view.addEventListener('pointerdown',e=>{ down(e,'look'); if (e.pointerType==='mouse'&&ptr.size) ptr.get(e.pointerId).t=performance.now(); });
$('fire').addEventListener('pointerdown',e=>{ down(e,'fire'); fire(); $('fire').classList.add('on'); });
const base=$('stick'); base.addEventListener('pointerdown',e=>{ down(e,'stick'); moveStick(e); });
function moveStick(e){ const r=base.getBoundingClientRect(), R=r.width/2; let x=(e.clientX-r.left-R)/R*1.3, y=(e.clientY-r.top-R)/R*1.3; const l=Math.hypot(x,y); if (l>1){ x/=l; y/=l; } stick.x=x; stick.y=y; $('knob').style.transform=`translate(${x*R*.55}px,${y*R*.55}px)`; }
addEventListener('pointermove',e=>{ const p=ptr.get(e.pointerId); if (!p) return; if (p.kind==='stick') moveStick(e); else look(e.clientX-p.x,e.clientY-p.y); p.x=e.clientX; p.y=e.clientY; });
const up=e=>{ const p=ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); if (p.kind==='stick'){ stick.x=stick.y=0; $('knob').style.transform=''; } if (p.kind==='fire') $('fire').classList.remove('on'); };
addEventListener('pointerup',up); addEventListener('pointercancel',up);
addEventListener('keydown',e=>{ if (e.target.tagName==='INPUT') return; keys[e.code]=1; if (playing&&!e.repeat&&(e.code==='Space'||e.code==='Enter')&&e.target.tagName!=='BUTTON'){ e.preventDefault(); fire(); } }); addEventListener('keyup',e=>{ keys[e.code]=0; }); addEventListener('blur',()=>{ for (const k in keys) keys[k]=0; });
for (const ev of ['touchmove','gesturestart','contextmenu']) document.addEventListener(ev,e=>{ if (playing&&!e.target.closest?.('.sheet,input')) e.preventDefault(); },{passive:false});

/* ---------- shooting ---------- */
const live=()=>W.b.map(b=>{ const c=claims.get(b.id); return c&&!b.th?{...b,th:c.th,mine:true}:b; });
function best(cone,pro){ // nearest bird to the middle of the screen
  aimDir(); let r=null; for (const a of air){ if (a.dead||a.dist>56||claims.has(a.b.id)) continue; tmp.copy(a.pos).sub(cam.position).normalize(); const e=tmp.angleTo(dir); if (e<cone&&(!r||(a.b.ro>r.b.ro)||(a.b.ro===r.b.ro&&e<r.e))) r={...a,e}; } return r; }
function tip(s){ if (clock-tipT<4) return; tipT=clock; localSay={s,t:clock}; }
function fire(){
  if (!playing||W.ph===PH.end||$('menu').hidden===false||$('say').hidden===false) return; if (me.reload>0||me.shells<1){ A.click(); return; }
  aimDir(); for (const [x,z] of [...net.party().map(p=>[p.p[0],p.p[1]]),[W.g[0],W.g[1]],...W.d]){ tmp.set(x,height(x,z)+1,z).sub(cam.position); const L=tmp.length(); if (L>3&&L<45&&tmp.normalize().angleTo(dir)<.055&&me.pitch<.03){ localSay={s:'Whoa, hold it! Never swing on your partners or the dogs.',t:clock}; A.click(); me.idle=0; return; } }
  voice.shotAt=performance.now(); me.shells--; me.s++; me.shots++; me.hot=clock; const h=hunters[net.seat]; h.kick=1; A.shot(1,.1); flash(h); me.pitch+=.012; navigator.vibrate?.(40); if (!seenFire){ seenFire=true; save('fired','1'); }
  if (!me.shells) setTimeout(()=>{ me.reload=1.5; A.reload(); },260);
  const hit=best(easy?.082:.034);
  if (hit&&hit.b.ro||hit&&!easy){ claims.set(hit.b.id,{id:hit.b.id,r:W.r,th:W.T+.03+hit.dist/380}); if (hit.b.ro) setTimeout(A.good,260); }
  else if (hit) tip('That one’s a hen. Good thing you missed! Roosters have the long tail and red face.');
  else { const n=best(.5); if (n&&n.b.ro){ // say what actually went wrong
      const a=n.pos.clone().project(cam), bv=n.pos.clone().add(tmp.set(Math.sin(n.o.h)*n.o.sp*.2,n.o.climb*.2,Math.cos(n.o.h)*n.o.sp*.2)).project(cam), mv=Math.sign(bv.x-a.x); tip(n.dist>50?'Too far, partner. Let that one go.':Math.abs(a.y)>Math.abs(a.x)*1.6?(a.y>0?'You were under him. Aim a touch higher.':'You shot over him. Bring it down a hair.'):a.x*mv>0?'You were behind him. Swing on through!':'A little out in front. Let him come to you.'); }
    else if (n===null&&air.some(a=>!a.dead&&a.dist>56)) tip('Too far, partner. Let that one go.'); }
}
function flash(h){ h.muzzle.getWorldPosition(tmp); tmp2.set(Math.sin(h.root.rotation.y),.05,Math.cos(h.root.rotation.y)); puff(tmp,tmp2,'#ffb45a',.75,.07,1,3,true); for (let i=0;i<4;i++) puff(tmp,tmp2.clone().multiplyScalar(1.2+i).add(new THREE.Vector3((Math.random()-.5)*.5,.15,0)),'#cfc3b4',.25+i*.08,1.1+i*.2,.28,.9); }

/* ---------- each frame ---------- */
function sync(dt){ // who is leading, and what the hunt looks like
  const top=playing?net.lead(!!lastPkt):null, others=playing?net.party():[];
  if (net.hosting&&playing){ W.e=net.e; if (W.sc.me&&net.me!=='me'){ W.sc[net.me]=W.sc.me; delete W.sc.me; } W.sp=W.sp||[0,0];
    const all=[{peer:net.me,name,x:me.x,z:me.z,k:[...claims.values()],again:me.again},...others.map(p=>({peer:p.peer,name:p.name,x:p.p[0],z:p.p[1],k:p.k,again:p.again}))];
    const cl=all.flatMap(p=>p.k.filter(k=>k&&isFinite(k.th)&&isFinite(k.id)).map(k=>({peer:p.peer,name:p.name,id:k.id,r:k.r,th:k.th})));
    think(W,dt,all,cl); if (W.ph===PH.end&&W.T-W.pt>2&&all.some(p=>p.again>W.r&&p.again<W.r+2)) restart(W); }
  else { W.T+=dt; const src=top&&!top.wait?top:null; if (src&&src.w!==lastPkt){ lastPkt=src.w; const w=unpack(src.w); if (w){ const d=w.T-W.T, same=w.r===W.r; W={...w,T:same&&Math.abs(d)<.8?W.T+d*.12:w.T}; } } else if (!playing&&!src) idleScene(dt); }
  if (W.r!==round){ round=W.r; claims.clear(); me.shells=2; me.reload=0; me.shots=0; me.z=W.L; me.x=SLOT[net.seat]; me.yaw=Math.PI; $('end').hidden=true; wasEnd=false; }
  for (const [id,c] of claims) if (W.T-c.th>5||!W.b.some(b=>b.id===id)) claims.delete(id);
  tellOthers();
  return others;
}
function tellOthers(){ net.send({name,s:me.s,k:[...claims.values()].slice(-8),again:me.again,c:said,p:[me.x,me.z,me.body,me.sp,me.aim,me.pitch].map(v=>Math.round(v*1000)/1000),w:net.hosting&&playing?pack(W):null});
}
function idleScene(dt){ W.T+=dt; W.g=[1.7,.6,Math.PI+.5]; W.d=[[.1,-.5,Math.PI-.5,2],[2.7,-.9,Math.PI+.35,0]]; W.b=[]; }

let frameAt=0;
function frame(dt){
  frameAt=performance.now(); clock+=dt; voice.tick((playing||net.lob)&&!net.solo); const others=sync(dt), t=clock, L=W.L;
  // my hunter
  if (playing){ const kx=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0), ky=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0), sx=clamp(stick.x+kx,-1,1), sy=clamp(stick.y+ky,-1,1), m=Math.min(1,Math.hypot(sx,sy)); me.stick=m>.12?0:me.stick+dt; me.idle+=dt;
    let vx=0,vz=0; if (m>.12){ const s=2.6, c=Math.cos(me.yaw), n=Math.sin(me.yaw); vx=(-c*sx-n*sy)*s; vz=(n*sx-c*sy)*s; }
    else if (me.stick>1.6){ const tx=W.cx+SLOT[net.seat]-(net.seat===2?0:0), dx=tx-me.x, dz=L-me.z, d=Math.hypot(dx,dz); if (d>.25){ const s=Math.min(3.4,d*1.1+.35); vx=dx/d*s; vz=dz/d*s; } }
    const nx=clamp(me.x+vx*dt,-27,27), nz=clamp(me.z+vz*dt,L-7,L+9); const sp=Math.hypot(nx-me.x,nz-me.z)/dt; me.sp+=(sp-me.sp)*ease(6,dt); const mvA=Math.atan2(nx-me.x,nz-me.z); me.x=nx; me.z=nz;
    if (me.reload>0){ me.reload-=dt; if (me.reload<=0) me.shells=2; } else if (me.shells===1&&t-me.hot>3){ me.reload=1.1; A.reload(); }
    const birds=air.some(a=>!a.dead&&a.dist<70); me.aim=birds||t-me.hot<1.6&&me.hot>0?1:0;
    me.body+=angle(me.body,me.aim||me.sp<.25?me.yaw-me.aim*.0:mvA)*ease(me.aim?14:5,dt);
    stepPh+=me.sp*dt; if (stepPh>.82){ stepPh=0; A.step(); }
    // steady hand: the view leans toward the birds, or drifts back to the action when nobody is steering
    const tgt=me.aim?best(easy?.95:.16,!easy):null;
    if (tgt){ const fr=easy?(me.idle<.12?1.6:4.2):1.1; tmp.copy(tgt.pos); if (tgt.o) tmp.add(tmp2.set(Math.sin(tgt.o.h)*tgt.o.sp,tgt.o.climb,Math.cos(tgt.o.h)*tgt.o.sp).multiplyScalar(.12)); tmp.sub(eye); me.yaw+=angle(me.yaw,Math.atan2(tmp.x,tmp.z))*ease(fr,dt); me.pitch+=(Math.atan2(tmp.y,Math.hypot(tmp.x,tmp.z))-me.pitch)*ease(fr,dt); }
    else if (me.idle>1.7&&!birds){ const lead=W.d[W.ci%2], f=W.ph>=PH.birdy&&W.ph<=PH.flush?Math.atan2(lead[0]-me.x,lead[1]-me.z):W.ph===PH.fetch?Math.atan2(W.d[W.ci%2][0]-me.x,W.d[W.ci%2][1]-me.z-4):Math.PI; me.yaw+=angle(me.yaw,f)*ease(1.1,dt); me.pitch+=((W.ph===PH.flush?.06:-.05)-me.pitch)*ease(1.1,dt); }
    if (me.yaw>TAU) me.yaw-=TAU; if (me.yaw<-TAU) me.yaw+=TAU; }
  // people
  const push=[]; hunters.forEach((h,i)=>{ if (i<3) h.root.visible=false; });
  const place=(h,x,z,yaw,sp,aim,pitch)=>{ h.root.visible=true; h.root.position.set(x,height(x,z),z); h.root.rotation.y=yaw; h.update(dt,sp,aim,pitch,0,t); push.push([x,z,.62]); };
  if (playing) place(hunters[net.seat],me.x,me.z,me.body-me.aim*.0,me.sp,me.aim,me.pitch); else { const l=net.waiting().slice(0,3); if (l.length) l.forEach((p,i)=>place(hunters[i],...SPOT[i],Math.PI-.15+i*.12,0,0,0)); else place(hunters[0],...SPOT[0],Math.PI-.15,0,0,0); }
  others.forEach((p,i)=>{ let r=remote.get(p.peer); if (!r) remote.set(p.peer,r={x:p.p[0],z:p.p[1],y:p.p[2],s:p.s,pi:0}); const k=ease(9,dt); r.x+=(p.p[0]-r.x)*k; r.z+=(p.p[1]-r.z)*k; r.y+=angle(r.y,p.p[2])*k; r.pi+=(p.p[5]-r.pi)*k; const h=hunters[p.seat]; if (h.root.visible) return; place(h,r.x,r.z,r.y,p.p[3],p.p[4],r.pi); h.root.updateMatrixWorld(); if (p.s!==r.s){ if (p.s>r.s){ h.kick=1; flash(h); const pan=side(r.x,r.z); A.shot(clamp(9/(6+Math.hypot(r.x-me.x,r.z-me.z)),.35,.9),pan); } r.s=p.s; } r.on=t; });
  const G=hunters[3], gv=G.vis=G.vis||{x:W.g[0],z:W.g[1],h:W.g[2],sp:0}; { const k=ease(7,dt), ox=gv.x,oz=gv.z; if (Math.hypot(W.g[0]-gv.x,W.g[1]-gv.z)>8){ gv.x=W.g[0]; gv.z=W.g[1]; } gv.x+=(W.g[0]-gv.x)*k; gv.z+=(W.g[1]-gv.z)*k; gv.h+=angle(gv.h,W.g[2])*k; gv.sp+=(Math.min(4,Math.hypot(gv.x-ox,gv.z-oz)/dt)-gv.sp)*ease(5,dt); G.lookYaw=Math.sin(t*.4)*.35; place(G,gv.x,gv.z,gv.h,gv.sp,0,0); }
  // dogs
  dogs.forEach((d,i)=>{ const s=W.d[i], v=d.vis, k=ease(9,dt), ox=v.x, oz=v.z; if (Math.hypot(s[0]-v.x,s[1]-v.z)>9){ v.x=s[0]; v.z=s[1]; } v.x+=(s[0]-v.x)*k; v.z+=(s[1]-v.z)*k; v.h+=angle(v.h,s[2])*k; v.sp+=(Math.min(9,Math.hypot(v.x-ox,v.z-oz)/dt)-v.sp)*ease(6,dt);
    d.root.position.set(v.x,height(v.x,v.z),v.z); d.root.rotation.y=v.h; const sl=(height(v.x+Math.sin(v.h)*.4,v.z+Math.cos(v.h)*.4)-height(v.x-Math.sin(v.h)*.4,v.z-Math.cos(v.h)*.4))/.8; d.body.rotation.x=-Math.atan(sl); d.update(dt,v.sp,s[3],t); push.push([v.x,v.z,1.15]); });
  if (playing&&t>bellT){ const i=Math.random()<.5?0:1, v=dogs[i].vis; bellT=t+(v.sp>1?.17+Math.random()*.16:.6); if (v.sp>1) A.bell(side(v.x,v.z),clamp(8/Math.hypot(v.x-me.x,v.z-me.z),.1,1)); }
  drawBirds(dt,t);
  camera(dt,t); effects(dt); hud(others,t);
  const f=playing?tmp2.set(me.x+Math.sin(me.yaw)*5,height(me.x,me.z),me.z+Math.cos(me.yaw)*5):tmp2.set(.8,height(0,0),0); world.update(t,cam.position,f,push); while (push.length<7) push.push([0,-999,.1]);
}
const side=(x,z)=>{ const a=angle(me.yaw,Math.atan2(x-me.x,z-me.z)); return clamp(-Math.sin(a),-1,1); };
const heard=new Set(), fell=new Set(), hitS=new Set();
function drawBirds(dt,t){
  let ri=0,hi=0; air=[]; for (const p of [...roosters,...hens]) p.root.visible=false; if (!W.b.length){ heard.clear(); fell.clear(); hitS.clear(); }
  for (const b of live()){ const p=b.ro?roosters[ri++]:hens[hi++]; if (!p||b.st===3) continue; const age=W.T-b.t0; if (age<0) continue;
    const o=birdAt(b,W.T,{}); p.root.visible=true; p.root.position.set(o.x,o.y,o.z);
    if (!heard.has(b.id)){ heard.add(b.id); const pan=side(o.x,o.z); A.wings(pan,.9); if (b.ro) A.cackle(pan,.9); burst(p.root.position,3); }
    if (b.st===1||b.st===2){ const d=dogs[b.st-1]; d.root.updateMatrixWorld(); d.mouth.getWorldPosition(p.root.position); p.root.rotation.set(0,d.vis.h+Math.PI/2,0); p.tilt.rotation.set(0,0,.5); p.pose(0,0,1); continue; }
    if (o.dead){ if (!hitS.has(b.id)){ hitS.add(b.id); burst(p.root.position,24); puff(p.root.position,tmp2.set(0,.3,0),'#c9a77c',.4,.5,.5,2); } const f=o.fall; p.root.rotation.set(0,o.h,0); p.tilt.rotation.set(o.down?.1:f*5.5,f*2,o.down?1.4:f*3.2); p.pose(f*3,.4,o.down?.95:.35); if (o.down&&!fell.has(b.id)){ fell.add(b.id); burst(p.root.position,8); A.thud(clamp(14/Math.hypot(o.x-me.x,o.z-me.z),.1,1)); } continue; }
    const climb=Math.atan2(o.climb,Math.max(2,o.sp)); p.root.rotation.set(0,o.h,0); p.tilt.rotation.set(-climb*.8-.1,0,-b.c*.35); const glide=age>3.2&&Math.sin(age*2.1+b.id)>.35; p.fl=(p.fl||0)+dt*(glide?0:44-Math.min(16,age*4)); p.g=(p.g||0)+((glide?1:0)-(p.g||0))*ease(8,dt); p.pose(p.fl,1-p.g*.95); 
    air.push({b,o,pos:p.root.position.clone(),dist:Math.hypot(o.x-me.x,o.z-me.z),dead:false}); }
}
function camera(dt,t){
  const port=cam.aspect<1;
  if (!playing){ const a=.35+Math.sin(t*.09)*.22, r=port?6.4:5.2, cx=.9, cz=.3; cam.fov=port?56:42; cam.position.set(cx+Math.sin(a)*r,0,cz+Math.cos(a)*r); cam.position.y=height(cam.position.x,cam.position.z)+1.55; cam.lookAt(cx-(port?0:1.1),height(0,0)+(port?1.35:1.25),cz); cam.updateProjectionMatrix(); return; }
  zoom+=((me.aim?1:0)-zoom)*ease(4.5,dt); const bob=Math.sin(stepPh/.82*Math.PI)*.018*Math.min(1,me.sp);
  const back=(port?4.1:3.4)-zoom*(port?1.1:.9), off=(port?.66:.85)-zoom*.02, upv=1.98-zoom*.1; aimDir();
  eye.set(me.x-Math.cos(me.yaw)*off,height(me.x,me.z)+upv+bob,me.z+Math.sin(me.yaw)*off); cam.position.copy(eye).addScaledVector(dir,-back); cam.position.y=Math.max(cam.position.y,height(cam.position.x,cam.position.z)+.75);
  cam.rotation.set(me.pitch,me.yaw+Math.PI,0,'YXZ'); cam.fov=(port?63:47)*(1-zoom*.2); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}

/* ---------- display ---------- */
const tags=[...Array(6)].map(()=>{ const d=document.createElement('div'); d.className='tag'; d.innerHTML='<i></i><span></span>'; $('hud').append(d); return d; });
const txt=(e,s)=>{ if (e.textContent!==s) e.textContent=s; }, cls=(e,c,v)=>e.classList.toggle(c,!!v);
function hud(others,t){
  if (sayN!==W.n+W.r*1000&&W.s&&(playing)){ sayN=W.n+W.r*1000; sayT=t; localSay=null; txt($('line'),W.s); A.say(W.s,W.ph===PH.flush||W.ph===PH.point); if (W.ph===PH.flush&&W.T-W.pt<.5) A.whistle(); if (W.ph===PH.point) A.bark(); }
  if (localSay&&localSay.t>=0){ txt($('line'),localSay.s); A.say(localSay.s,true); sayT=t; localSay=null; }
  cls($('bubble'),'show',playing&&t-sayT<5.2);
  if (!playing) return;
  const rows=[{n:name||'You',s:W.sc[net.me]??W.sc.me??0,c:net.seat,me:1,t:voice.sending},...others.map(p=>({n:p.name,s:W.sc[p.peer]||0,c:p.seat,t:voice.talking(p.peer)}))], sig=JSON.stringify(rows); const bag=$('bag'); if (bag.dataset.s!==sig){ bag.dataset.s=sig; bag.replaceChildren(...rows.map(r=>{ const d=document.createElement('div'), i=document.createElement('i'), n=document.createElement('span'), b=document.createElement('b'); i.style.background=COLOR[r.c]; n.textContent=r.n; b.textContent=r.s; d.append(i,n,b); d.className=r.t?'talk':''; return d; })); }
  chat(others,t); $('micdot').style.transform=`scale(${voice.on?1+Math.min(.5,voice.level*7):1})`;
  $('prog').style.width=clamp((W.ph===PH.end?1:W.ci/COVEYS)*100,0,100)+'%';
  const on=me.aim?best(easy?.082:.034):null, ret=$('ret'); cls(ret,'up',me.aim); cls(ret,'on',on&&on.b.ro&&me.shells>0); cls(ret,'hen',on&&!on.b.ro); cls($('fire'),'hot',on&&on.b.ro&&me.shells>0); cls($('fire'),'load',me.reload>0); $('sh1').style.opacity=me.shells>0?1:.2; $('sh2').style.opacity=me.shells>1?1:.2; txt($('firet'),me.reload>0?'Loading':'Fire');
  const flying=air.some(a=>!a.dead); let c=''; if (flying&&!seenFire) c='When the ring turns orange, tap Fire!'; else if (!seenDrag&&!flying&&t-startT>9) c='Drag anywhere to look around'; else if (!seenFire&&W.ph===PH.point) c='Get ready. Roosters only: long tail, red face'; txt($('coach'),c); cls($('coach'),'show',c&&!notes.length);
  // labels on birds, and arrows when they are off screen
  const list=air.filter(a=>!a.dead&&a.dist<62).map(a=>({p:a.pos,s:a.b.ro?'Rooster':'Hen, hold',k:a.b.ro?'r':'h',y:.55})); if (W.ph===PH.point||W.ph===PH.birdy){ const d=dogs[W.ci%2]; list.push({p:d.root.position,s:DOG[W.ci%2],k:'d',y:1.15}); } others.forEach(p=>{ const h=hunters[p.seat]; list.push({p:h.root.position,s:p.name,k:'n',y:2.15}); });
  tags.forEach((e,i)=>{ const a=list[i]; if (!a||!easy&&(a.k==='r'||a.k==='h')){ e.style.display='none'; return; } tmp.copy(a.p); tmp.y+=a.y; const beh=tmp2.copy(tmp).sub(cam.position).dot(dir)<0; tmp.project(cam); let x=tmp.x,y=tmp.y; const offs=beh||Math.abs(x)>.94||Math.abs(y)>.9; if (offs&&(a.k==='n'||a.k==='h')){ e.style.display='none'; return; } if (beh){ x=-x; y=-y; } let ang=0; if (offs){ const m=Math.max(Math.abs(x),Math.abs(y)*.8,.001); x=x/m*.8; y=clamp(y/m*.8,-.35,.6); ang=Math.atan2(-tmp.y*(beh?-1:1),x); }
    e.style.display=''; e.className='tag '+a.k+(offs?' off':''); txt(e.lastChild,a.s); e.style.transform=`translate(${((x+1)/2*innerWidth).toFixed(1)}px,${((1-y)/2*innerHeight).toFixed(1)}px) translate(-50%,-100%)`; e.firstChild.style.transform=`rotate(${offs?(x>0?0:Math.PI):Math.PI/2}rad)`; });
  if (W.ph===PH.end&&W.T-W.pt>3.5&&!wasEnd){ wasEnd=true; $('end').hidden=false; const tot=rows.reduce((a,r)=>a+r.s,0); txt($('endh'),tot?`${tot} rooster${tot>1?'s':''} in the bag`:'The birds won today'); $('endl').replaceChildren(...rows.sort((a,b)=>b.s-a.s).map(r=>{ const l=document.createElement('li'), n=document.createElement('span'), b=document.createElement('b'); n.textContent=r.n; b.textContent=r.s; l.append(n,b); return l; })); txt($('endn'),me.shots?`You took ${me.shots} shot${me.shots>1?'s':''}.`:''); }
}

/* ---------- menus ---------- */
let startT=0; const nameI=$('name'); nameI.value=name;
const SPOT=[[-.2,1.1],[.75,1.75],[-1.15,1.5]]; let count=0, follow=null, lobbyMsg='';
const names=l=>l.length>1?l.slice(0,-1).join(', ')+' and '+l[l.length-1]:l[0], show=id=>{ for (const k of ['start','lobby','hud']) $(k).hidden=k!==id; document.body.classList.toggle('play',id==='hud'); };
function keepName(){ if (SITE) SITE.use($('code').value); nameI.blur(); name=nameI.value.trim().slice(0,12)||'Hunter'; save('name',name); }
function toLobby(){ if (!world) return; if (voice.checking){ voice.checking=voice.test=null; voice.stop(); } A.wake(); playing=false; count=0; follow=null; lobbyMsg=''; lastPkt=null; W=newHunt(1,net.e); round=1; claims.clear(); $('end').hidden=$('menu').hidden=$('say').hidden=true; net.joinLobby(); show('lobby'); if (load('mic','')==='1'&&!voice.on) micOn(); lobbyTick(); }
function home(){ net.lob=net.go=0; count=0; follow=null; voice.stop(); show('start'); lobbyTick(); }
function lobbyTick(){
  if (!world) return; if (performance.now()-frameAt>400&&(net.lob||playing&&!net.hosting)) tellOthers(); if (playing) return; const all=net.others(), out=all.filter(p=>p.play), wait=net.waiting();
  if (!net.lob){ const o=wait.map(p=>p.name); txt($('who'),o.length?`${names(o)} ${o.length>1?'are':'is'} waiting in the lobby.`:out.length?`${names(out.map(p=>p.name))} ${out.length>1?'are':'is'} out hunting now.`:'Up to 3 can hunt together. Everyone opens this page and joins the lobby.'); return; }
  const three=wait.slice(0,3), inn=three.some(p=>p.me), mates=three.filter(p=>!p.me), sp=$('spots');
  const rows=[0,1,2].map(i=>{ const p=three[i]; return p?{n:p.me?name+' (you)':p.name,c:i,t:p.me?voice.sending:voice.talking(p.peer)}:null; }), sig=JSON.stringify(rows);
  if (sp.dataset.s!==sig){ sp.dataset.s=sig; sp.replaceChildren(...rows.map(r=>{ const l=document.createElement('li'), i=document.createElement('i'), n=document.createElement('span'); n.textContent=r?r.n:'Open spot'; l.className=r?(r.t?'talk':''):'open'; if (r) i.style.background=COLOR[r.c]; l.append(i,n); return l; })); }
  // someone tapped Start: everyone counts down, then enters the same hunt
  const goer=mates.find(p=>p.go); if (goer&&!count&&inn){ count=Date.now()+3000; follow=goer.peer; A.good(); }
  if (count){ const left=Math.ceil((count-Date.now())/1000), i=Math.max(0,three.findIndex(p=>p.me));
    if (!follow&&left<=0) return enterHunt(i); if (follow){ const f=all.find(p=>p.peer===follow); if (f&&f.play&&(f.w||left<-2)) return enterHunt(i); if (left<-8||f&&!f.play&&!f.go){ count=0; follow=null; lobbyMsg='The start was interrupted. Tap Start to try again.'; } } }
  const b=$('begin'), secs=Math.max(1,Math.ceil((count-Date.now())/1000)); b.disabled=!!count||!inn||!mates.length; txt(b,count?`Starting in ${secs}…`:!inn?'The lobby is full':mates.length?'Start the hunt':'Waiting for another hunter…');
  $('joinnow').hidden=!(out.length&&out.length<3&&!count); b.hidden=!$('joinnow').hidden&&!mates.length; if (out.length) txt($('joinnow'),`Join ${names(out.map(p=>p.name))} now`);
  const st=net.state, idle=all.filter(p=>!p.play&&!p.lob).map(p=>p.name), slow=st==='on'&&(!net.up||mates.some(p=>p.via==='db')); $('retry').hidden=st==='on'||st==='looking';
  txt($('lnote'),st==='alone'?SITE?'Not connected. Check your internet, then tap Reconnect.':'Not connected to other players. Check that you’re signed in to Claude and were invited by email, then tap Reconnect.':st==='denied'?'This phone can look but not join. Ask whoever invited you to change your access to Editor in the Share menu, then tap Reconnect.':st==='looking'?'Connecting…':count?'Get ready!':out.length>=3?'Three hunters are out now, so wait here for the next hunt.':lobbyMsg||(b.hidden?'There’s room for you in their hunt.':mates.length?'Anyone can tap Start. It begins for everyone.'+(slow?' You’re on the backup connection, so use Say to talk.':''):idle.length?`Connected. ${names(idle)} ${idle.length>1?'have':'has'} the game open but ${idle.length>1?'haven’t':'hasn’t'} joined the lobby.`:SITE?`Connected. Tap Invite to text the link. Hunt code: ${SITE.code}`:'Connected. No other phone has the game open yet.'));
  const m=$('lmic'); m.setAttribute('aria-pressed',voice.on); txt(m,voice.on?'Mic on':'Mic off');
}
setInterval(lobbyTick,200);
if (SITE){ $('coderow').hidden=$('sinvite').hidden=false; $('code').value=SITE.code; addEventListener('hashchange',()=>{ $('code').value=SITE.code; });
  $('sinvite').onclick=async()=>{ const url=SITE.link(); try{ if (navigator.share){ await navigator.share({title:'Pheasant hunt',text:'Come hunt pheasants with me. Tap the link:',url}); return; } }catch(e){ if (e&&e.name==='AbortError') return; } try{ await navigator.clipboard.writeText(url); lobbyMsg='Link copied. Paste it into a text message.'; }catch{ lobbyMsg='Send them this link: '+url; } }; }
$('go').addEventListener('click',()=>{ keepName(); toLobby(); }); $('form').addEventListener('submit',e=>{ e.preventDefault(); keepName(); toLobby(); });
$('solo').onclick=()=>{ if (!world||playing) return; keepName(); enterHunt(0,true); };
$('begin').onclick=()=>{ if (count) return; count=Date.now()+3000; follow=null; net.go=1; A.wake(); A.good(); lobbyTick(); };
$('joinnow').onclick=()=>{ A.wake(); enterHunt(Math.max(0,net.waiting().findIndex(p=>p.me))); }; $('back').onclick=home; $('retry').onclick=()=>location.reload(); $('leave').onclick=$('tolobby').onclick=()=>toLobby();
function enterHunt(spot,solo=false){ if (playing||!world) return; if (voice.checking){ voice.checking=voice.test=null; voice.stop(); } A.wake(); A.say(' '); net.enter(spot,solo); playing=true; count=0; follow=null; startT=clock; const top=net.solo?null:net.party().find(p=>p.w), w=top&&unpack(top.w); net.hosting=!w; if (w){ W=w; net.e=w.e; lastPkt=top.w; round=W.r; } else { W=newHunt(1,++net.e); round=1; lastPkt=null; }
  claims.clear(); Object.assign(me,{x:W.cx+SLOT[net.seat],z:W.L+1.5,yaw:Math.PI,body:Math.PI,pitch:-.05,idle:9,stick:9,again:0,shells:2,reload:0,shots:0,hot:-9,aim:0}); sayN=-1; sayT=-99; wasEnd=false; $('end').hidden=true; show('hud'); if (solo) voice.stop(); else if (load('mic','')==='1'&&!voice.on) micOn(); }
$('again').addEventListener('click',()=>{ me.again=W.r+1; $('end').hidden=true; });
const setHelp=v=>{ easy=v; save('help',v?'easy':'regular'); $('easy').setAttribute('aria-pressed',v); $('reg').setAttribute('aria-pressed',!v); }; setHelp(easy); $('easy').onclick=()=>setHelp(true); $('reg').onclick=()=>setHelp(false);
const tog=(id,key,fn)=>{ const b=$(id); let v=load(key,'1')==='1'; const s=()=>{ b.setAttribute('aria-checked',v); fn(v); }; s(); b.onclick=()=>{ v=!v; save(key,v?'1':'0'); s(); }; }; tog('snd','sound',A.setSound); tog('voc','voice',v=>{ A.snd.voice=v; if (!v) A.hush(); });
$('gear').onclick=()=>{ $('menu').hidden=false; }; $('close').onclick=()=>{ $('menu').hidden=true; };

/* ---------- talking ---------- */
let said=[0,''], notes=[]; const heardN=new Map(), CALLS=['Nice shot!','Your bird!','My bird!','Good dog!','Wait for me','Let’s go!'];
function note(who,text,c){ notes.push({who,text,c,t:clock}); notes=notes.slice(-3); drawNotes(); }
function drawNotes(){ $('chat').replaceChildren(...notes.map(n=>{ const d=document.createElement('div'), b=document.createElement('b'); b.textContent=n.who; b.style.color=n.c; d.append(b,' '+n.text); return d; })); }
function chat(others,t){ for (const p of others){ if (!p.c) continue; const o=heardN.get(p.peer); heardN.set(p.peer,p.c[0]); if (o!==undefined&&o!==p.c[0]&&p.c[1]){ note(p.name,p.c[1],COLOR[p.seat]); A.say(p.c[1],false,1.15); } } if (notes.length&&t-notes[0].t>7){ notes.shift(); drawNotes(); } }
function send(text){ text=text.trim().slice(0,60); if (text){ said=[said[0]+1,text]; note('You',text,COLOR[net.seat]); } $('sayt').value=''; $('sayt').blur(); $('say').hidden=true; }
$('calls').append(...CALLS.map(c=>{ const b=document.createElement('button'); b.type='button'; b.className='ghost'; b.textContent=c; b.onclick=()=>send(c); return b; }));
$('sayf').addEventListener('submit',e=>{ e.preventDefault(); send($('sayt').value); }); $('talk').onclick=()=>{ $('say').hidden=false; }; $('sayx').onclick=()=>{ $('sayt').blur(); $('say').hidden=true; };
const NOMIC=SITE?'The microphone was blocked. Allow it for this website in your browser’s settings, then try again.':'The microphone isn’t available here. If you’re in the Claude app, open this page in Safari or Chrome to talk out loud. The Say button works everywhere.';
voice.changed=()=>{ $('mic').setAttribute('aria-pressed',voice.on); txt($('mict'),voice.on?'Mic on':'Mic off'); };
async function micOn(){ save('mic','1'); if (nameI.value.trim()) save('name',nameI.value.trim().slice(0,12)); A.wake(); const ok=await voice.start(); if (ok) return true;
  await new Promise(r=>setTimeout(r,2500)); save('mic','0'); return false; } // the first yes reloads the page during this wait, and the choice is remembered
$('lmic').onclick=async()=>{ if (voice.on){ voice.stop(); save('mic','0'); vset(false); } else { const ok=await micOn(); vset(ok); if (!ok) lobbyMsg=NOMIC; } lobbyTick(); };
$('mic').onclick=async()=>{ if (voice.on){ voice.stop(); save('mic','0'); return; } if (!await micOn()) note('Microphone','not available here. Tap Say instead, or open this page in Safari or Chrome.','#fff5e4'); };
const vs=$('vsw'), vset=v=>vs.setAttribute('aria-checked',v); vset(load('mic','')==='1');
vs.onclick=async()=>{ if (vs.getAttribute('aria-checked')==='true'){ vset(false); save('mic','0'); voice.stop(); return; } vset(true); txt($('vnote'),'Say yes to the microphone question…'); const ok=await micOn(); if (ok&&load('mic','')!=='1'){ vset(false); voice.stop(); return; } vset(ok); txt($('vnote'),ok?'Your microphone will be on in the lobby and the hunt.':NOMIC); if (ok&&!playing&&!net.lob) voice.stop(); }; // they may have joined the lobby before answering
const tb=$('mictest'), meter=$('meter'); tb.onclick=async()=>{ if (voice.checking) return; A.wake(); const n=$('vnote'); txt(n,'Say yes to the microphone question…'); if (nameI.value.trim()) save('name',nameI.value.trim().slice(0,12));
  const r=await voice.check(4,(s,k,l)=>{ meter.hidden=s!=='talk'; meter.firstChild.style.width=Math.min(100,(l||0)*500)+'%'; txt(tb,s==='talk'?`Speak now… ${k}`:'Playing it back…'); txt(n,s==='talk'?'The green bar moves when the microphone hears you':'Listen for your own voice'); });
  meter.hidden=true; txt(tb,'Test my microphone'); if (!r){ await new Promise(f=>setTimeout(f,2500)); txt(n,NOMIC); return; } if (r.cut) return;
  txt(n,r.peak<.004?'The microphone is on but heard only silence. Check that it isn’t muted or covered.':r.net?'Heard yourself? Your voice went out over the connection and came back.'+(vs.getAttribute('aria-checked')==='true'?' You’re ready.':' Turn on Voice chat to talk with the others.'):SITE?'Heard yourself? Your microphone and speaker work.':'Heard yourself? Your microphone and speaker work, but the connection to other players wasn’t reached.'); };
tog('hear','hear',v=>{ voice.hear=v; });

/* ---------- loop ---------- */
const LITE=/[?&]lite=1\b/.test(location.search); let drawn=0; // the automated test draws rarely: its machines have no graphics card
let last=0; function loop(now){ if (!game.manual) requestAnimationFrame(loop); const raw=(now-last)/1000; last=now; if (raw<=0) return; const dt=Math.min(.1,raw); frame(dt); if (!LITE||now-drawn>1500){ drawn=now; renderer.render(scene,cam); }
  if (raw<.5&&clock>3){ slow=raw>.037?slow+1:Math.max(0,slow-.5); if (slow>45&&q<STEPS.length-1){ slow=-40; q++; size(); world.quality(STEPS[q][1]); } } }
const game=window.game={manual:false,frame,render:()=>renderer.render(scene,cam),get W(){return W;},me,net,voice,fire,best,get air(){return air;},get q(){return q;},info:renderer.info};
document.addEventListener('visibilitychange',()=>{ last=performance.now(); if (document.hidden){ A.hush(); voice.stop(); } });
build().catch(e=>{ console.error(e); $('loadtext').textContent='Something went wrong loading the field. Close this page and open it again.'; });
