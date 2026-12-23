// Hunters, bird dogs, pheasants and the shotgun. +z is forward, +x is the model's left. Units are metres.
import * as THREE from 'three';
import { sculpt, skinMat, cap, ell, box, both, rgb, mix3, noise, fbm } from './sculpt.js';

const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const smooth=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x);};
const lerp=(a,b,t)=>a+(b-a)*t;

function rig(geo, mat, defs){ // defs: name -> [parent, restPosition]
  const names=Object.keys(defs), b={}, list=names.map(n=>{const o=new THREE.Bone(); o.name=n; return b[n]=o;});
  const mesh=new THREE.SkinnedMesh(geo,mat);
  names.forEach(n=>{const [p,r]=defs[n]; if(p){const q=defs[p][1]; b[n].position.set(r[0]-q[0],r[1]-q[1],r[2]-q[2]); b[p].add(b[n]);} else {b[n].position.set(...r); mesh.add(b[n]);}});
  mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list)); mesh.castShadow=mesh.receiveShadow=true; mesh.frustumCulled=false;
  return {mesh,b};
}

/* ---------------------------------------------------------------- hunter */
const S=[.2,1.445,0], E=[.335,1.205,.0], W=[.455,.985,.0];
const HB={hips:[null,[0,1,0]],spine:['hips',[0,1.12,0]],neck:['spine',[0,1.53,-.01]],
  Lup:['spine',S],Lfo:['Lup',E],Rup:['spine',[-S[0],S[1],S[2]]],Rfo:['Rup',[-E[0],E[1],E[2]]],
  Lth:['hips',[.095,.95,0]],Lsh:['Lth',[.105,.52,.012]],Lft:['Lsh',[.11,.09,-.01]],
  Rth:['hips',[-.095,.95,0]],Rsh:['Rth',[-.105,.52,.012]],Rft:['Rsh',[-.11,.09,-.01]]};
const LOOK=[ // the three players and the guide
  {vest:'#dd5a14',shirt:'#5d5a3c',pants:'#8a6d43',hat:'#e8601a',hair:'#3a2a1c',skin:'#c98f6c'},
  {vest:'#dd5a14',shirt:'#6b2620',pants:'#5c5540',hat:'#5a4630',hair:'#8b8782',skin:'#c58a68'},
  {vest:'#dd5a14',shirt:'#33465a',pants:'#7c6a4a',hat:'#e8601a',hair:'#20160f',skin:'#b97e5c'},
  {vest:'#6d5230',shirt:'#8e9488',pants:'#4c4f56',hat:'#54402a',hair:'#a29b90',skin:'#b87f5e',guide:true}];
