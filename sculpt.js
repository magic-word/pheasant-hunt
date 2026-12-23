// Sculpts smooth skinned meshes from simple blobs (capsules, ellipsoids, boxes).
import * as THREE from 'three';

export const rgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const mix3 = (a, b, t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];
const fr = Math.floor;
const hash = (x,y,z) => { let n = Math.imul(x,374761393) ^ Math.imul(y,668265263) ^ Math.imul(z,2147483647); n = Math.imul(n ^ (n>>>13), 1274126177); return ((n ^ (n>>>16))>>>0)/4294967295; };
export function noise(x,y,z){
  const i=fr(x), j=fr(y), k=fr(z); let u=x-i, v=y-j, w=z-k;
  u=u*u*(3-2*u); v=v*v*(3-2*v); w=w*w*(3-2*w);
  const L=(a,b,t)=>a+(b-a)*t;
  return L(L(L(hash(i,j,k),hash(i+1,j,k),u),L(hash(i,j+1,k),hash(i+1,j+1,k),u),v),
           L(L(hash(i,j,k+1),hash(i+1,j,k+1),u),L(hash(i,j+1,k+1),hash(i+1,j+1,k+1),u),v),w);
}
export const fbm = (x,y,z) => noise(x,y,z)*.55 + noise(x*2.1,y*2.1,z*2.1)*.3 + noise(x*4.3,y*4.3,z*4.3)*.15;

// blob makers -----------------------------------------------------------
export const cap = (a,b,r1,r2,m,bone,k=.02) => ({t:0,a,b,r1,r2,m,bone,k});
export const ell = (c,r,m,bone,k=.02,rot) => ({t:1,c,r,m,bone,k,rot});
export const box = (c,h,rd,m,bone,k=.01,rot) => ({t:2,c,h,rd,m,bone,k,rot});
const flip = v => [-v[0],v[1],v[2]];
export const both = p => { // mirror a left-side blob to the right
  const q = {...p, bone: p.bone && p.bone.replace(/^L/,'R')};
  if (p.a) { q.a=flip(p.a); q.b=flip(p.b); } if (p.c) q.c=flip(p.c);
  if (p.rot) q.rot=[p.rot[0],-p.rot[1],-p.rot[2]];
  return [p,q];
};
function prep(p){
  if (p.rot) p.R = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...p.rot)).transpose()).elements;
  if (p.t===0) { p.ab=[p.b[0]-p.a[0],p.b[1]-p.a[1],p.b[2]-p.a[2]]; p.l2=p.ab[0]**2+p.ab[1]**2+p.ab[2]**2||1e-9; }
  const m = p.t===0 ? Math.max(p.r1,p.r2) : p.t===1 ? Math.max(...p.r) : Math.hypot(...p.h)+p.rd;
  p.lo=[0,1,2].map(i=>(p.t===0?Math.min(p.a[i],p.b[i]):p.c[i]) - (p.t===1&&!p.rot?p.r[i]:m));
  p.hi=[0,1,2].map(i=>(p.t===0?Math.max(p.a[i],p.b[i]):p.c[i]) + (p.t===1&&!p.rot?p.r[i]:m));
}
function dist(p,x,y,z){
  if (p.t===0){
    const ax=x-p.a[0], ay=y-p.a[1], az=z-p.a[2];
    let h=(ax*p.ab[0]+ay*p.ab[1]+az*p.ab[2])/p.l2; h=h<0?0:h>1?1:h;
    const dx=ax-p.ab[0]*h, dy=ay-p.ab[1]*h, dz=az-p.ab[2]*h;
    return Math.sqrt(dx*dx+dy*dy+dz*dz)-(p.r1+(p.r2-p.r1)*h);
  }
  x-=p.c[0]; y-=p.c[1]; z-=p.c[2];
  if (p.R){ const R=p.R, X=R[0]*x+R[3]*y+R[6]*z, Y=R[1]*x+R[4]*y+R[7]*z, Z=R[2]*x+R[5]*y+R[8]*z; x=X;y=Y;z=Z; }
  if (p.t===1){
    const r=p.r, a=x/r[0], b=y/r[1], c=z/r[2], k0=Math.sqrt(a*a+b*b+c*c), a2=a/r[0], b2=b/r[1], c2=c/r[2], k1=Math.sqrt(a2*a2+b2*b2+c2*c2);
    return k1<1e-6 ? -Math.min(...r) : k0*(k0-1)/k1;
  }
  const qx=Math.abs(x)-p.h[0], qy=Math.abs(y)-p.h[1], qz=Math.abs(z)-p.h[2];
  return Math.hypot(Math.max(qx,0),Math.max(qy,0),Math.max(qz,0))+Math.min(Math.max(qx,qy,qz),0)-p.rd;
}

