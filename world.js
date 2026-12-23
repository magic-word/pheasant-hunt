// The prairie: sky, land, grass, corn, trees, farmstead and light.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SUN=new THREE.Vector3(-.86,.36,-.42).normalize();
const FOG='#e6c79c';
export const height=(x,z)=>1.5*Math.sin(x*.018+1)*Math.cos(z*.0145)+.55*Math.sin(x*.041+z*.033)+.16*Math.sin(z*.09+x*.05);
const GH=`float hgt(vec2 p){return 1.5*sin(p.x*.018+1.)*cos(p.y*.0145)+.55*sin(p.x*.041+p.y*.033)+.16*sin(p.y*.09+p.x*.05);}
float cov(vec2 p){return .5+.27*sin(p.x*.13+1.7*sin(p.y*.05))+.23*sin(p.y*.17+1.3*sin(p.x*.09));}
float hs(vec2 p){return fract(sin(dot(floor(p*37.),vec2(12.9898,78.233)))*43758.5453);}`;

// haze that glows toward the sun
THREE.ShaderChunk.fog_fragment=`#ifdef USE_FOG
 float fogFactor=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth); vec3 fc=fogColor;
 #if (defined(LAMBERT)||defined(STANDARD))
 fc=mix(fc,vec3(1.35,.86,.46),.75*pow(max(dot(-normalize(vViewPosition),directionalLights[0].direction),0.),5.));
 #endif
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,fogFactor);
#endif`;