let bodyGeo={}, headGeo={};
function hunterBody(L){
  const c=Object.fromEntries(Object.entries(L).filter(e=>typeof e[1]==='string').map(([k,v])=>[k,rgb(v)])), dark=rgb('#2c241b'), boot=rgb('#4a2f1b'), brush=mix3(c.pants,rgb('#3a2a18'),.45), glove=rgb('#8a6338');
  const blobs=[
    ell([0,.99,-.005],[.172,.125,.13],'pants','hips',.03), ell([0,.965,-.06],[.15,.11,.095],'pants','hips',.04),
    ell([0,1.14,.005],[.168,.17,.125],'vest','spine',.03), ell([0,1.33,-.005],[.196,.2,.138],'vest','spine',.05),
    cap([.09,1.485,-.015],[-.09,1.485,-.015],.062,.062,'vest','spine',.05),
    box([0,1.085,-.118],[.105,.07,.012],.045,'pouch','spine',.03), box([.1,1.08,.125],[.045,.055,.012],.018,'pouch','spine',.01), box([-.1,1.08,.125],[.045,.055,.012],.018,'pouch','spine',.01),
    cap([0,1.47,-.012],[0,1.6,0],.066,.058,'skin','neck',.02), cap([.045,1.515,0],[-.045,1.515,0],.056,.056,'shirt','spine',.02),
    ...both(ell([.182,1.45,-.004],[.072,.068,.074],'shirt','Lup',.04)),
    ...both(cap(S,E,.062,.052,'shirt','Lup',.03)), ...both(cap(E,W,.053,.041,'shirt','Lfo',.02)),
    ...both(cap([.447,1.0,0],[.462,.972,0],.045,.044,'cuff','Lfo',.008)),
    ...both(cap([.468,.96,0],[.5,.9,.008],.034,.036,'glove','Lfo',.012)), ...both(cap([.5,.9,.012],[.512,.862,.03],.03,.024,'glove','Lfo',.012)),
    ...both(cap([.095,.94,-.005],[.105,.52,.015],.1,.07,'pants','Lth',.035)), ...both(cap([.105,.52,.012],[.11,.2,-.012],.07,.066,'pants','Lsh',.03)),
    ...both(cap([.11,.25,-.012],[.11,.09,-.012],.06,.052,'boot','Lsh',.01)), ...both(cap([.11,.055,-.03],[.122,.05,.13],.05,.045,'boot','Lft',.03)), ...both(box([.116,.018,.05],[.028,.004,.1],.018,'sole','Lft',.006))];
  return sculpt({blobs,cell:.0195,bones:Object.keys(HB),
    wrinkle:(x,y,z)=>{ const cloth=y>.24&&y<1.5?1:.15, elbow=1+1.6*Math.exp(-((Math.abs(x)-.335)**2)/.004)+1.4*Math.exp(-((y-.5)**2)/.012)+Math.exp(-((y-1)**2)/.006);
      const f=1-Math.abs(2*noise(x*11+3,y*17+z*6,z*11+7)-1); return -cloth*elbow*.0062*(f-.5); },
    paint:(p,n,m)=>{ const g=.86+.28*fbm(p[0]*9,p[1]*9+4,p[2]*9);
      let k= m==='pants'?(n[2]>.05&&p[1]<.86?brush:c.pants) : m==='pouch'?mix3(c.vest,dark,L.guide?.35:.55) : m==='cuff'?mix3(c.shirt,dark,.3) : m==='glove'?(L.guide?c.skin:glove) : m==='boot'?boot : m==='sole'?dark : c[m];
      if (m==='vest'&&(p[1]>1.4&&Math.abs(p[0])>.12)) k=mix3(c.vest,dark,L.guide?.3:.5);
      if (m==='vest'&&p[1]<1.015) k=mix3(c.vest,dark,.45);
      const mud=(1-smooth(.1,.55,p[1]))*.35*fbm(p[0]*14,p[1]*8,p[2]*14); k=mix3(k,rgb('#6b543a'),mud);
      return k.map(v=>v*g); }});
}
function hunterHead(L){ // origin at the neck bone
  const hat=rgb(L.hat), hair=rgb(L.hair), sk=rgb(L.skin), dark=rgb('#17110c'), o=-1.53;
  const blobs=[ell([0,1.68+o,.022],[.074,.105,.094],'skin','',.02), ell([0,1.625+o,.05],[.054,.052,.058],'skin','',.03), cap([0,1.69+o,.112],[0,1.662+o,.13],.011,.016,'skin','',.014),
    ...both(ell([.076,1.67+o,.01],[.012,.03,.02],'skin','',.008)), ell([0,1.672+o,-.02],[.079,.085,.078],'hair','',.012), ...both(ell([.03,1.69+o,.1],[.009,.006,.008],'eye','',.003)),
    cap([.02,1.704+o,.112],[.042,1.702+o,.1],.006,.005,'hair','',.004), cap([-.02,1.704+o,.112],[-.042,1.702+o,.1],.006,.005,'hair','',.004)];
  if (L.guide) blobs.push(ell([0,1.61+o,.062],[.062,.05,.062],'hair','',.02), ell([0,1.652+o,.118],[.035,.011,.018],'hair','',.01),
    ell([0,1.735+o,.008],[.17,.0125,.185],'hat','',.008), ell([0,1.785+o,.005],[.088,.075,.1],'hat','',.012), ell([0,1.752+o,.005],[.094,.013,.106],'band','',.004));
  else blobs.push(ell([0,1.745+o,.008],[.09,.074,.105],'hat','',.008), ell([0,1.737+o,.125],[.07,.0115,.075],'hat','',.012,[.2,0,0]), cap([0,1.818+o,.008],[0,1.82+o,.008],.009,.009,'hat','',.004));
  if (L.hair==='#8b8782') blobs.push(ell([0,1.612+o,.064],[.058,.042,.058],'hair','',.02));
  return sculpt({blobs,cell:.0088,paint:(p,n,m)=>{const g=.88+.24*fbm(p[0]*30,p[1]*30,p[2]*30);
    let k=m==='skin'?mix3(sk,rgb('#a8452e'),.28*Math.exp(-((Math.abs(p[0])-.035)**2+(p[1]+.13+o*0+.0-.27)**2)/.002)):m==='hat'?hat:m==='hair'?hair:m==='eye'?dark:rgb('#241a10'); return k.map(v=>v*g);}});
}
let clothMat, furMat, headMat, gunProto;

