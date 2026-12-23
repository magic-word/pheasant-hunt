// Live voice between hunters. Speech is squeezed into small pieces (12 kHz, 4 bits a sample) and
// carried by a side room of the page's own connection. Each update repeats the last three pieces,
// so one lost update is not heard. Nothing is recorded or kept.
import { ctx, duck, snd } from './audio.js';

const RATE=12000, LEN=1440, KEEP=3; // one piece is 0.12 s
const STEP=[7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767], IDX=[-1,-1,-1,-1,2,4,6,8];
const lim=(v,a,b)=>v<a?a:v>b?b:v;
function next(s,c){ const st=STEP[s.i]; let d=st>>3; if (c&4) d+=st; if (c&2) d+=st>>1; if (c&1) d+=st>>2; s.p=lim(s.p+(c&8?-d:d),-32768,32767); s.i=lim(s.i+IDX[c&7],0,88); return s.p; }
const enc={p:0,i:0};
export function encode(f){ const o=new Uint8Array(3+f.length/2); o[0]=enc.p&255; o[1]=enc.p>>8&255; o[2]=enc.i;
  for (let k=0;k<f.length;k++){ let d=Math.round(lim(f[k],-1,1)*32767)-enc.p, c=0, st=STEP[enc.i]; if (d<0){ c=8; d=-d; } if (d>=st){ c|=4; d-=st; } st>>=1; if (d>=st){ c|=2; d-=st; } st>>=1; if (d>=st) c|=1; next(enc,c); o[3+(k>>1)]|=k&1?c<<4:c; }
  return btoa(String.fromCharCode(...o)); }
export function decode(b){ if (typeof b!=='string'||b.length>1100) return null; let s; try{ s=atob(b); }catch{ return null; } if (s.length!==3+LEN/2) return null; // other phones' data is checked before use
  const v=s.charCodeAt(0)|s.charCodeAt(1)<<8, st={p:v>32767?v-65536:v,i:Math.min(88,s.charCodeAt(2))}, f=new Float32Array(LEN); for (let k=0;k<LEN;k++){ const c=s.charCodeAt(3+(k>>1)); f[k]=next(st,k&1?c>>4:c&15)/32768; } return f; }