// soft-edged cutouts must leave the canvas itself opaque
const CUT={blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.ZeroFactor,blendEquationAlpha:THREE.MaxEquation};
// film-like contrast and colour on top of the tone curve
THREE.ShaderChunk.tonemapping_fragment=`#if defined(TONE_MAPPING)
 gl_FragColor.rgb=toneMapping(gl_FragColor.rgb); gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(1.22))*1.07; gl_FragColor.rgb=max(mix(vec3(dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722))),gl_FragColor.rgb,1.16),0.);
#endif`;
const rnd=(s=>()=>((s=Math.imul(s^s>>>15,1|s),s^=s+Math.imul(s^s>>>7,61|s),(s^s>>>14)>>>0)/4294967296))(20261);
const R=(a,b)=>a+(b-a)*rnd();
function canvas(w,h,draw){ const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d',{willReadFrequently:true}),w,h); return c; }
function cutout(c,fill){ // keeps soft edges from going dark: transparent texels take the plant's colour
  const w=c.width,h=c.height,d=c.getContext('2d').getImageData(0,0,w,h).data, o=new Uint8Array(d.length), f=new THREE.Color(fill), F=[f.r,f.g,f.b].map(v=>Math.round(255*Math.pow(v,1/2.2)));
  for (let y=0;y<h;y++) for (let x=0;x<w;x++){ const s=((h-1-y)*w+x)*4,t=(y*w+x)*4,a=d[s+3]; for (let i=0;i<3;i++) o[t+i]=a>40?d[s+i]:F[i]; o[t+3]=a; }
  const t=new THREE.DataTexture(o,w,h,THREE.RGBAFormat); t.colorSpace=THREE.SRGBColorSpace; t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.anisotropy=4; t.needsUpdate=true; return t;
}
const blade=(x,x0,y0,len,bend,w,col)=>{ x.fillStyle=col; const tx=x0+bend, ty=y0-len; x.beginPath(); x.moveTo(x0-w,y0); x.quadraticCurveTo(x0-w*.7+bend*.15,y0-len*.6,tx,ty); x.quadraticCurveTo(x0+w*.7+bend*.15,y0-len*.6,x0+w,y0); x.fill(); };
const grassTex=()=>cutout(canvas(512,512,(x,w,h)=>{
  const cols=['#7d6134','#a07e45','#bd9a5b','#d2b277','#8c6a3a','#b88b50','#a4713f','#dcc490'];
  for (let i=0;i<150;i++){ const d=i/150, x0=w*.5+(rnd()-.5)*w*.62, l=h*R(.32,.9)*(1-.25*Math.abs(x0/w-.5)); blade(x,x0,h+4,l,(x0-w*.5)*R(.1,.75)+R(-46,46),R(1.6,3.4),cols[fl(rnd()*(d<.35?2:8))]); }
  for (let i=0;i<15;i++){ const x0=w*.5+(rnd()-.5)*w*.5, b=(x0-w*.5)*.55+R(-28,28), l=h*R(.72,.95); blade(x,x0,h+4,l,b,1.7,'#a88250');
    for (let k=0;k<46;k++){ const u=k/46, px=x0+b*(1-u*.12)+R(-1,1)*(3+u*9), py=h-l+u*l*.2+R(-3,3); x.fillStyle=['#e6cf9f','#caa56b','#a06f42','#f0dfb8'][k%4]; x.save(); x.translate(px,py); x.rotate(R(-.7,.7)); x.fillRect(-1.2,-4,2.4,8); x.restore(); } }
  const g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(.62,'rgba(50,32,12,.1)'); g.addColorStop(1,'rgba(38,24,10,.72)'); x.globalCompositeOperation='source-atop'; x.fillStyle=g; x.fillRect(0,0,w,h);
}),'#a5834c');
const fl=Math.floor;
const cornTex=()=>cutout(canvas(256,512,(x,w,h)=>{
  for (let s=0;s<2;s++){ const x0=w*(.36+s*.28), top=h*R(.08,.14); x.strokeStyle='#94773f'; x.lineWidth=7; x.beginPath(); x.moveTo(x0,h); x.quadraticCurveTo(x0+4,h*.5,x0+R(-8,8),top); x.stroke(); x.strokeStyle='#cdb37a'; x.lineWidth=2.5; x.stroke();
    for (let i=0;i<13;i++){ const y=h*.95-i*h*.062, d=i%2?1:-1, l=R(55,105)*(1-i*.02), dr=R(25,85); x.fillStyle=['#c9ab6c','#a98850','#dcc58d','#8f6f3e'][i%4]; x.beginPath(); x.moveTo(x0,y); x.quadraticCurveTo(x0+d*l*.55,y-34,x0+d*l,y+dr); x.quadraticCurveTo(x0+d*l*.42,y-10,x0,y+10); x.fill(); x.strokeStyle='rgba(70,48,20,.35)'; x.lineWidth=1; x.stroke(); }
    x.fillStyle='#d8bd80'; x.save(); x.translate(x0+10,h*.55); x.rotate(.35); x.beginPath(); x.ellipse(0,0,8,28,0,0,7); x.fill(); x.restore();
    x.strokeStyle='#c7a766'; x.lineWidth=2; for (let i=0;i<9;i++){ x.beginPath(); x.moveTo(x0,top+14); x.quadraticCurveTo(x0+R(-8,8),top-6,x0+R(-24,24),top-R(-6,20)); x.stroke(); } }
  const g=x.createLinearGradient(0,0,0,h); g.addColorStop(.4,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(35,22,8,.7)'); x.globalCompositeOperation='source-atop'; x.fillStyle=g; x.fillRect(0,0,w,h);
}),'#b0915a');
function treeTex(kind){ return cutout(canvas(512,512,(x,w,h)=>{
  if (kind===2){ for (let i=0;i<5200;i++){ const u=Math.pow(rnd(),.8), y=h*(.04+.93*u), r=w*.24*Math.pow(u,.75)*(1+.18*Math.sin(u*34)), a=(rnd()-.5)*2, px=w*.5+a*r; x.strokeStyle=['#1f2a19','#2c3820','#141c12','#46482a'][fl(rnd()*4)]; x.globalAlpha=.9; x.lineWidth=2.2; x.beginPath(); x.moveTo(px,y); x.lineTo(px+a*9+R(-4,4),y+R(3,13)); x.stroke(); } return; }
  const go=(px,py,a,l,t,d)=>{ if (d>8||l<3) return; const ex=px+Math.cos(a)*l, ey=py+Math.sin(a)*l, m=R(-.12,.12)*l; x.strokeStyle=d<3?'#4a3c30':d<6?'#5a4838':'#6f5946'; x.lineWidth=t; x.lineCap='round'; x.beginPath(); x.moveTo(px,py); x.quadraticCurveTo((px+ex)/2+m,(py+ey)/2+m,ex,ey); x.stroke();
    const n=d<1?3:rnd()<.35?3:2; for (let i=0;i<n;i++) go(ex,ey,a+(i-(n-1)/2)*R(.34,.66)+R(-.16,.16)-Math.cos(a)*.13,l*R(.68,.86),t*.66,d+1); if (d>2&&rnd()<.6) go(px+(ex-px)*.6,py+(ey-py)*.6,a+(rnd()<.5?-1:1)*R(.5,.9),l*.55,t*.4,d+2); };
  go(w*.5,h,-Math.PI/2+R(-.05,.05),h*(kind?.21:.25),kind?12:14,0);
}),kind===2?'#232d1b':'#5c4a3a'); }

function groundTex(){ const t=new THREE.CanvasTexture(canvas(512,512,(x,w)=>{ x.fillStyle='#857250'; x.fillRect(0,0,w,w);
  for (let i=0;i<9000;i++){ const a=R(0,7),l=R(5,22),px=R(0,w),py=R(0,w); x.strokeStyle=['#5a4a32','#a4906a','#bfa97e','#453a28','#8d7853'][i%5]; x.globalAlpha=.5; x.lineWidth=R(.7,2); for (const ox of [0,-w,w]) { if (px+ox<-24||px+ox>w+24) continue; x.beginPath(); x.moveTo(px+ox,py); x.lineTo(px+ox+Math.cos(a)*l,py+Math.sin(a)*l); x.stroke(); } } }));
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; return t; }

// Plants: one instanced draw that wraps around the camera forever.
function plants({count,size,quads,w,h,tex,vert,recv,rows,trans=1}){
  const g=new THREE.InstancedBufferGeometry(), P=[],U=[],I=[];
  for (let q=0;q<quads;q++){ const a=q/quads*Math.PI,c=Math.cos(a),s=Math.sin(a); for (const [u,v] of [[0,0],[1,0],[0,.5],[1,.5],[0,1],[1,1]]){ P.push((u-.5)*w*c,v*h,(u-.5)*w*s); U.push(u,v); } const o=q*6; I.push(o,o+1,o+2,o+1,o+3,o+2,o+2,o+3,o+4,o+3,o+5,o+4); }
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); g.setAttribute('normal',new THREE.Float32BufferAttribute(P.map((_,i)=>i%3===1?1:0),3)); g.setIndex(I);
  const A=new Float32Array(count*4); for (let i=0;i<count;i++) A.set(rows?rows(i,rnd):[rnd()*size,rnd()*size,rnd()*6.28,rnd()],i*4);
  g.setAttribute('aI',new THREE.InstancedBufferAttribute(A,4)); g.instanceCount=count;
  const U0={uC:{value:new THREE.Vector2()},uS:{value:size},uT:{value:0},uP:{value:Array.from({length:7},()=>new THREE.Vector3(0,-999,.1))}};
  const m=new THREE.MeshLambertMaterial({map:tex,side:THREE.DoubleSide,alphaToCoverage:true,...CUT});
  m.onBeforeCompile=s=>{ Object.assign(s.uniforms,U0);
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\nattribute vec4 aI; uniform vec2 uC; uniform float uS,uT; uniform vec3 uP[7]; varying float vH; varying vec3 vTint;\n${GH}`)
      .replace('#include <beginnormal_vertex>',`vec3 objectNormal=normalize(vec3(${(SUN.x*.55).toFixed(3)},.8,${(SUN.z*.55).toFixed(3)}));`).replace('#include <begin_vertex>',vert);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vH; varying vec3 vTint;')
      .replace('#include <map_fragment>',`vec4 tx=texture2D(map,vMapUv); diffuseColor.rgb*=tx.rgb*vTint; float md=length(fwidth(vMapUv*vec2(textureSize(map,0)))); float al=tx.a*(1.+min(md*.13,1.1)); diffuseColor.a=clamp((al-.42)/max(fwidth(al),.08)+.5,0.,1.); if(diffuseColor.a<.04)discard;`)
      .replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
      .replace('#include <emissivemap_fragment>',`float sb=pow(max(dot(-normalize(vViewPosition),directionalLights[0].direction),0.),3.); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.5,.95,.45)*(sb*1.5+.10)*vH*${trans.toFixed(2)};`); };
  m.customProgramCacheKey=()=>vert+trans;
  const mesh=new THREE.Mesh(g,m); mesh.frustumCulled=false; mesh.receiveShadow=!!recv; mesh.u=U0; mesh.full=count; return mesh;
}
const GRASS=(near,R0)=>`vec2 w2=uC+mod(aI.xy-uC+uS*.5,uS)-uS*.5; float cv=cov(w2), side=smoothstep(29.,26.,abs(w2.x))+smoothstep(51.,54.,abs(w2.x)); float dd=distance(w2,uC);
float ht=mix(.4,1.08,cv*cv)*(.7+.6*aI.w)*mix(.35,1.,side)*smoothstep(${R0.toFixed(1)},${(R0*.8).toFixed(1)},dd)${near?'':'*smoothstep(13.,20.,dd)'};
float ca=cos(aI.z),sa=sin(aI.z); vec3 transformed=vec3(position.x*ca-position.z*sa,position.y*ht,position.x*sa+position.z*ca); transformed.xz*=.75+.4*aI.w;
float k=uv.y*uv.y; float gust=sin(w2.x*.16+w2.y*.11-uT*1.25)*.5+.5; transformed.xz+=k*ht*(vec2(.16,.07)*gust+.035*vec2(sin(uT*3.1+w2.x*3.),cos(uT*2.7+w2.y*3.)));
${near?`for(int i=0;i<7;i++){vec2 e=w2-uP[i].xy;float q=length(e);float f=smoothstep(uP[i].z,uP[i].z*.25,q);transformed.xz+=k*f*.42*e/max(q,.05);transformed.y*=1.-.62*f*uv.y;}`:''}
transformed+=vec3(w2.x,hgt(w2)-.03,w2.y); vH=uv.y; float tn=hs(w2*.07); vTint=mix(vec3(.86,.74,.6),vec3(1.16,1.04,.86),aI.w)*mix(vec3(1.08,.9,.74),vec3(1.),smoothstep(.2,.7,cv))*(.86+.2*tn);`;

export class World{
  constructor(scene,renderer){
    this.scene=scene; scene.fog=new THREE.FogExp2(FOG,.0034);
    this.sun=new THREE.DirectionalLight('#ffd9a8',5.2); this.sun.castShadow=true; const sc=this.sun.shadow; sc.mapSize.set(2048,2048); Object.assign(sc.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:110}); sc.bias=-.0006; sc.normalBias=.03; sc.radius=2.5; scene.add(this.sun,this.sun.target);
    scene.add(new THREE.HemisphereLight('#b9cbe6','#a08256',2.5));
    this.sky(renderer); this.ground(); this.props();
    const gt=grassTex();
    this.near=plants({count:13500,size:46,quads:2,w:.78,h:1,tex:gt,vert:GRASS(true,22),recv:true});
    this.far=plants({count:10500,size:150,quads:2,w:2.1,h:1.02,tex:gt,vert:GRASS(false,74)});
    this.corn=plants({count:4200,size:100,quads:2,w:1.15,h:2.35,tex:cornTex(),trans:.8,recv:false,rows:(i,r)=>{const row=i%28; return [(row<14?-1:1)*(30.5+(row%14)*1.5)+r()*.25,fl(i/28)*(100/150)+r()*.3,r()*.7+(r()<.5?0:3.1),r()];},
      vert:`vec2 w2=vec2(aI.x,uC.y+mod(aI.y-uC.y+50.,100.)-50.); float gone=smoothstep(50.,46.,abs(w2.y-uC.y)); float ca=cos(aI.z),sa=sin(aI.z); vec3 transformed=vec3(position.x*ca-position.z*sa,position.y*(.82+.3*aI.w)*gone,position.x*sa+position.z*ca);
      transformed.xz+=uv.y*uv.y*vec2(.09,.04)*sin(uT*1.3+w2.x+w2.y*.4); transformed+=vec3(w2.x,hgt(w2)-.05,w2.y); vH=uv.y; vTint=mix(vec3(.82,.72,.58),vec3(1.12,1.,.8),aI.w);`});
    scene.add(this.near,this.far,this.corn);
  }
  sky(renderer){
    const rt=new THREE.WebGLRenderTarget(2048,1024,{type:THREE.HalfFloatType,depthBuffer:false}); rt.texture.wrapS=THREE.RepeatWrapping;
    const q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:{s:{value:SUN}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`varying vec2 u; uniform vec3 s;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,r=0.;for(int i=0;i<7;i++){r+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return r;}
void main(){float az=u.x*6.28318,e=u.y*u.y*1.5708;vec3 d=vec3(sin(az)*cos(e),sin(e),cos(az)*cos(e));float m=max(dot(d,s),0.);
vec3 c=mix(vec3(1.55,1.12,.72),vec3(.72,.92,1.18),smoothstep(0.,.36,d.y));c=mix(c,vec3(.2,.42,.86),smoothstep(.16,.9,d.y));c+=vec3(1.,.55,.2)*(pow(m,5.)*.42+pow(m,40.)*.7);
vec2 p=d.xz/(d.y+.13); float w=fb(p*.55+4.),a=fb(p*vec2(.62,1.25)+w*1.6+7.),b=fb((p+s.xz*.12)*vec2(.62,1.25)+w*1.6+7.);
float k=smoothstep(.47,.78,a)*smoothstep(.015,.14,d.y); float lit=clamp(.62+(a-b)*4.,0.,1.); vec3 cl=mix(vec3(.66,.6,.66),vec3(2.1,1.6,1.15),lit)+vec3(1.3,.7,.3)*pow(m,7.); c=mix(c,cl,k*.88);
float ci=smoothstep(.5,.9,fb(p*vec2(.35,2.6)+20.))*.3*smoothstep(.06,.3,d.y); c=mix(c,vec3(1.8,1.4,1.1),ci); gl_FragColor=vec4(c,1.);}`}));
    const cam=new THREE.Camera(), sc=new THREE.Scene(); q.frustumCulled=false; sc.add(q); const tm=renderer.toneMapping; renderer.toneMapping=THREE.NoToneMapping; renderer.setRenderTarget(rt); renderer.render(sc,cam); renderer.setRenderTarget(null); renderer.toneMapping=tm;
    this.dome=new THREE.Mesh(new THREE.SphereGeometry(900,48,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{t:{value:rt.texture},s:{value:SUN}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec3 d;uniform sampler2D t;uniform vec3 s;void main(){vec3 n=normalize(d);float e=asin(clamp(n.y,.0,1.))/1.5708;float m=max(dot(n,s),0.);vec3 c=textureLod(t,vec2(atan(n.x,n.z)/6.28318,sqrt(e)),0.).rgb;c+=vec3(9.,6.2,3.4)*smoothstep(.99945,.99975,m)+vec3(1.4,.8,.36)*pow(m,420.);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`})); this.dome.renderOrder=-1; this.dome.frustumCulled=false; this.scene.add(this.dome);
    const gl=canvas(128,128,(x)=>{const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,214,150,.55)');g.addColorStop(.25,'rgba(255,180,100,.18)');g.addColorStop(1,'rgba(255,160,80,0)');x.fillStyle=g;x.fillRect(0,0,128,128);});
    this.glare=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(gl),blending:THREE.AdditiveBlending,depthTest:false,depthWrite:false,fog:false})); this.glare.scale.setScalar(420); this.glare.renderOrder=20; this.scene.add(this.glare);
  }
  ground(){
    const n=130,g=new THREE.PlaneGeometry(2,2,n,n); g.rotateX(-Math.PI/2); const p=g.attributes.position; for (let i=0;i<p.count;i++) for (const k of ['X','Z']){ const v=p['get'+k](i); p['set'+k](i,Math.sign(v)*(Math.abs(v)*45+Math.pow(Math.abs(v),4)*800)); }
    const u={uC:{value:new THREE.Vector2()}}, m=new THREE.MeshLambertMaterial({map:groundTex()});
    m.onBeforeCompile=s=>{ s.uniforms.uC=u.uC;
      s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\nuniform vec2 uC; varying vec2 vW;\n${GH}`).replace('#include <beginnormal_vertex>','vec2 w2=position.xz+uC; vec3 objectNormal=normalize(vec3(hgt(w2-vec2(1.,0.))-hgt(w2+vec2(1.,0.)),2.,hgt(w2-vec2(0.,1.))-hgt(w2+vec2(0.,1.))));').replace('#include <begin_vertex>','vec3 transformed=vec3(w2.x,hgt(w2),w2.y); vW=w2;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nuniform vec2 uC; varying vec2 vW;\n${GH}`).replace('#include <map_fragment>',`vec3 g1=texture2D(map,vW*.31).rgb,g2=texture2D(map,vW*.047).rgb,g3=texture2D(map,vW*.0061+.3).rgb; float df=smoothstep(25.,110.,length(vW-uC)); float cv=cov(vW);
vec3 gc=mix(g1*mix(.55,.85,cv),g2*1.12,df)*(.7+g3*.95); float ax=abs(vW.x); float cr=smoothstep(28.,30.,ax)*smoothstep(53.,51.,ax)*step(-430.,vW.y); gc=mix(gc,gc*vec3(.8,.72,.62),cr*(1.-df)); 
float strip=smoothstep(-.1,.1,sin(vW.x*.021)*step(60.,ax)); gc=mix(gc,gc*vec3(.82,.86,.62),strip*.7); diffuseColor.rgb*=gc;`)
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.2,.75,.38)*pow(max(dot(-normalize(vViewPosition),directionalLights[0].direction),0.),4.)*.75;'); };
    this.land=new THREE.Mesh(g,m); this.land.frustumCulled=false; this.land.receiveShadow=true; this.land.u=u; this.scene.add(this.land);
  }
  props(){
    const s=this.scene, mat=c=>new THREE.MeshLambertMaterial({color:c}), v=new THREE.Vector3(), M=new THREE.Matrix4(), Q=new THREE.Quaternion();
    // trees: painted cards that turn to face the hunters
    const spots=[[],[],[]]; const put=(k,x,z,h)=>spots[k].push([x,z,h]);
    for (let x=-190;x<190;x+=6.5) if (Math.abs(x+18)>16) put(rnd()<.24?2:fl(rnd()*2),x+R(-2,2),-478+R(-9,9),R(8,15));
    for (let z=-460;z<40;z+=9){ if (rnd()<.72) put(rnd()<.3?2:fl(rnd()*2),-104+R(-5,5),z,R(7,14)); if (rnd()<.5) put(rnd()<.4?2:fl(rnd()*2),118+R(-7,7),z,R(6,13)); }
    for (let i=0;i<8;i++) put(i%3===2?2:i%2,-72+R(-14,14),-322+R(-20,10),R(9,14)); put(0,-60,-120,12); put(1,60,-205,13); put(0,70,-60,11);
    this.trees=spots.map((a,k)=>{ const g=new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1,1).translate(0,.5,0)); g.setAttribute('aT',new THREE.InstancedBufferAttribute(new Float32Array(a.flatMap(([x,z,h])=>[x,height(x,z)-.2,z,h])),4)); g.instanceCount=a.length;
      const m=new THREE.MeshLambertMaterial({map:treeTex(k),alphaToCoverage:true,side:THREE.DoubleSide,...CUT}); m.onBeforeCompile=s=>{ s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aT;').replace('#include <beginnormal_vertex>','vec3 objectNormal=normalize(vec3(-.3,.7,-.2));').replace('#include <begin_vertex>','vec2 tc=normalize(cameraPosition.xz-aT.xz); vec3 transformed=aT.xyz+vec3(tc.y,0.,-tc.x)*position.x*aT.w+vec3(0.,position.y*aT.w,0.);');
        s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','vec4 tx=texture2D(map,vMapUv); float md=length(fwidth(vMapUv*512.)); diffuseColor.rgb*=tx.rgb; float al=tx.a*(1.+min(md*.16,.7)); diffuseColor.a=clamp((al-.4)/max(fwidth(al),.12)+.5,0.,1.); if(diffuseColor.a<.04)discard;').replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); };
      const t=new THREE.Mesh(g,m); t.frustumCulled=false; s.add(t); return t; });
    // farmstead
    const at=(o,x,z,y=0,ry=0)=>{o.position.set(x,height(x,z)+y,z);o.rotation.y=ry;s.add(o);return o;};
    const barn=(x,z,W,D,H,ry,col)=>{ const g=new THREE.Group(), sh=new THREE.Shape(); [[-W/2,0],[W/2,0],[W/2,H*.55],[W*.33,H*.83],[0,H],[-W*.33,H*.83],[-W/2,H*.55]].forEach(([a,b],i)=>i?sh.lineTo(a,b):sh.moveTo(a,b)); const b=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:D,bevelEnabled:false}),mat(col)); g.add(b);
      const rf=(x1,y1,x2,y2)=>{const l=Math.hypot(x2-x1,y2-y1)+.35,r=new THREE.Mesh(new THREE.BoxGeometry(l,.18,D+.9),mat('#6e6a66'));r.position.set((x1+x2)/2,(y1+y2)/2+.08,D/2);r.rotation.z=Math.atan2(y2-y1,x2-x1);g.add(r);}; rf(-W/2,H*.55,-W*.33,H*.83);rf(-W*.33,H*.83,0,H);rf(0,H,W*.33,H*.83);rf(W*.33,H*.83,W/2,H*.55);
      const tr=(w,h,x,y,c)=>{const d=new THREE.Mesh(new THREE.BoxGeometry(w,h,.1),mat(c));d.position.set(x,y,D+.05);g.add(d);}; tr(3.4,3.6,0,1.8,'#d9cfbd'); tr(3,3.2,0,1.7,'#5e1c14'); tr(1.5,1.6,0,H*.68,'#d9cfbd'); tr(1.2,1.3,0,H*.68,'#2a1a14'); return at(g,x,z,-.2,ry); };
    barn(-66,-296,11,16,9.5,.5,'#7e2418'); barn(-88,-280,7,10,5.5,.3,'#8b8278');
    const cyl=(r,h,c,x,z,top)=>{const g=new THREE.Group();const a=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,20),mat(c));a.position.y=h/2;g.add(a);const t=new THREE.Mesh(top?new THREE.SphereGeometry(r,20,8,0,7,0,Math.PI/2):new THREE.ConeGeometry(r*1.06,r*.6,20),mat('#a9a69f'));t.position.y=top?h:h+r*.3;g.add(t);at(g,x,z,-.2);}; cyl(2.3,13,'#aaa195',-56,-303,true); cyl(3.4,5.5,'#b9b8b3',-79,-300); cyl(3.4,5.5,'#b2b1ac',-79,-310);
    // fence at each end of the field, and round bales
    const posts=[],wire=[]; for (let x=-60;x<=60;x+=4) for (const z of [9,-432]){ posts.push(new THREE.CylinderGeometry(.06,.075,1.5,6).translate(x,height(x,z)+.6,z)); if (x<60) for (const y of [.5,.85,1.18]){ const a=height(x,z)+y,b=height(x+4,z)+y; wire.push(new THREE.BoxGeometry(4.02,.012,.012).rotateZ(Math.atan2(b-a,4)).translate(x+2,(a+b)/2,z)); } }
    s.add(new THREE.Mesh(mergeGeometries(posts),mat('#6d5b48')),new THREE.Mesh(mergeGeometries(wire),mat('#55504a')));
    const bale=new THREE.CylinderGeometry(.85,.85,1.4,22).rotateZ(Math.PI/2), bm=mat('#a98a52'); for (const [x,z,r] of [[21,-48,.4],[-20,-150,1.2],[23,-232,-.5],[-22,-338,.2],[19,-398,1]]){ const b=new THREE.Mesh(bale,bm); b.castShadow=b.receiveShadow=true; at(b,x,z,.8,r); }
  }
  quality(q){ this.near.geometry.instanceCount=fl(this.near.full*q); this.far.geometry.instanceCount=fl(this.far.full*q); }
  update(t,cam,focus,push){
    for (const m of [this.near,this.far,this.corn]){ m.u.uT.value=t; m.u.uC.value.set(cam.x,cam.z); }
    push.forEach((p,i)=>i<7&&this.near.u.uP.value[i].set(p[0],p[1],p[2])); this.land.u.uC.value.set(Math.round(cam.x/8)*8,Math.round(cam.z/8)*8);
    this.dome.position.copy(cam); this.glare.position.copy(cam).addScaledVector(SUN,600);
    const f=this.sun.target.position.set(Math.round(focus.x*4)/4,focus.y,Math.round(focus.z*4)/4); this.sun.position.copy(f).addScaledVector(SUN,55);
  }
}