export function makeGun(){
  if (gunProto) return gunProto.clone();
  const g=new THREE.Group(), steel=new THREE.MeshStandardMaterial({color:'#15171a',roughness:.32,metalness:.85}), silver=new THREE.MeshStandardMaterial({color:'#8d8a82',roughness:.35,metalness:.8});
  const wood=new THREE.MeshStandardMaterial({color:'#5a2f16',roughness:.42});
  const add=(geo,m,x,y,z,rx=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.rotation.x=rx;o.castShadow=true;g.add(o);return o;};
  const tube=new THREE.CylinderGeometry(.0115,.0125,.72,10); // origin sits at the grip
  add(tube,steel,0,.05,.5,Math.PI/2); add(tube,steel,0,.026,.5,Math.PI/2); add(new THREE.BoxGeometry(.007,.004,.72),steel,0,.064,.5); add(new THREE.SphereGeometry(.004,6,6),silver,0,.069,.855);
  add(new THREE.BoxGeometry(.036,.062,.15),silver,0,.034,.075);
  const s=new THREE.Shape(); s.moveTo(.0,.062); s.lineTo(-.06,.045); s.quadraticCurveTo(-.1,.028,-.14,.035); s.lineTo(-.38,.02); s.lineTo(-.375,-.115); s.lineTo(-.17,-.045); s.quadraticCurveTo(-.1,-.05,-.075,-.045); s.quadraticCurveTo(-.05,-.02,0,.002);
  const st=new THREE.ExtrudeGeometry(s,{depth:.018,bevelEnabled:true,bevelThickness:.011,bevelSize:.009,bevelSegments:3,curveSegments:6}); st.translate(0,0,-.009); st.rotateY(-Math.PI/2);
  add(st,wood,0,0,0);
  const f=new THREE.CapsuleGeometry(.024,.22,4,10); f.scale(.9,1,.8); add(f,wood,0,.024,.29,Math.PI/2);
  const guard=new THREE.TorusGeometry(.024,.0035,5,12,Math.PI); guard.rotateY(Math.PI/2); guard.rotateX(Math.PI); add(guard,steel,0,.004,.045);
  gunProto=g; return g.clone();
}