/* blobs: list, cell: grid size, bones: [names] or null, paint(p,n,mat)->[r,g,b], wrinkle(x,y,z,mat?)->offset */
export function sculpt({blobs, cell, bones, paint, wrinkle, soft=.024}){
  blobs.forEach(prep);
  const lo=[9,9,9], hi=[-9,-9,-9], pad=cell*3;
  for (const p of blobs) for (let i=0;i<3;i++){ lo[i]=Math.min(lo[i],p.lo[i]-pad); hi[i]=Math.max(hi[i],p.hi[i]+pad); }
  const nx=Math.ceil((hi[0]-lo[0])/cell)+1, ny=Math.ceil((hi[1]-lo[1])/cell)+1, nz=Math.ceil((hi[2]-lo[2])/cell)+1, nxy=nx*ny;
  const F=new Float32Array(nxy*nz).fill(1);
  for (const p of blobs){
    const e=p.k+cell*3, a=[0,1,2].map(i=>Math.max(0,fr((p.lo[i]-e-lo[i])/cell))), N=[nx,ny,nz], b=[0,1,2].map(i=>Math.min(N[i]-1,Math.ceil((p.hi[i]+e-lo[i])/cell)));
    for (let z=a[2];z<=b[2];z++) for (let y=a[1];y<=b[1];y++) for (let x=a[0], o=x+y*nx+z*nxy;x<=b[0];x++,o++){
      const d=dist(p,lo[0]+x*cell,lo[1]+y*cell,lo[2]+z*cell), f=F[o], h=p.k-Math.abs(f-d);
      F[o]=(f<d?f:d)-(h>0?h*h/(4*p.k):0);
    }
  }
  if (wrinkle) for (let z=0,o=0;z<nz;z++) for (let y=0;y<ny;y++) for (let x=0;x<nx;x++,o++) if (Math.abs(F[o])<cell*3) F[o]+=wrinkle(lo[0]+x*cell,lo[1]+y*cell,lo[2]+z*cell);
  const at=(x,y,z)=>{ // trilinear field lookup
    x=(x-lo[0])/cell; y=(y-lo[1])/cell; z=(z-lo[2])/cell;
    const i=Math.min(nx-2,Math.max(0,fr(x))), j=Math.min(ny-2,Math.max(0,fr(y))), k=Math.min(nz-2,Math.max(0,fr(z))), u=x-i,v=y-j,w=z-k,o=i+j*nx+k*nxy;
    const L=(a,b,t)=>a+(b-a)*t;
    return L(L(L(F[o],F[o+1],u),L(F[o+nx],F[o+nx+1],u),v),L(L(F[o+nxy],F[o+nxy+1],u),L(F[o+nxy+nx],F[o+nxy+nx+1],u),v),w);
  };
  // surface nets
  const id=new Int32Array(nxy*nz).fill(-1), P=[], I=[], C8=[0,1,nx,nx+1,nxy,nxy+1,nxy+nx,nxy+nx+1];
  const E=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  for (let z=0;z<nz-1;z++) for (let y=0;y<ny-1;y++) for (let x=0,o=y*nx+z*nxy;x<nx-1;x++,o++){
    let mask=0; for (let i=0;i<8;i++) if (F[o+C8[i]]<0) mask|=1<<i;
    if (!mask||mask===255) continue;
    let n=0,sx=0,sy=0,sz=0;
    for (const [a,b] of E){ const A=F[o+C8[a]],B=F[o+C8[b]]; if ((A<0)===(B<0)) continue; const t=A/(A-B); n++;
      sx+=(a&1)+((b&1)-(a&1))*t; sy+=(a>>1&1)+((b>>1&1)-(a>>1&1))*t; sz+=(a>>2)+((b>>2)-(a>>2))*t; }
    id[o]=P.length/3; P.push(lo[0]+(x+sx/n)*cell, lo[1]+(y+sy/n)*cell, lo[2]+(z+sz/n)*cell);
  }
  for (let z=1;z<nz-1;z++) for (let y=1;y<ny-1;y++) for (let x=1,o=1+y*nx+z*nxy;x<nx-1;x++,o++){
    const f=F[o]<0, q=(b,u,v)=>{ if ((F[o+b]<0)===f) return; const A=id[o],B=id[o-u],C=id[o-u-v],D=id[o-v]; if (A<0||B<0||C<0||D<0) return; f?I.push(A,B,C,A,C,D):I.push(A,C,B,A,D,C); };
    q(1,nx,nxy); q(nx,nxy,1); q(nxy,1,nx);
  }
  const n=P.length/3, N=new Float32Array(P.length), C=new Float32Array(P.length), SI=new Uint16Array(n*4), SW=new Float32Array(n*4), e=cell*.9;
  const bi=bones&&blobs.map(p=>bones.indexOf(p.bone)), ds=new Float32Array(blobs.length);
  for (let i=0;i<n;i++){
    const x=P[i*3],y=P[i*3+1],z=P[i*3+2];
    let gx=at(x+e,y,z)-at(x-e,y,z), gy=at(x,y+e,z)-at(x,y-e,z), gz=at(x,y,z+e)-at(x,y,z-e), l=Math.hypot(gx,gy,gz)||1; gx/=l;gy/=l;gz/=l;
    N[i*3]=gx;N[i*3+1]=gy;N[i*3+2]=gz;
    let m=0; for (let j=0;j<blobs.length;j++){ ds[j]=dist(blobs[j],x,y,z); if (ds[j]<ds[m]) m=j; }
    const s=cell*3, ao=.45+.55*Math.min(1,Math.max(0,at(x+gx*s,y+gy*s,z+gz*s)/s));
    const c=paint([x,y,z],[gx,gy,gz],blobs[m].m); C[i*3]=c[0]*ao;C[i*3+1]=c[1]*ao;C[i*3+2]=c[2]*ao;
    if (bones){
      const w={}, side=blobs[m].bone[0];
      for (let j=0;j<blobs.length;j++){ const b=blobs[j].bone[0]; if ((side==='L'&&b==='R')||(side==='R'&&b==='L')) continue; const v=Math.exp(-(ds[j]-ds[m])/soft); if (!(w[bi[j]]>v)) w[bi[j]]=v; }
      const top=Object.entries(w).sort((a,b)=>b[1]-a[1]).slice(0,4); let t=0; top.forEach(a=>t+=a[1]);
      top.forEach((a,q)=>{SI[i*4+q]=+a[0];SW[i*4+q]=a[1]/t;});
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(P),3));
  g.setAttribute('normal',new THREE.BufferAttribute(N,3));
  g.setAttribute('color',new THREE.BufferAttribute(C,3));
  g.setAttribute('aRest',new THREE.BufferAttribute(new Float32Array(P),3));
  if (bones){ g.setAttribute('skinIndex',new THREE.BufferAttribute(SI,4)); g.setAttribute('skinWeight',new THREE.BufferAttribute(SW,4)); }
  g.setIndex(I);
  return g;
}

// Cloth / fur surface: fine grain and tiny bumps in the model's own space, so it moves with the body.
export function skinMat(scale, bump, streak=[1,1,1], opt={}){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88,metalness:0,...opt});
  m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aRest; varying vec3 vR;').replace('#include <begin_vertex>','#include <begin_vertex>\nvR=aRest;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vR;
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
    .replace('#include <color_fragment>',`#include <color_fragment>
vec3 q=(vR+20.)*vec3(${streak.map(v=>(v*scale).toFixed(2)).join(',')}); float g0=n3(q)*.6+n3(q*2.7)*.4; diffuseColor.rgb*=.84+.32*g0;`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);float hx=dFdx(g0),hy=dFdy(g0);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);
vec3 gr=sign(dt)*(hx*r1+hy*r2);normal=normalize(max(abs(dt),1e-9)*normal-gr*${bump.toFixed(5)});}`);
  };
  m.customProgramCacheKey=()=>'skin'+scale+bump+streak;
  return m;
}