export class Voice{
  constructor(net){ this.net=net; this.on=false; this.hear=true; this.level=0; this.sending=false; this.room=null; this.seq=0; this.win=[]; this.ears=new Map(); this.changed=()=>{}; this.shotAt=-9; }
  // ---- the channel
  async open(){ const r=this.net.room; if (!r||this.net.solo||this.room||this.joining) return; this.joining=true;
    try{ const v=await r.join('party-voice'); this.room=v; this.post=()=>v.presence({q:this.win}).catch(()=>{}); this.post(); v.onPeers(c=>{ for (const p of c.peers) if (!p.sameTab) this.take(this.net.idOf(p.peer),p.presence&&p.presence.q); },()=>{ this.room=null; }); }
    catch(e){ if (e&&e.code==='not_permitted'){ this.room=r; this.post=()=>r.emit('voice',{q:this.win.slice(-2)}).catch(()=>{}); r.on('voice',m=>{ if (!m.sameTab) this.take(this.net.idOf(m.peer),m.data&&m.data.q,true); },()=>{ this.room=null; }); } else this.retry=performance.now()+8000; }
    this.joining=false; }
  tick(playing){ if (playing&&!this.room&&!(this.retry>performance.now())) this.open(); const now=performance.now(); let any=false; for (const [k,e] of this.ears){ if (now-e.at<350) any=true; if (now-e.at>60000) e.t=0; } if (any!==this.any){ this.any=any; snd.talk=any; duck(any); } }
  talking(peer){ const e=this.ears.get(peer); return !!e&&performance.now()-e.at<350; }
  // ---- hearing
  take(peer,q,fresh){ if (!peer||!Array.isArray(q)) return; q=q.slice(0,KEEP).filter(a=>Array.isArray(a)&&Number.isInteger(a[0])); let e=this.ears.get(peer);
    if (!e){ if (this.ears.size>12) this.ears.clear(); this.ears.set(peer,e={last:fresh?0:q.reduce((m,a)=>Math.max(m,a[0]),0),t:0,at:-1e9,tail:0}); }
    for (const [n,b] of q) if (n>e.last){ e.last=n; if (this.hear&&this.net.mates().some(p=>p.peer===peer)) this.play(e,b); } }
  play(e,b,all){ const ac=ctx(), f=decode(b); if (!f||!ac||ac.state!=='running') return;
    if (!this.out){ this.out=ac.createGain(); this.out.gain.value=1.7; const c=ac.createDynamicsCompressor(); this.out.connect(c); c.connect(ac.destination); }
    const R=ac.sampleRate, n=Math.round(LEN*R/RATE), buf=ac.createBuffer(1,n,R), o=buf.getChannelData(0), now=ac.currentTime, gap=e.t<now+.02; if (gap) e.tail=0;
    for (let k=0;k<n;k++){ const x=k*RATE/R, i=Math.floor(x), a=i?f[i-1]:e.tail; o[k]=a+(f[i]-a)*(x-i); } e.tail=f[LEN-1]; if (gap) for (let k=0;k<200;k++) o[k]*=k/200;
    if (gap) e.t=now+.2; else if (e.t>now+.9&&!all) return; const s=ac.createBufferSource(); s.buffer=buf; s.connect(this.out); s.start(e.t); e.t+=n/R; e.at=performance.now(); this.heard=(this.heard||0)+1; }
  // ---- talking. Must be called from a tap.
  async start(){ const md=navigator.mediaDevices; if (this.on||this.asking) return true; if (!md||!md.getUserMedia) return false; this.asking=true;
    let st; try{ st=await md.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}}); }catch(e){ this.asking=false; this.why=e&&e.name; return false; }
    this.asking=false; const ac=ctx(); if (!ac){ st.getTracks().forEach(t=>t.stop()); return false; } if (ac.state!=='running') await ac.resume().catch(()=>{});
    const src=ac.createMediaStreamSource(st), lp=ac.createBiquadFilter(), hp=ac.createBiquadFilter(), sp=ac.createScriptProcessor(2048,1,1), mute=ac.createGain(); lp.type='lowpass'; lp.frequency.value=5000; hp.type='highpass'; hp.frequency.value=110; mute.gain.value=0; src.connect(hp); hp.connect(lp); lp.connect(sp); sp.connect(mute); mute.connect(ac.destination);
    let pos=0, prev=0, buf=new Float32Array(LEN), n=0; const inc=ac.sampleRate/RATE;
    sp.onaudioprocess=e=>{ const d=e.inputBuffer.getChannelData(0); while (pos<d.length){ const i=Math.floor(pos), a=i?d[i-1]:prev; buf[n++]=a+(d[i]-a)*(pos-i); pos+=inc; if (n===LEN){ this.piece(buf); n=0; } } pos-=d.length; prev=d[d.length-1]; };
    this.stream=st; this.nodes=[src,hp,lp,sp,mute]; st.getAudioTracks()[0].onended=()=>this.stop(); this.on=true; this.floor=.004; this.hold=0; this.pre=null; this.changed(); return true; }
  piece(f){ let s=0; for (const v of f) s+=v*v; const r=Math.sqrt(s/LEN), now=performance.now(); this.level=r; if (this.test){ this.test(encode(f),r); return; } this.floor+=(Math.min(r,.03)-this.floor)*(r<this.floor?.3:.012);
    let gate=Math.max(.008,this.floor*2.4); if (this.any||now-this.shotAt<700) gate*=2.5; // don't send the game's own noise back
    if (r>gate) this.hold=5; else if (this.hold) this.hold--; this.sending=this.hold>0; const b=encode(f);
    if (this.sending&&this.room&&this.net.mates().length){ if (this.pre){ this.win.push(this.pre); this.pre=null; } this.win.push([++this.seq,b]); this.win=this.win.slice(-KEEP); this.post(); } else this.pre=[++this.seq,b]; }
  // Records a few seconds, sends each piece out over the connection and plays back what returns.
  async check(secs,tell){ if (this.checking||!await this.start()) return null; const run=this.checking={}, mine=[], back=new Map(), id=Math.random().toString(36).slice(2), r=this.net.room; let peak=0, off=()=>{};
    if (r) try{ off=r.on('echo',m=>{ const d=m.data; if (m.sameTab&&d&&d.id===id&&Number.isInteger(d.n)) back.set(d.n,d.b); }); }catch{}
    this.test=(b,l)=>{ peak=Math.max(peak,l); const n=mine.push(b)-1; if (r) r.emit('echo',{id,n,b}).catch(()=>{}); };
    for (let k=secs*10;k>0&&this.checking===run;k--){ tell('talk',Math.ceil(k/10),this.level); await new Promise(f=>setTimeout(f,100)); }
    this.test=null; const live=this.checking===run; if (live){ this.stop(); await new Promise(f=>setTimeout(f,900)); } off(); if (!live||this.checking!==run) return {cut:true};
    const net=mine.length>0&&back.size>=mine.length*.6, list=net?[...back].sort((a,b)=>a[0]-b[0]).map(a=>a[1]):mine, e={t:0,at:0,tail:0}; tell('play'); for (const b of list) this.play(e,b,true);
    await new Promise(f=>setTimeout(f,list.length*120+400)); this.checking=null; return {net,peak,sent:mine.length,back:back.size}; }
  stop(){ if (!this.on) return; this.on=this.sending=false; this.level=0; this.pre=null; this.stream.getTracks().forEach(t=>t.stop()); this.nodes[3].onaudioprocess=null; this.nodes.forEach(n=>n.disconnect()); this.stream=null; this.changed(); }
}