const q1=new THREE.Quaternion(), q2=new THREE.Quaternion(), v1=V(), v2=V(), v3=V(), v4=V();
function limb(up,fo,rootPos,target,l1,l2,pole,restU,restF){ // two-bone reach in the parent's space
  const d=v1.copy(target).sub(rootPos); let L=d.length(); L=Math.min(L,(l1+l2)*.995); d.normalize();
  const a=(l1*l1-l2*l2+L*L)/(2*L), h=Math.sqrt(Math.max(0,l1*l1-a*a));
  const p=v2.copy(pole).addScaledVector(d,-pole.dot(d)).normalize();
  const el=v3.copy(d).multiplyScalar(a).addScaledVector(p,h);
  const f=v4.copy(d).multiplyScalar(L).sub(el).normalize();
  q1.setFromUnitVectors(restU,el.normalize()); up.quaternion.copy(q1);
  q2.setFromUnitVectors(restF,f); fo.quaternion.copy(q1.invert().multiply(q2));
}
const rU=V(...E).sub(V(...S)), rF=V(...W).sub(V(...E)), l1=rU.length(), l2=rF.length()+.07;
const LU=rU.clone().normalize(), LF=rF.clone().normalize(), RU=LU.clone().setX(-LU.x), RF=LF.clone().setX(-LF.x);
const SPB=HB.spine[1], Lroot=V(S[0]-SPB[0],S[1]-SPB[1],S[2]), Rroot=V(-S[0],S[1]-SPB[1],S[2]);
const POSE={carry:{p:V(-.13,.1,.2),r:new THREE.Quaternion().setFromEuler(new THREE.Euler(-.72,.72,.25,'YXZ'))}, aim:{p:V(-.1,.36,.3),r:new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,0))}};

export class Hunter{
  constructor(i){
    const L=LOOK[i];
    clothMat=clothMat||skinMat(120,.0012); headMat=headMat||skinMat(260,.0016,[1,1,1],{roughness:.8});
    bodyGeo[i]=bodyGeo[i]||hunterBody(L); headGeo[i]=headGeo[i]||hunterHead(L);
    this.root=new THREE.Group(); const r=rig(bodyGeo[i],clothMat,HB); this.b=r.b; this.root.add(r.mesh);
    this.head=new THREE.Mesh(headGeo[i],headMat); this.head.castShadow=this.head.receiveShadow=true; r.b.neck.add(this.head);
    this.gun=makeGun(); r.b.spine.add(this.gun); this.muzzle=new THREE.Object3D(); this.muzzle.position.set(0,.04,.9); this.gun.add(this.muzzle);
    this.a=0; this.ph=Math.random()*6; this.kick=0; this.guide=!!L.guide; this.sp=0; this.look=0;
  }
  // speed m/s, aim 0..1, pitch radians (up positive), twist = upper-body yaw relative to the legs
  update(dt,speed,aim,pitch,twist=0,t=0){
    const b=this.b; this.sp+=(speed-this.sp)*Math.min(1,dt*7); this.a+=(aim-this.a)*Math.min(1,dt*9); this.kick*=Math.exp(-dt*9);
    const s=this.sp, w=Math.min(1,s/1.2), A=smooth(0,1,this.a); this.ph+=dt*(s*3.6+.0001);
    const p=this.ph, amp=(.34+.1*Math.min(1,s/3))*w, br=Math.sin(t*1.7+this.look)*.012;
    for (const [k,o] of [['L',0],['R',Math.PI]]){ const c=Math.sin(p+o), lift=Math.max(0,Math.cos(p+o));
      b[k+'th'].rotation.set(-c*amp-lift*.28*w-A*.05,k==='L'?A*.25:-A*.12,0); b[k+'sh'].rotation.x=w*(.12+lift*.95)+.03; b[k+'ft'].rotation.x=w*(c*.22-lift*.25); }
    b.hips.position.y=1-.018*w+Math.abs(Math.cos(p))*.034*w-A*.015; b.hips.position.x=Math.sin(p)*.018*w; b.hips.rotation.set(.03*w,Math.sin(p)*.07*w,Math.cos(p*1)*.02*w);
    b.spine.rotation.set(.05*w+A*.06-A*pitch*.55+br+this.kick*-.13, twist-Math.sin(p)*.1*w-A*.0, 0);
    this.head.rotation.set(-.03*w+A*(.12-pitch*.35)-br, lerp(this.lookYaw||0,-.12,A), A*-.22,'YXZ'); b.neck.rotation.set(0,0,0);
    const g=this.gun; g.position.lerpVectors(POSE.carry.p,POSE.aim.p,A); g.quaternion.slerpQuaternions(POSE.carry.r,POSE.aim.r,A);
    q1.setFromAxisAngle(v1.set(1,0,0),A*(-pitch*.45-.06)-this.kick*.16); g.quaternion.premultiply(q1); g.position.z-=this.kick*.07; g.position.y+=Math.sin(p*2)*.006*w;
    const R=V(0,-.03,-.055).applyQuaternion(g.quaternion).add(g.position), Lh=V(.012,-.025,lerp(.24,.31,A)).applyQuaternion(g.quaternion).add(g.position);
    limb(b.Rup,b.Rfo,Rroot,R,l1,l2,V(-.8,lerp(-.75,-.6,A),-.35),RU,RF); limb(b.Lup,b.Lfo,Lroot,Lh,l1,l2,V(.55,-1,lerp(-.3,.1,A)),LU,LF);
  }
}

/* ---------------------------------------------------------------- dogs */
const DB={hip:[null,[0,.49,-.2]],chest:['hip',[0,.48,.1]],neck:['chest',[0,.54,.27]],head:['neck',[0,.7,.41]],tail:['hip',[0,.535,-.33]],tail2:['tail',[0,.6,-.46]],
  Lfu:['chest',[.075,.44,.22]],Lfl:['Lfu',[.085,.295,.185]],Lfp:['Lfl',[.088,.1,.205]],Rfu:['chest',[-.075,.44,.22]],Rfl:['Rfu',[-.085,.295,.185]],Rfp:['Rfl',[-.088,.1,.205]],
  Lhu:['hip',[.07,.46,-.25]],Lhl:['Lhu',[.088,.3,-.19]],Lhk:['Lhl',[.088,.165,-.335]],Rhu:['hip',[-.07,.46,-.25]],Rhl:['Rhu',[-.088,.3,-.19]],Rhk:['Rhl',[-.088,.165,-.335]]};
const dogGeo={};
function dogBody(kind){
  const liver=rgb('#2e160d'), tick=rgb('#6d5648'), white=rgb('#e2d9ca'), orange=rgb('#a85f27'), blaze=rgb('#f0640f'), black=rgb('#120d0a'), duke=kind===0;
  const blobs=[ell([0,.455,.14],[.1,.135,.2],'c','chest',.04), ell([0,.42,.2],[.075,.115,.12],'c','chest',.04), cap([0,.485,.02],[0,.49,-.18],.092,.082,'c','hip',.05), ell([0,.475,-.23],[.086,.095,.115],'c','hip',.05),
    cap([0,.51,.25],[0,.67,.4],.08,.056,'c','neck',.05), ell([0,.722,.445],[.05,.051,.068],'h','head',.03), cap([0,.708,.5],[0,.69,.605],.035,.026,'h','head',.025), cap([0,.675,.49],[0,.668,.58],.022,.018,'h','head',.015),
    ell([0,.7,.632],[.016,.013,.012],'n','head',.004), ...both(ell([.03,.738,.492],[.01,.01,.008],'n','head',.003)),
    ...both(ell([.056,.692,.425],[.013,.062,.036],'e','head',.008,[.1,0,.12])), cap([0,.575,.325],[0,.595,.345],.075,.072,'k','neck',.004), box([0,.655,.29],[.014,.016,.02],.008,'n','neck',.004),
    cap([0,.53,-.31],[0,.595,-.45],.026,.016,'t','tail',.03),
    ...both(ell([.074,.42,.205],[.042,.1,.07],'c','Lfu',.03)), ...both(cap([.08,.34,.2],[.085,.285,.185],.042,.031,'l','Lfu',.02)), ...both(cap([.085,.29,.185],[.088,.1,.205],.029,.019,'l','Lfl',.012)), ...both(cap([.088,.1,.205],[.088,.035,.215],.019,.022,'l','Lfp',.01)), ...both(ell([.089,.022,.236],[.025,.021,.037],'l','Lfp',.01)),
    ...both(ell([.074,.41,-.235],[.044,.115,.078],'c','Lhu',.03)), ...both(cap([.08,.34,-.215],[.088,.295,-.19],.05,.036,'c','Lhu',.02)), ...both(cap([.088,.3,-.19],[.088,.17,-.33],.034,.02,'l','Lhl',.012)), ...both(cap([.088,.17,-.333],[.088,.05,-.31],.019,.018,'l','Lhk',.01)), ...both(ell([.089,.022,-.288],[.025,.021,.037],'l','Lhk',.01))];
  if (!duke) blobs.push(cap([0,.6,-.46],[0,.68,-.63],.016,.008,'t','tail2',.01));
  return sculpt({blobs,cell:.0132,bones:Object.keys(DB),soft:.018,wrinkle:(x,y,z)=>.0016*(noise(x*30,y*30,z*30)-.5),paint:(p,n,m)=>{
    if (m==='k') return blaze; if (m==='n') return black;
    const s=fbm(p[0]*7+(duke?3:9),p[1]*7,p[2]*7), f=noise(p[0]*62,p[1]*62,p[2]*62);
    let c;
    if (duke){ c = m==='h'||m==='e'||p[2]>.36 ? liver : (s>.56||p[1]>.545&&s>.4) ? liver : mix3(white,liver,smooth(.33,.6,f)*.9); if (m==='l') c=mix3(tick,liver,f*.7); if (m==='t') c=liver; }
    else { c = m==='e' ? orange : m==='h' ? (Math.abs(p[0])<.016+.01*f&&p[1]>.7 ? white : p[2]>.52 ? mix3(white,orange,smooth(.6,.8,f)) : orange) : s>.615 ? orange : mix3(white,orange,smooth(.72,.85,f)*.5); }
    const belly=n[1]<-.3?1.1:1; return c.map(v=>v*belly*(.88+.24*f)); }});
}
export class Dog{
  constructor(kind){
    furMat=furMat||skinMat(230,.0022,[1,1,.28],{roughness:.72}); dogGeo[kind]=dogGeo[kind]||dogBody(kind);
    this.root=new THREE.Group(); this.body=new THREE.Group(); this.body.scale.setScalar(1.14); this.root.add(this.body); const r=rig(dogGeo[kind],furMat,DB); this.b=r.b; this.body.add(r.mesh);
    this.ph=Math.random()*6; this.sp=0; this.pt=0; this.sn=0; this.mouth=new THREE.Object3D(); this.mouth.position.set(0,-.045,.15); r.b.head.add(this.mouth);
  }
  // mode: 0 running, 1 birdy (nose down, tail fast), 2 on point, 3 carrying a bird
  update(dt,speed,mode,t){
    const b=this.b, e=Math.min(1,dt*7); this.sp+=(speed-this.sp)*e; this.pt+=((mode===2?1:0)-this.pt)*e; this.sn+=((mode===1?1:0)-this.sn)*e*.6;
    const s=this.sp, w=smooth(.05,1.2,s)*(1-this.pt), g=smooth(3.2,5.5,s)*w, P=this.pt; this.ph+=dt*lerp(4+s*4.2,13.5,g); const p=this.ph;
    const leg=(k,o,front)=>{ const c=Math.sin(p+o), l=Math.max(0,Math.cos(p+o)), A=lerp(.42,.78,g)*w;
      if (front){ b[k+'fu'].rotation.x=-c*A+.02; b[k+'fl'].rotation.x=l*1.15*w*(1+g*.3); b[k+'fp'].rotation.x=l*.8*w; }
      else { b[k+'hu'].rotation.x=-c*A-.06*g; b[k+'hl'].rotation.x=l*.75*w; b[k+'hk'].rotation.x=-l*.7*w+c*.15*w; } };
    leg('L',lerp(0,0,g),true); leg('R',lerp(Math.PI,.55,g),true); leg('L',lerp(Math.PI,Math.PI+.2,g),false); leg('R',lerp(0,Math.PI+.7,g),false);
    if (P>.01){ b.Rfu.rotation.x+=-1.0*P; b.Rfl.rotation.x+=1.75*P; b.Rfp.rotation.x+=.9*P; b.Lhu.rotation.x+=.16*P; }
    const flex=Math.sin(p+.4)*g; b.chest.rotation.x=-flex*.26; b.hip.rotation.x=flex*.2-P*.02; b.hip.position.y=.49+Math.abs(Math.sin(p))*.02*w+Math.max(0,Math.sin(p))*.13*g+(P?Math.sin(t*23)*.0012*P:0);
    b.chest.rotation.y=Math.sin(p)*.05*w; const pant=Math.sin(t*2.3+this.ph*.02);
    b.neck.rotation.set(lerp(.12*w,.3,P)+this.sn*.75-(mode===3?.25:0)-flex*.05,Math.sin(t*3.1)*.25*this.sn+pant*.08*(1-P),0); b.head.rotation.set(-b.neck.rotation.x*.75+.05,0,0);
    const wag=lerp(6,17,this.sn); b.tail.rotation.set(lerp(-.1,-.32,P),Math.sin(t*wag)*lerp(.28,.6,this.sn)*(1-P),0); b.tail2.rotation.set(-.12,Math.sin(t*wag-.7)*.35*(1-P),0);
  }
}

/* ---------------------------------------------------------------- pheasant */
function featherTex(kind,hen){
  const c=document.createElement('canvas'); c.width=128; c.height=256; const x=c.getContext('2d');
  const base=hen?'#9b7a50':kind?'#a87f48':'#8d6a45', bar=hen?'#4a3520':'#33200f';
  x.fillStyle=base; x.fillRect(0,0,128,256);
  for (let y=0;y<256;y+=kind?17:22){ x.fillStyle=bar; x.globalAlpha=.75; x.beginPath(); x.moveTo(0,y); x.quadraticCurveTo(64,y+13,128,y); x.lineTo(128,y+5); x.quadraticCurveTo(64,y+19,0,y+5); x.fill(); }
  x.globalAlpha=.25; for (let i=0;i<260;i++){ x.strokeStyle=i%2?'#e8cf9c':'#22140a'; const a=Math.random()*128; x.beginPath(); x.moveTo(a,0); x.lineTo(a+(a-64)*.3,256); x.stroke(); }
  if (!kind){ x.globalAlpha=.55; x.fillStyle=hen?'#5b442b':'#75808a'; x.fillRect(0,0,128,70); }
  x.globalAlpha=1; const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
const pg={};
function birdParts(hen){
  if (pg[hen]) return pg[hen];
  const cop=rgb('#8a3413'), gold=rgb('#b8762a'), blk=rgb('#15100e'), green=rgb('#0d3a33'), white=rgb('#efe9dc'), red=rgb('#b3140f'), beak=rgb('#c9b98d'), tan=rgb('#a5835a'), brn=rgb('#4d3620');
  const blobs=[ell([0,0,0],[.072,.075,.135],'b','',.03), ell([0,.005,.075],[.058,.062,.075],'b','',.03), cap([0,.03,.12],[0,.095,.2],.036,.024,'n','',.03), ell([0,.11,.222],[.024,.025,.032],'h','',.012), cap([0,.107,.245],[0,.1,.268],.009,.004,'k','',.004),
    ...both(ell([.017,.112,.228],[.009,.013,.015],'r','',.003)), cap([0,.005,-.1],[0,.02,-.19],.05,.018,'b','',.03), ...both(cap([.03,-.06,-.02],[.03,-.075,-.1],.013,.008,'k','',.01))];
  const body=sculpt({blobs,cell:.0085,paint:(p,n,m)=>{ const f=noise(p[0]*95,p[1]*95,p[2]*70), s=smooth(.55,.75,f);
    if (hen) return m==='k'?beak:mix3(tan,brn,s*.85);
    if (m==='k') return beak; if (m==='r') return red; if (m==='h') return green;
    if (m==='n') return p[2]<.152&&p[2]>.13?white:p[2]>=.152?green:mix3(cop,rgb('#4b1410'),.5);
    return p[1]<-.045?mix3(cop,blk,.75):mix3(p[2]<-.07?mix3(gold,rgb('#6e7f5c'),.5):mix3(cop,gold,smooth(-.03,.05,p[1])),blk,s*.8); }});
  const wing=(L,w0,w1,sweep)=>{ const g=new THREE.PlaneGeometry(L,1,5,5), p=g.attributes.position; for (let i=0;i<p.count;i++){ const u=p.getX(i)/L+.5, v=p.getY(i)+.5, w=lerp(w0,w1,u)*(1-.25*u*u); const jag=v<.02?Math.sin(u*28)*.008:0; p.setXYZ(i,u*L,.018*Math.sin(v*Math.PI)*(1-u*.5),(v-.68)*w+sweep*u-jag); } g.computeVertexNormals(); return g; };
  const tl=hen?.26:.5, tail=new THREE.PlaneGeometry(1,1,2,8); { const p=tail.attributes.position; for (let i=0;i<p.count;i++){ const v=.5-p.getY(i), u=p.getX(i); const w=.075*(1-v)**.8+.006; p.setXYZ(i,u*w,-Math.abs(u)*.05*(1-v)+.02-.05*v*v,-.13-v*tl); } tail.computeVertexNormals(); }
  const M=k=>new THREE.MeshStandardMaterial({map:featherTex(k,hen),side:THREE.DoubleSide,roughness:.8});
  return pg[hen]={body,in:wing(.15,.25,.25,0),out:wing(.2,.25,.12,-.02),tail,wm:M(0),tm:M(1)};
}
let birdMat;
export class Pheasant{
  constructor(rooster){
    const g=birdParts(!rooster); birdMat=birdMat||skinMat(330,.001,[1,1,.5],{roughness:.55}); this.rooster=rooster;
    this.root=new THREE.Group(); this.tilt=new THREE.Group(); this.root.add(this.tilt); this.tilt.scale.setScalar(1.55);
    const body=new THREE.Mesh(g.body,birdMat); body.castShadow=true; this.tilt.add(body); const tail=new THREE.Mesh(g.tail,g.tm); tail.castShadow=true; this.tilt.add(tail); this.tail=tail;
    this.w=[1,-1].map(s=>{ const h=new THREE.Group(); h.scale.x=s; const a=new THREE.Group(); a.position.set(.045,.035,.05); h.add(a); const i=new THREE.Mesh(g.in,g.wm); a.add(i); const o=new THREE.Group(); o.position.x=.148; a.add(o); const m=new THREE.Mesh(g.out,g.wm); o.add(m); i.castShadow=m.castShadow=true; this.tilt.add(h); return [a,o]; });
  }
  pose(flap,amt,fold=0){ for (const [a,o] of this.w){ a.rotation.z=lerp(Math.sin(flap)*.95*amt+.18,-1.15,fold); a.rotation.y=fold*1.2; o.rotation.z=lerp(Math.sin(flap-.8)*.75*amt+.05,-.2,fold); o.rotation.y=fold*.6; } this.tail.rotation.x=.05*Math.sin(flap*.5)*amt; }
}
